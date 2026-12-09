<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;

    public function showLogin(): Response
    {
        return Inertia::render('Auth/Auth', [
            'mode' => 'login',
            'status' => session('status'),
        ]);
    }

    public function showRegister(): Response
    {
        return Inertia::render('Auth/Auth', [
            'mode' => 'register',
        ]);
    }

    /**
     * Sign in with email or mobile number and password.
     */
    public function login(Request $request): RedirectResponse
    {
        $request->validate([
            'login' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ], [
            'login.required' => 'Enter your email or mobile number.',
        ]);

        // Keyed on the login as findByLogin() reads it, so "98765 43210" and
        // "9876543210" share one attempt counter.
        $throttleKey = User::throttleKey($request->input('login')).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, self::MAX_ATTEMPTS)) {
            $minutes = (int) ceil(RateLimiter::availableIn($throttleKey) / 60);

            throw ValidationException::withMessages([
                'login' => "Too many attempts. Try again in {$minutes} minute(s).",
            ]);
        }

        $user = User::findByLogin($request->input('login'));

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            RateLimiter::hit($throttleKey, 15 * 60);

            ActivityLog::record(
                'login_failed',
                'Failed sign-in attempt for "'.Str::limit($request->input('login'), 80).'"',
                $user,
            );

            // Same message whether or not the account exists.
            throw ValidationException::withMessages([
                'login' => 'The email/mobile or password is incorrect.',
            ]);
        }

        if ($reason = $this->blockedReason($user)) {
            ActivityLog::record('login_failed', "Sign-in blocked: {$reason}", $user);

            throw ValidationException::withMessages(['login' => $reason]);
        }

        RateLimiter::clear($throttleKey);

        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();
        $request->session()->put('last_activity_at', now()->getTimestamp());

        $previous = $user->last_login_at;

        // Shown in the app as "Last login" (the one before this session).
        $request->session()->put('previous_login', [
            'at' => $previous?->format('d M Y, h:i A'),
            'ip' => $user->last_login_ip,
        ]);

        $user->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
        ])->save();

        ActivityLog::record('login', 'Signed in', $user, properties: [
            'previous_login_at' => $previous?->toIso8601String(),
        ]);

        return redirect()->intended(route('dashboard'));
    }

    /**
     * Self sign-up creates a new business with the user as its owner.
     */
    public function register(Request $request): RedirectResponse
    {
        $request->merge(['mobile' => User::normaliseMobile($request->input('mobile'))]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'business_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'mobile' => ['nullable', 'string', 'min:10', 'max:15', 'unique:users,mobile'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ], [
            'business_name.required' => 'Enter your business name.',
            'mobile.unique' => 'This mobile number is already registered.',
            'mobile.min' => 'Enter a valid mobile number.',
        ]);

        $user = DB::transaction(function () use ($validated) {
            $business = Business::create([
                'name' => $validated['business_name'],
                'email' => $validated['email'],
                'mobile' => $validated['mobile'] ?? null,
            ]);

            return User::create([
                'business_id' => $business->id,
                'role_id' => Role::system(Role::BUSINESS_OWNER)->id,
                'name' => $validated['name'],
                'email' => Str::lower($validated['email']),
                'mobile' => $validated['mobile'] ?? null,
                'password' => $validated['password'],
                'password_changed_at' => now(),
                'is_active' => true,
                'last_login_at' => now(),
                'last_login_ip' => request()->ip(),
            ]);
        });

        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->put('last_activity_at', now()->getTimestamp());

        ActivityLog::record('login', 'Created business and signed in', $user);

        return redirect()->route('dashboard');
    }

    /**
     * Secure logout: end the session, rotate the CSRF token and
     * forget "remember me".
     */
    public function logout(Request $request): RedirectResponse
    {
        if ($user = $request->user()) {
            ActivityLog::record('logout', 'Signed out', $user);
            $user->forceFill(['remember_token' => Str::random(60)])->save();
        }

        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login')->with('status', 'You have been signed out.');
    }

    /**
     * Why an otherwise valid account may not sign in, or null.
     */
    public static function blockedReason(User $user): ?string
    {
        if (! $user->is_active) {
            return 'Your account is inactive. Please contact your administrator.';
        }

        if (! $user->isSuperAdmin()) {
            if (! $user->business) {
                return 'Your account is not linked to a business. Please contact your administrator.';
            }

            if (! $user->business->is_active) {
                return 'This business account is inactive. Please contact support.';
            }

            if (! $user->role || ! $user->role->is_active) {
                return 'Your account has no active role. Please contact your administrator.';
            }
        }

        return null;
    }
}
