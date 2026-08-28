<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Seed application roles
        $this->call([
            RoleSeeder::class,
        ]);

        // Get administrator role
        $adminRole = Role::where('slug', 'admin')->first();

        // Create default administrator
        User::updateOrCreate(
            [
                'email' => 'admin@drbilling.com',
            ],
            [
                'name' => 'System Administrator',
                'password' => 'Admin@12345',
                'role_id' => $adminRole->id,
                'is_active' => true,
            ]
        );
    }
}