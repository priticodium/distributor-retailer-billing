<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Syncs the permission catalogue and the built-in system roles from
 * config/permissions.php. Safe to run again after changing the config:
 * new permissions are added, removed ones deleted, and system roles
 * get their default permissions back.
 */
class RoleSeeder extends Seeder
{
    /** Roles from the first version of the app, mapped to the new ones. */
    private const LEGACY = [
        'admin' => Role::SUPER_ADMIN,
        'distributor' => Role::BUSINESS_OWNER,
        'retailer' => Role::BUSINESS_OWNER,
    ];

    public function run(): void
    {
        DB::transaction(function () {
            $this->syncPermissions();
            $roles = $this->syncSystemRoles();
            $this->migrateLegacyRoles($roles);
        });
    }

    private function syncPermissions(): void
    {
        $names = Permission::catalogue();

        foreach ($names as $name) {
            [$module, $action] = explode('.', $name, 2);
            Permission::updateOrCreate(['name' => $name], compact('module', 'action'));
        }

        Permission::whereNotIn('name', $names)->delete();
    }

    /**
     * @return array<string, Role>
     */
    private function syncSystemRoles(): array
    {
        $ids = Permission::pluck('id', 'name');
        $roles = [];

        foreach (config('permissions.roles') as $slug => $definition) {
            $role = Role::updateOrCreate(
                ['slug' => $slug, 'business_id' => null],
                [
                    'name' => $definition['name'],
                    'description' => $definition['description'],
                    'is_system' => true,
                    'is_active' => true,
                ]
            );

            $role->permissions()->sync(
                collect(Permission::expand($definition['permissions']))
                    ->map(fn ($name) => $ids[$name])
                    ->all()
            );

            $roles[$slug] = $role;
        }

        return $roles;
    }

    /**
     * @param  array<string, Role>  $roles
     */
    private function migrateLegacyRoles(array $roles): void
    {
        foreach (self::LEGACY as $old => $new) {
            $legacy = Role::where('slug', $old)->whereNull('business_id')->where('is_system', false)->first();

            if (! $legacy) {
                continue;
            }

            User::where('role_id', $legacy->id)->update(['role_id' => $roles[$new]->id]);
            $legacy->delete();
        }

        // Anyone left without a role owns the business they belong to.
        User::whereNull('role_id')->update(['role_id' => $roles[Role::BUSINESS_OWNER]->id]);
    }
}
