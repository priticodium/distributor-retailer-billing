<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use App\Models\ActivityLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signs the user out as soon as their account, role or business is
 * deactivated, and after a period of inactivity (session timeout).
 * Also stops the browser caching signed-in pages, so "Back" after
 * logout can't show them.
 */
class EnsureAccountIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user) {
            $user->loadMissing(['role', 'business']);

            if ($reason = AuthController::blockedReason($user)) {
                return $this->signOut($request, $reason);
            }

            $timeout = config('permissions.idle_timeout');
            $last = $request->session()->get('last_activity_at');

            if ($timeout > 0 && $last && now()->getTimestamp() - $last > $timeout * 60) {
                ActivityLog::record('session_timeout', "Signed out after {$timeout} minutes of inactivity", $user);

                return $this->signOut(
                    $request,
                    'You were signed out after '.$timeout.' minutes of inactivity. Please sign in again.'
                );
            }

            $request->session()->put('last_activity_at', now()->getTimestamp());
        }

        $response = $next($request);

        // Keep signed-in pages out of the browser cache. A response marked
        // immutable (the versioned business logo) may be cached as it asks.
        if ($user && ! $response->headers->hasCacheControlDirective('immutable')) {
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
            $response->headers->set('Pragma', 'no-cache');
        }

        return $response;
    }

    private function signOut(Request $request, string $message): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login')->with('status', $message);
    }
}
