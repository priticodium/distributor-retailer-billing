<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user()->load(['role', 'business']);

        $logins = ActivityLog::where('user_id', $user->id)
            ->whereIn('event', ['login', 'login_failed', 'logout', 'session_timeout'])
            ->latest('created_at')
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (ActivityLog $log) => [
                'id' => $log->id,
                'event' => ActivityLog::EVENTS[$log->event] ?? $log->event,
                'ok' => $log->event !== 'login_failed',
                'at' => $log->created_at->format('d M Y, h:i A'),
                'ip' => $log->ip_address,
                'device' => UserController::device($log->user_agent),
            ]);

        return Inertia::render('Profile/Show', [
            'profile' => [
                'name' => $user->name,
                'email' => $user->email,
                'mobile' => $user->mobile,
                'role' => $user->role?->name,
                'business' => $user->business?->name,
                'last_login_at' => $user->last_login_at?->format('d M Y, h:i A'),
                'last_login_ip' => $user->last_login_ip,
                'password_changed_at' => $user->password_changed_at?->format('d M Y'),
                'member_since' => $user->created_at?->format('d M Y'),
            ],
            'logins' => $logins,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        $request->merge(['mobile' => User::normaliseMobile($request->input('mobile'))]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'mobile' => ['nullable', 'string', 'min:10', 'max:15', Rule::unique('users')->ignore($user->id)],
        ], [
            'mobile.unique' => 'This mobile number is already used by another account.',
            'mobile.min' => 'Enter a valid mobile number.',
        ]);

        $validated['email'] = Str::lower($validated['email']);

        $user->fill($validated);
        $changed = array_keys($user->getDirty());
        $user->save();

        if ($changed) {
            ActivityLog::record('profile_updated', 'Updated own profile ('.implode(', ', $changed).')', $user);
        }

        return back()->with('success', 'Profile updated.');
    }

    public function password(Request $request): RedirectResponse
    {
        $user = $request->user();

        $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', 'different:current_password', Password::defaults()],
        ], [
            'current_password.current_password' => 'Your current password is incorrect.',
            'password.different' => 'The new password must be different from the current one.',
        ]);

        $user->forceFill([
            'password' => $request->input('password'),
            'password_changed_at' => now(),
            'remember_token' => Str::random(60),
        ])->save();

        // Sign out every other device; keep this session.
        DB::table('sessions')
            ->where('user_id', $user->id)
            ->where('id', '!=', $request->session()->getId())
            ->delete();

        $request->session()->regenerate();

        ActivityLog::record('password_changed', 'Changed own password', $user);

        return back()->with('success', 'Password changed. Other devices have been signed out.');
    }
}
