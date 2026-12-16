<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status');
        $roleId = $request->integer('role') ?: null;

        $users = User::with(['role:id,name,slug,is_system', 'role.permissions:id,name', 'business:id,name'])
            ->when(! $actor->isSuperAdmin(), fn ($q) => $q->where('business_id', $actor->business_id))
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('mobile', 'like', '%'.preg_replace('/\D/', '', $search).'%')))
            ->when($status === 'active', fn ($q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn ($q) => $q->where('is_active', false))
            ->when($roleId, fn ($q) => $q->where('role_id', $roleId))
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'mobile' => $user->mobile,
                'role' => $user->role?->name,
                'business' => $user->business?->name,
                'is_active' => $user->is_active,
                'last_login_at' => $user->last_login_at?->format('d M Y, h:i A'),
                'last_login_ago' => $user->last_login_at?->diffForHumans(),
                'is_self' => $user->id === $actor->id,
                'can_manage' => $user->id !== $actor->id && $actor->canManage($user),
            ]);

        return Inertia::render('Users/Index', [
            'users' => $users,
            'filters' => ['search' => $search, 'status' => $status, 'role' => $roleId],
            'roles' => Role::availableTo($actor)->orderBy('name')->get(['id', 'name']),
            'showBusiness' => $actor->isSuperAdmin(),
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('Users/Form', $this->formProps($request->user()));
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();
        $validated = $this->validated($request, $actor);

        $user = User::create([
            ...$validated,
            'email' => Str::lower($validated['email']),
            'password_changed_at' => now(),
            'created_by' => $actor->id,
        ]);

        ActivityLog::record('user_created', "Created user {$user->name} ({$user->role->name})", $actor, $user);

        return redirect()->route('users.index')->with('success', "User {$user->name} created.");
    }

    public function edit(Request $request, User $user): Response
    {
        $this->authorizeManage($request->user(), $user, allowSelf: true);

        return Inertia::render('Users/Form', [
            ...$this->formProps($request->user()),
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'mobile' => $user->mobile,
                'role_id' => $user->role_id,
                'business_id' => $user->business_id,
                'is_active' => $user->is_active,
                'is_self' => $user->id === $request->user()->id,
                'last_login_at' => $user->last_login_at?->format('d M Y, h:i A'),
                'last_login_ip' => $user->last_login_ip,
                'created_by' => $user->creator?->name,
                'created_at' => $user->created_at?->format('d M Y'),
            ],
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        $isSelf = $actor->id === $user->id;
        $this->authorizeManage($actor, $user, allowSelf: true);

        $validated = $this->validated($request, $actor, $user);

        // Nobody can change their own role or status, so an admin can't
        // lock themselves out or quietly raise their own access.
        if ($isSelf) {
            unset($validated['role_id'], $validated['is_active'], $validated['business_id']);
        } elseif ($validated['is_active'] !== $user->is_active && ! $actor->hasPermission('users.delete')) {
            // Changing status is the toggle route's job, gated by users.delete.
            throw ValidationException::withMessages([
                'is_active' => 'You do not have permission to activate or deactivate users.',
            ]);
        }

        if (blank($validated['password'] ?? null)) {
            unset($validated['password']);
        } else {
            $validated['password_changed_at'] = now();
            $validated['remember_token'] = Str::random(60);
        }

        $validated['email'] = Str::lower($validated['email']);

        $wasActive = $user->is_active;
        $user->forceFill($validated);
        $changed = array_values(array_diff(array_keys($user->getDirty()), ['remember_token', 'password_changed_at']));
        $user->save();

        if (isset($validated['password']) || ($wasActive && ! $user->is_active)) {
            $this->endSessions($user, except: $isSelf ? $request->session()->getId() : null);
        }

        if ($changed) {
            ActivityLog::record(
                'user_updated',
                "Updated user {$user->name} (".implode(', ', $changed).')',
                $actor,
                $user,
            );
        }

        return redirect()->route('users.index')->with('success', "User {$user->name} updated.");
    }

    /**
     * Deactivate or reactivate a user. Deactivation signs them out at once.
     */
    public function toggle(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        $this->authorizeManage($actor, $user);

        $user->forceFill(['is_active' => ! $user->is_active])->save();

        if (! $user->is_active) {
            $this->endSessions($user);
        }

        ActivityLog::record(
            $user->is_active ? 'user_activated' : 'user_deactivated',
            ($user->is_active ? 'Activated' : 'Deactivated')." user {$user->name}",
            $actor,
            $user,
        );

        return back()->with('success', "User {$user->name} ".($user->is_active ? 'activated.' : 'deactivated.'));
    }

    /**
     * Rough "Chrome on Windows" label from a user agent string.
     */
    public static function device(?string $agent): string
    {
        if (! $agent) {
            return 'Unknown device';
        }

        $browser = match (true) {
            str_contains($agent, 'Edg/') => 'Edge',
            str_contains($agent, 'OPR/') => 'Opera',
            str_contains($agent, 'Chrome/') => 'Chrome',
            str_contains($agent, 'Firefox/') => 'Firefox',
            str_contains($agent, 'Safari/') => 'Safari',
            default => 'Browser',
        };

        $os = match (true) {
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'iPhone'), str_contains($agent, 'iPad') => 'iOS',
            str_contains($agent, 'Mac OS') => 'macOS',
            str_contains($agent, 'Linux') => 'Linux',
            default => 'unknown OS',
        };

        return "{$browser} on {$os}";
    }

    private function formProps(User $actor): array
    {
        return [
            'roles' => Role::availableTo($actor)
                ->where('is_active', true)
                ->when(! $actor->isSuperAdmin() && ! $actor->isOwner(), fn ($q) => $q->where('slug', '!=', Role::BUSINESS_OWNER))
                ->with(['business:id,name', 'permissions:id,name'])
                ->orderByDesc('is_system')
                ->orderBy('name')
                ->get()
                // Offer only roles the actor may assign.
                ->filter(fn (Role $role) => $actor->canAssignRole($role))
                ->values()
                ->map(fn (Role $role) => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'description' => $role->description,
                    'business_id' => $role->business_id,
                    'custom' => ! $role->is_system,
                ]),
            'businesses' => $actor->isSuperAdmin()
                ? Business::orderBy('name')->get(['id', 'name'])
                : [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, User $actor, ?User $user = null): array
    {
        $request->merge(['mobile' => User::normaliseMobile($request->input('mobile'))]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user?->id)],
            'mobile' => ['nullable', 'string', 'min:10', 'max:15', Rule::unique('users')->ignore($user?->id)],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
            'business_id' => $actor->isSuperAdmin()
                ? ['required', 'integer', 'exists:businesses,id']
                : ['nullable'],
            'is_active' => ['boolean'],
            'password' => [$user ? 'nullable' : 'required', 'confirmed', Password::defaults()],
        ], [
            'mobile.unique' => 'This mobile number is already used by another account.',
            'mobile.min' => 'Enter a valid mobile number.',
            'role_id.required' => 'Select a role.',
            'business_id.required' => 'Select a business.',
        ]);

        // Non-super-admins can only add users to their own business.
        if (! $actor->isSuperAdmin()) {
            $validated['business_id'] = $actor->business_id;
        }

        $role = Role::find($validated['role_id']);
        $isSelf = $user && $user->id === $actor->id;

        if (! $isSelf) {
            $allowed = Role::availableTo($actor)->whereKey($role->id)->exists()
                && $role->is_active
                && ($role->slug !== Role::BUSINESS_OWNER || ! $role->is_system || $actor->isOwner() || $actor->isSuperAdmin())
                && ($role->is_system || $role->business_id === (int) $validated['business_id'])
                && $actor->canAssignRole($role);

            if (! $allowed) {
                throw ValidationException::withMessages(['role_id' => 'You cannot assign this role.']);
            }
        }

        // On update a missing is_active keeps the current status, so an edit
        // never silently reactivates a deactivated user.
        $validated['is_active'] = $request->boolean('is_active', $user ? $user->is_active : true);

        return $validated;
    }

    private function authorizeManage(User $actor, User $user, bool $allowSelf = false): void
    {
        if ($actor->id === $user->id) {
            abort_unless($allowSelf, 403, 'You cannot deactivate your own account.');

            return;
        }

        // 404 rather than 403 for other businesses, so IDs can't be probed.
        abort_unless($actor->isSuperAdmin() || $user->business_id === $actor->business_id, 404);
        abort_unless($actor->canManage($user), 403, 'You cannot manage this user.');
    }

    private function endSessions(User $user, ?string $except = null): void
    {
        DB::table('sessions')
            ->where('user_id', $user->id)
            ->when($except, fn ($q) => $q->where('id', '!=', $except))
            ->delete();

        $user->forceFill(['remember_token' => Str::random(60)])->save();
    }
}
