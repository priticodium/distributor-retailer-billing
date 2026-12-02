<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Auth/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    /**
     * Email a reset link. Accepts an email or a mobile number; the link
     * always goes to the account's email address.
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'login' => ['required', 'string', 'max:255'],
        ], [
            'login.required' => 'Enter your email or mobile number.',
        ]);

        $user = User::findByLogin($request->input('login'));

        if ($user && $user->is_active && $user->email) {
            $status = Password::sendResetLink(['email' => $user->email]);

            if ($status === Password::RESET_THROTTLED) {
                throw ValidationException::withMessages([
                    'login' => 'Please wait a minute before requesting another link.',
                ]);
            }

            ActivityLog::record('password_reset_requested', 'Password reset link requested', $user);
        }

        // Same answer whether or not the account exists, so this page
        // can't be used to discover registered emails or numbers.
        return back()->with(
            'status',
            'If an account matches, a password reset link has been sent to its email address.'
        );
    }

    public function edit(Request $request, string $token): Response
    {
        return Inertia::render('Auth/ResetPassword', [
            'token' => $token,
            'email' => (string) $request->query('email', ''),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $request->validate([
            'token' => ['required'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => $password,
                    'password_changed_at' => now(),
                    'remember_token' => Str::random(60),
                ])->save();

                // Sign the account out everywhere.
                DB::table('sessions')->where('user_id', $user->id)->delete();

                ActivityLog::record('password_reset', 'Password reset with emailed link', $user);

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => $status === Password::INVALID_TOKEN
                    ? 'This reset link is invalid or has expired. Please request a new one.'
                    : __($status),
            ]);
        }

        return redirect()->route('login')->with('status', 'Your password has been reset. Please sign in.');
    }
}
