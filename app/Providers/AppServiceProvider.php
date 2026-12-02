<?php

namespace App\Providers;

use App\Models\Permission;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Every catalogue permission becomes a gate, so routes can use
        // `can:sales.view` and code can use Gate::allows('sales.view').
        // Super Admin's permission list already contains everything.
        foreach (Permission::catalogue() as $permission) {
            Gate::define($permission, fn (User $user) => $user->hasPermission($permission));
        }

        Password::defaults(fn () => Password::min(8)->letters()->numbers());

        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(3)->by(
            mb_strtolower((string) $request->input('email')).'|'.$request->ip()
        ));
    }
}
