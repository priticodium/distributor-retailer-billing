<?php

/*
|--------------------------------------------------------------------------
| Permission catalogue
|--------------------------------------------------------------------------
|
| Every permission is "<module>.<action>", e.g. "sales.approve".
| Routes are protected with the `can:<permission>` middleware, so the
| backend always enforces these; the UI only hides what you can't use.
|
| `roles` lists the default permissions of each built-in system role.
| '*' = every permission. 'module.*' = every action of that module.
|
*/

return [

    'actions' => [
        'view' => 'View',
        'create' => 'Create',
        'edit' => 'Edit',
        'delete' => 'Delete',
        'approve' => 'Approve',
        'cancel' => 'Cancel',
        'print' => 'Print',
        'export' => 'Export',
    ],

    'modules' => [
        'dashboard' => ['label' => 'Dashboard', 'actions' => ['view']],
        'parties' => ['label' => 'Parties', 'actions' => ['view', 'create', 'edit', 'delete', 'export']],
        'products' => ['label' => 'Products', 'actions' => ['view', 'create', 'edit', 'delete', 'export']],
        'sales' => ['label' => 'Sales Invoices', 'actions' => ['view', 'create', 'edit', 'delete', 'approve', 'cancel', 'print', 'export']],
        'purchases' => ['label' => 'Purchase Invoices', 'actions' => ['view', 'create', 'edit', 'delete', 'approve', 'cancel', 'print', 'export']],
        'payments' => ['label' => 'Payments', 'actions' => ['view', 'create', 'edit', 'delete', 'cancel', 'print', 'export']],
        'cash_bank' => ['label' => 'Cash & Bank', 'actions' => ['view', 'create', 'edit', 'delete', 'export']],
        'users' => ['label' => 'Users', 'actions' => ['view', 'create', 'edit', 'delete']],
        'roles' => ['label' => 'Roles & Permissions', 'actions' => ['view', 'create', 'edit', 'delete']],
        'reports' => ['label' => 'Reports', 'actions' => ['view', 'export']],
        'activity_logs' => ['label' => 'Activity Logs', 'actions' => ['view', 'export']],
        'settings' => ['label' => 'Business Settings', 'actions' => ['view', 'edit']],
    ],

    'roles' => [
        'super_admin' => [
            'name' => 'Super Admin',
            'description' => 'Platform administrator. Full access to every business.',
            'permissions' => ['*'],
        ],
        'business_owner' => [
            'name' => 'Business Owner',
            'description' => 'Owns the business. Full access within it.',
            'permissions' => ['*'],
        ],
        'business_admin' => [
            'name' => 'Business Admin',
            'description' => 'Runs the business day to day, including users and roles.',
            'permissions' => ['*'],
        ],
        'manager' => [
            'name' => 'Manager',
            'description' => 'Manages sales, purchases and payments; can approve and cancel.',
            'permissions' => [
                'dashboard.view',
                'parties.*', 'products.*', 'sales.*', 'purchases.*', 'payments.*',
                'cash_bank.view', 'cash_bank.export',
                'reports.*',
                'users.view', 'activity_logs.view', 'settings.view',
            ],
        ],
        'accountant' => [
            'name' => 'Accountant',
            'description' => 'Records payments and manages cash and bank accounts.',
            'permissions' => [
                'dashboard.view',
                'parties.view', 'parties.edit', 'parties.export',
                'products.view', 'products.export',
                'sales.view', 'sales.print', 'sales.export',
                'purchases.view', 'purchases.print', 'purchases.export',
                'payments.*', 'cash_bank.*', 'reports.*', 'settings.view',
            ],
        ],
        'salesperson' => [
            'name' => 'Salesperson',
            'description' => 'Creates customers and sales invoices.',
            'permissions' => [
                'dashboard.view',
                'parties.view', 'parties.create', 'parties.edit',
                'products.view',
                'sales.view', 'sales.create', 'sales.edit', 'sales.print',
                'payments.view', 'payments.create',
            ],
        ],
        'purchase_manager' => [
            'name' => 'Purchase Manager',
            'description' => 'Manages suppliers and purchase invoices.',
            'permissions' => [
                'dashboard.view',
                'parties.view', 'parties.create', 'parties.edit',
                'products.view', 'products.create', 'products.edit',
                'purchases.view', 'purchases.create', 'purchases.edit',
                'purchases.approve', 'purchases.cancel', 'purchases.print',
                'payments.view', 'reports.view',
            ],
        ],
        'warehouse_manager' => [
            'name' => 'Warehouse Manager',
            'description' => 'Keeps product stock and sees invoices to handle dispatch and receipt.',
            'permissions' => [
                'dashboard.view',
                'parties.view',
                'products.view', 'products.edit',
                'sales.view', 'sales.print',
                'purchases.view', 'purchases.print',
                'reports.view',
            ],
        ],
        'cashier' => [
            'name' => 'Cashier',
            'description' => 'Collects and records payments.',
            'permissions' => [
                'dashboard.view',
                'parties.view', 'products.view',
                'sales.view', 'sales.print',
                'payments.view', 'payments.create', 'payments.print',
                'cash_bank.view',
            ],
        ],
        'viewer' => [
            'name' => 'Viewer',
            'description' => 'Read-only access to business data.',
            'permissions' => [
                'dashboard.view', 'parties.view', 'products.view', 'sales.view',
                'purchases.view', 'payments.view', 'cash_bank.view', 'reports.view',
            ],
        ],
    ],

    /*
     * Minutes of inactivity before a user is signed out automatically.
     */
    'idle_timeout' => (int) env('SESSION_IDLE_TIMEOUT', 30),
];
