<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),

            'auth' => [
                'user' => fn () => $this->user($request),
                // Used only to show or hide UI; every route re-checks on the server.
                'permissions' => fn () => $request->user()?->permissionNames() ?? [],
            ],

            'business' => fn () => $this->business($request),

            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'importProblems' => fn () => $request->session()->get('importProblems'),
            ],
        ];
    }

    private function user(Request $request): ?array
    {
        $user = $request->user();

        if (! $user) {
            return null;
        }

        $user->loadMissing('role');
        $previous = $request->session()->get('previous_login');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'mobile' => $user->mobile,
            'role' => $user->role?->name,
            'is_super_admin' => $user->isSuperAdmin(),
            'previous_login_at' => $previous['at'] ?? null,
            'previous_login_ip' => $previous['ip'] ?? null,
        ];
    }

    /**
     * @return array{name: string, phone: ?string, email: ?string}|null
     */
    private function business(Request $request): ?array
    {
        $user = $request->user();

        if (! $user) {
            return null;
        }

        $business = $user->loadMissing('business')->business;

        return [
            'name' => $business?->name ?? $user->name,
            'phone' => $business?->mobile,
            'email' => $business?->email ?? $user->email,
            'logo_url' => $business?->logoUrl(),
        ];
    }
}
