<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Behind a hosting proxy (Vercel sets TRUSTED_PROXIES=*), trust its
        // forwarded headers: HTTPS links and the visitor's real IP for the
        // login lockout. Left unset on servers that take traffic directly.
        if ($proxies = env('TRUSTED_PROXIES')) {
            $middleware->trustProxies(at: $proxies === '*' ? '*' : array_map('trim', explode(',', $proxies)));
        }

        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Friendly Inertia error page. 403/404 always (blocked access is an
        // expected outcome); other errors only outside debug, so stack
        // traces stay visible while developing.
        $exceptions->respond(function (Response $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();
            $friendly = in_array($status, [403, 404], true)
                || (! app()->hasDebugModeEnabled() && in_array($status, [419, 429, 500, 503], true));

            if (! $friendly || $request->expectsJson() && ! $request->header('X-Inertia')) {
                return $response;
            }

            if ($status === 419) {
                return back()->with('error', 'Your session expired. Please try again.');
            }

            $message = $status === 403 && $e instanceof HttpExceptionInterface && $e->getMessage() !== 'This action is unauthorized.'
                ? $e->getMessage()
                : null;

            return Inertia::render('Error', ['status' => $status, 'message' => $message ?: null])
                ->toResponse($request)
                ->setStatusCode($status);
        });
    })->create();
