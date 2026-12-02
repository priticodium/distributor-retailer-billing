<?php

namespace Database\Seeders;

use App\Models\Business;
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
        // Permissions and the built-in roles.
        $this->call([
            RoleSeeder::class,
        ]);

        // Default Super Admin. firstOrCreate so re-seeding never resets a
        // password that has since been changed.
        $admin = User::firstOrCreate(
            ['email' => 'admin@drbilling.com'],
            [
                'name' => 'System Administrator',
                'password' => 'Admin@12345',
                'is_active' => true,
            ]
        );

        $admin->forceFill([
            'role_id' => Role::system(Role::SUPER_ADMIN)->id,
            'business_id' => $admin->business_id
                ?? Business::firstOrCreate(['name' => 'VedaSetu BizSuite'], ['is_active' => true])->id,
        ])->save();
    }
}
