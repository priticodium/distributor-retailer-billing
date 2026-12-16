<?php

use App\Http\Controllers\AccountsReportController;
use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BankAccountController;
use App\Http\Controllers\BranchController;
use App\Http\Controllers\BusinessLogoController;
use App\Http\Controllers\CompanyController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GstReportController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\PartyController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductImportController;
use App\Http\Controllers\PartyImportController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PermissionController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WarehouseController;
use App\Http\Middleware\EnsureAccountIsActive;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect()->route('login'));

/*
|--------------------------------------------------------------------------
| Guests
|--------------------------------------------------------------------------
*/

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register',[AuthController::class, 'register'])->middleware('throttle:10,1');

    Route::get('/forgot-password', [PasswordResetController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'store'])
        ->middleware('throttle:password-reset')->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])
        ->middleware('throttle:10,1')->name('password.update');
});

/*
|--------------------------------------------------------------------------
| Signed-in users
|--------------------------------------------------------------------------
|
| Every route is protected by a `can:<module>.<action>` permission check
| on the server. Hiding a button in the UI is never the only guard.
|
*/

Route::middleware(['auth', EnsureAccountIsActive::class])->group(function () {

    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // Business logo, stored in the database (see BusinessLogoController).
    Route::get('/business-logo/{business}', BusinessLogoController::class)->name('business.logo');

    // Own profile — every signed-in user.
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'password'])
        ->middleware('throttle:6,1')->name('profile.password');

    Route::get('/dashboard', DashboardController::class)->middleware('can:dashboard.view')->name('dashboard');

    // Company master (manufacturers / brands)
    Route::get('/companies', [CompanyController::class, 'index'])->middleware('can:products.view')->name('companies.index');
    Route::post('/companies', [CompanyController::class, 'store'])->middleware('can:products.create')->name('companies.store');
    Route::put('/companies/{company}', [CompanyController::class, 'update'])->middleware('can:products.edit')->name('companies.update');
    Route::patch('/companies/{company}/toggle', [CompanyController::class, 'toggle'])->middleware('can:products.edit')->name('companies.toggle');

    // Reports (?export=csv also needs reports.export)
    Route::middleware('can:reports.view')->prefix('reports')->name('reports.')->group(function () {
        Route::get('/', [ReportController::class, 'index'])->name('index');
        Route::get('/register/{type}', [ReportController::class, 'register'])->whereIn('type', ['sales', 'purchase'])->name('register');
        Route::get('/gst', [ReportController::class, 'gst'])->name('gst');
        Route::get('/outstanding', [ReportController::class, 'outstanding'])->name('outstanding');
        Route::get('/ledger', [ReportController::class, 'ledger'])->name('ledger');
        Route::get('/stock', [ReportController::class, 'stock'])->name('stock');
        Route::get('/payments', [ReportController::class, 'payments'])->name('payments');

        Route::get('/gstr-1', [GstReportController::class, 'gstr1'])->name('gstr1');
        Route::get('/gstr-2', [GstReportController::class, 'gstr2'])->name('gstr2');
        Route::get('/gstr-3b', [GstReportController::class, 'gstr3b'])->name('gstr3b');
        Route::get('/gst-items/{type}', [GstReportController::class, 'items'])->whereIn('type', ['sales', 'purchase'])->name('gst-items');
        Route::get('/hsn', [GstReportController::class, 'hsn'])->name('hsn');

        Route::get('/profit-loss', [AccountsReportController::class, 'profitLoss'])->name('profit-loss');
        Route::get('/balance-sheet', [AccountsReportController::class, 'balanceSheet'])->name('balance-sheet');
        Route::get('/bill-profit', [AccountsReportController::class, 'billProfit'])->name('bill-profit');
        Route::get('/summary/{type}', [AccountsReportController::class, 'summary'])->whereIn('type', ['sales', 'purchase'])->name('summary');
        Route::get('/daybook', [AccountsReportController::class, 'daybook'])->name('daybook');
        Route::get('/cash-bank', [AccountsReportController::class, 'cashBank'])->name('cash-bank');
    });

    // Product master
    Route::get('/products', [ProductController::class, 'index'])->middleware('can:products.view')->name('products.index');
    Route::get('/products/create', [ProductController::class, 'create'])->middleware('can:products.create')->name('products.create');
    Route::post('/products', [ProductController::class, 'store'])->middleware('can:products.create')->name('products.store');
    Route::get('/products/import', [ProductImportController::class, 'create'])->middleware('can:products.create')->name('products.import');
    Route::get('/products/import/template', [ProductImportController::class, 'template'])->middleware('can:products.create')->name('products.import.template');
    Route::post('/products/import', [ProductImportController::class, 'store'])->middleware('can:products.create')->name('products.import.store');
    Route::get('/products/{product}/edit', [ProductController::class, 'edit'])->middleware('can:products.edit')->name('products.edit');
    Route::put('/products/{product}', [ProductController::class, 'update'])->middleware('can:products.edit')->name('products.update');
    Route::patch('/products/{product}/toggle', [ProductController::class, 'toggle'])->middleware('can:products.edit')->name('products.toggle');

    // Parties
    Route::get('/parties', [PartyController::class, 'index'])->middleware('can:parties.view')->name('parties.index');
    Route::get('/parties/create', [PartyController::class, 'create'])->middleware('can:parties.create')->name('parties.create');
    Route::get('/parties/gstin/{gstin}', [PartyController::class, 'gstinDetails'])->middleware(['can:parties.create', 'throttle:30,1'])->name('parties.gstin');
    Route::post('/parties', [PartyController::class, 'store'])->middleware('can:parties.create')->name('parties.store');
    Route::get('/parties/import', [PartyImportController::class, 'create'])->middleware('can:parties.create')->name('parties.import');
    Route::get('/parties/import/template', [PartyImportController::class, 'template'])->middleware('can:parties.create')->name('parties.import.template');
    Route::post('/parties/import', [PartyImportController::class, 'store'])->middleware('can:parties.create')->name('parties.import.store');

    // Sales & purchase invoices. Creating checks sales.create or
    // purchases.create inside the controller, depending on the type.
    Route::get('/sales', [InvoiceController::class, 'index'])->defaults('type', 'sales')->middleware('can:sales.view')->name('sales.index');
    Route::get('/purchases', [InvoiceController::class, 'index'])->defaults('type', 'purchase')->middleware('can:purchases.view')->name('purchases.index');
    Route::get('/invoices/create', [InvoiceController::class, 'create'])->name('invoices.create');
    Route::post('/invoices', [InvoiceController::class, 'store'])->name('invoices.store');
    Route::get('/invoices/{invoice}', [InvoiceController::class, 'show'])->whereNumber('invoice')->name('invoices.show');

    // Payments
    Route::get('/payments-in', [PaymentController::class, 'index'])->defaults('type', 'in')->middleware('can:payments.view')->name('payments-in.index');
    Route::get('/payments-out', [PaymentController::class, 'index'])->defaults('type', 'out')->middleware('can:payments.view')->name('payments-out.index');
    Route::get('/payments/create', [PaymentController::class, 'create'])->middleware('can:payments.create')->name('payments.create');
    Route::post('/payments', [PaymentController::class, 'store'])->middleware('can:payments.create')->name('payments.store');

    // Cash & bank
    Route::get('/cash-bank', [BankAccountController::class, 'index'])->middleware('can:cash_bank.view')->name('cash-bank.index');
    Route::post('/cash-bank', [BankAccountController::class, 'store'])->middleware('can:cash_bank.create')->name('cash-bank.store');

    // Users
    Route::get('/users', [UserController::class, 'index'])->middleware('can:users.view')->name('users.index');
    Route::get('/users/create', [UserController::class, 'create'])->middleware('can:users.create')->name('users.create');
    Route::post('/users', [UserController::class, 'store'])->middleware('can:users.create')->name('users.store');
    Route::get('/users/{user}/edit', [UserController::class, 'edit'])->middleware('can:users.edit')->name('users.edit');
    Route::put('/users/{user}', [UserController::class, 'update'])->middleware('can:users.edit')->name('users.update');
    Route::patch('/users/{user}/toggle', [UserController::class, 'toggle'])->middleware('can:users.delete')->name('users.toggle');

    // Roles & permissions
    Route::get('/roles', [RoleController::class, 'index'])->middleware('can:roles.view')->name('roles.index');
    Route::post('/roles', [RoleController::class, 'store'])->middleware('can:roles.create')->name('roles.store');
    Route::put('/roles/{role}', [RoleController::class, 'update'])->middleware('can:roles.edit')->name('roles.update');
    Route::delete('/roles/{role}', [RoleController::class, 'destroy'])->middleware('can:roles.delete')->name('roles.destroy');
    Route::get('/permissions', [PermissionController::class, 'index'])->middleware('can:roles.view')->name('permissions.index');
    Route::put('/permissions/{role}', [PermissionController::class, 'update'])->middleware('can:roles.edit')->name('permissions.update');

    // Activity logs
    Route::get('/activity-logs', [ActivityLogController::class, 'index'])->middleware('can:activity_logs.view')->name('activity-logs.index');
    Route::get('/activity-logs/export', [ActivityLogController::class, 'export'])->middleware('can:activity_logs.export')->name('activity-logs.export');

    // Business settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::redirect('/', '/settings/business')->name('index');

        Route::middleware('can:settings.view')->group(function () {
            Route::get('/business', [SettingsController::class, 'profile'])->name('profile');
            Route::get('/gst', [SettingsController::class, 'gst'])->name('gst');
            Route::get('/financial-year', [SettingsController::class, 'financialYear'])->name('financial-year');
            Route::get('/invoice', [SettingsController::class, 'invoice'])->name('invoice');
            Route::get('/payment', [SettingsController::class, 'payment'])->name('payment');
            Route::get('/branches', [BranchController::class, 'index'])->name('branches');
            Route::get('/warehouses', [WarehouseController::class, 'index'])->name('warehouses');
        });

        Route::middleware('can:settings.edit')->group(function () {
            // POST (not PUT) so the logo file can be uploaded.
            Route::post('/business', [SettingsController::class, 'updateProfile'])->name('profile.update');
            Route::put('/gst', [SettingsController::class, 'updateGst'])->name('gst.update');
            Route::put('/financial-year', [SettingsController::class, 'updateFinancialYear'])->name('financial-year.update');
            Route::put('/invoice', [SettingsController::class, 'updateInvoice'])->name('invoice.update');
            Route::put('/payment', [SettingsController::class, 'updatePayment'])->name('payment.update');

            Route::post('/branches', [BranchController::class, 'store'])->name('branches.store');
            Route::put('/branches/{branch}', [BranchController::class, 'update'])->name('branches.update');
            Route::patch('/branches/{branch}/toggle', [BranchController::class, 'toggle'])->name('branches.toggle');

            Route::post('/warehouses', [WarehouseController::class, 'store'])->name('warehouses.store');
            Route::put('/warehouses/{warehouse}', [WarehouseController::class, 'update'])->name('warehouses.update');
            Route::patch('/warehouses/{warehouse}/toggle', [WarehouseController::class, 'toggle'])->name('warehouses.toggle');
        });
    });
});
