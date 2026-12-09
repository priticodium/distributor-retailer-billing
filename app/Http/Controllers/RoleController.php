<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $total = count(Permission::catalogue());

        $roles = Role::availableTo($actor)
            ->with('business:id,name')
            ->withCount([
                'permissions',
                // Users count only within the actor's business (all, for Super Admin).
                'users' => fn ($q) => $q->when(
                    ! $actor->isSuperAdmin(),
                    fn ($q) => $q->where('business_id', $actor->business_id)
                ),
            ])
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'description' => $role->description,
                'is_system' => $role->is_system,
                'is_active' => $role->is_active,
                'business' => $role->business?->name,
                'users_count' => $role->users_count,
                'permissions_count' => $role->slug === Role::SUPER_ADMIN ? $total : $role->permissions_count,
                'editable' => $role->isEditableBy($actor),
            ]);

        return Inertia::render('Roles/Index', [
            'roles' => $roles,
            'totalPermissions' => $total,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'copy_from' => ['nullable', 'integer'],
        ]);

        $slug = Str::slug($validated['name'], '_');

        if (Role::where('business_id', $actor->business_id)->where('slug', $slug)->exists()
            || Role::where('is_system', true)->where('slug', $slug)->exists()) {
            return back()->withErrors(['name' => 'A role with this name already exists.']);
        }

        $source = $validated['copy_from'] ?? null
            ? Role::availableTo($actor)->find($validated['copy_from'])
            : null;

        // Copy only the permissions the creator holds themselves; never
        // clone platform-wide (Super Admin) access.
        $copied = [];
        $skipped = [];

        if ($source && $source->slug !== Role::SUPER_ADMIN) {
            $sourcePermissions = $source->permissionNames();
            $skipped = $actor->ungrantablePermissions($sourcePermissions);
            $copied = array_values(array_diff($sourcePermissions, $skipped));
        }

        $role = DB::transaction(function () use ($actor, $validated, $slug, $copied) {
            $role = Role::create([
                'business_id' => $actor->business_id,
                'name' => $validated['name'],
                'slug' => $slug,
                'description' => $validated['description'] ?? null,
                'is_system' => false,
                'is_active' => true,
            ]);

            if ($copied) {
                $role->permissions()->sync(Permission::whereIn('name', $copied)->pluck('id'));
            }

            return $role;
        });

        ActivityLog::record('role_created', "Created role {$role->name}", $actor, $role);

        $message = "Role {$role->name} created. Choose its permissions below.";

        if ($skipped) {
            $message .= ' '.count($skipped).' permission(s) you do not have were not copied.';
        }

        return redirect()
            ->route('permissions.index', ['role' => $role->id])
            ->with('success', $message);
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $actor = $request->user();
        abort_unless(Role::availableTo($actor)->whereKey($role->id)->exists(), 404);
        abort_unless($role->isEditableBy($actor), 403, 'Built-in roles can only be changed by a Super Admin.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
        ]);

        // Built-in roles stay active; a business can't switch off a shared role.
        $isActive = $role->is_system || $request->boolean('is_active', $role->is_active);

        // Like deactivating your own account: switching off the role you are
        // signed in with would lock out you and everyone else on it.
        if (! $isActive && $role->id === $actor->role_id) {
            throw ValidationException::withMessages(['is_active' => 'You cannot deactivate the role you are signed in with.']);
        }

        $role->fill([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_active' => $isActive,
        ]);

        $changed = array_keys($role->getDirty());
        $role->save();

        if ($changed) {
            ActivityLog::record('role_updated', "Updated role {$role->name} (".implode(', ', $changed).')', $actor, $role);
        }

        return back()->with('success', "Role {$role->name} updated.");
    }

    public function destroy(Request $request, Role $role): RedirectResponse
    {
        $actor = $request->user();
        abort_unless(Role::availableTo($actor)->whereKey($role->id)->exists(), 404);
        abort_if($role->is_system, 403, 'Built-in roles cannot be deleted.');
        abort_unless($role->isEditableBy($actor), 403);

        if (User::where('role_id', $role->id)->exists()) {
            return back()->withErrors(['role' => "Move the users of {$role->name} to another role before deleting it."]);
        }

        $name = $role->name;
        $role->delete();

        ActivityLog::record('role_deleted', "Deleted role {$name}", $actor);

        return back()->with('success', "Role {$name} deleted.");
    }
}
