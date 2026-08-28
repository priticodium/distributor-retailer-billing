<?php

use App\Http\Controllers\AuthController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\PartyController;

Route::get('/', function () {
    return redirect()->route('login');
});

Route::middleware('guest')->group(function () {

    Route::get('/login', [
        AuthController::class,
        'showLogin',
    ])->name('login');

    Route::post('/login', [
        AuthController::class,
        'login',
    ]);

    Route::post('/register', [
        AuthController::class,
        'register',
    ]);
});

Route::middleware('auth')->group(function () {

    Route::get('/dashboard', function () {
        return Inertia::render('Dashboard');
    })->name('dashboard');

    Route::post('/logout', [
        AuthController::class,
        'logout',
    ])->name('logout');
   
    Route::get('/parties', [
    PartyController::class,
    'index'
])->name('parties.index');

Route::get('/parties/create', [
    PartyController::class,
    'create'
])->name('parties.create');

Route::post('/parties', [
    PartyController::class,
    'store'
])->name('parties.store');
});