<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Party;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Security / data-isolation audit. Every test here documents a real bug:
 * each one FAILS against the current code and should pass once fixed.
 */
class AuditSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function member(string $role, ?Business $business = null, array $attrs = []): User
    {
        return User::factory()->withRole($role, $business)->create($attrs);
    }

    /** A custom role in $business holding exactly $permissions. */
    private function customRole(Business $business, string $name, array $permissions): Role
    {
        $role = Role::create([
            'business_id' => $business->id,
            'name' => $name,
            'slug' => str($name)->slug('_'),
            'is_system' => false,
            'is_active' => true,
        ]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id'));

        return $role;
    }

    /** A user of $business on a custom role with exactly $permissions. */
    private function userWithPermissions(Business $business, array $permissions, string $roleName = 'Limited'): User
    {
        $role = $this->customRole($business, $roleName, $permissions);
        $user = $this->member('viewer', $business);
        $user->forceFill(['role_id' => $role->id])->save();

        return $user->fresh();
    }

    private function party(User $user, array $attrs = []): Party
    {
        return Party::create([
            'user_id' => $user->id,
            'business_id' => $user->business_id,
            'party_name' => 'Party '.uniqid(),
            'party_type' => 'both',
            'opening_balance' => 0,
            'opening_balance_type' => 'to_collect',
            ...$attrs,
        ]);
    }

    // ── Privilege escalation ─────────────────────────────────────────────

    /**
     * EXPECTED: a user who may edit roles can only grant permissions they
     * themselves hold. Editing their OWN custom role must not let them add
     * users.create / settings.edit etc. (should be 403 or a validation error,
     * and the role must keep its old permissions).
     */
    public function test_role_editor_cannot_grant_self_permissions_they_do_not_hold(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $editor = $this->userWithPermissions($owner->business, ['dashboard.view', 'roles.view', 'roles.edit'], 'Role Editor');

        $this->actingAs($editor)->put("/permissions/{$editor->role_id}", [
            'permissions' => ['dashboard.view', 'roles.view', 'roles.edit', 'users.create', 'users.edit', 'settings.edit'],
        ]);

        $this->assertFalse(
            $editor->fresh()->hasPermission('users.create'),
            'A roles.edit holder granted their own role users.create.'
        );
    }

    /**
     * EXPECTED: creating a role "copied from" another role must not give the
     * new role permissions the creator does not hold (e.g. copying Business
     * Admin's full permission set).
     */
    public function test_role_creator_cannot_clone_a_more_powerful_role(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $creator = $this->userWithPermissions($owner->business, ['dashboard.view', 'roles.view', 'roles.create'], 'Role Creator');

        $this->actingAs($creator)->post('/roles', [
            'name' => 'Cloned Admin',
            'copy_from' => Role::system('business_admin')->id,
        ]);

        $clone = Role::where('slug', 'cloned_admin')->first();
        $extra = $clone ? array_diff($clone->permissions()->pluck('name')->all(), $creator->permissionNames()) : [];

        $this->assertSame([], array_values($extra), 'New role received permissions its creator does not have.');
    }

    /**
     * EXPECTED: a user who can create users may only assign roles whose
     * permissions are a subset of their own. A limited "HR" role must not be
     * able to create a Business Admin (full access) account.
     */
    public function test_user_manager_cannot_assign_a_role_more_powerful_than_their_own(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $hr = $this->userWithPermissions($owner->business, ['dashboard.view', 'users.view', 'users.create'], 'HR');

        $this->actingAs($hr)->post('/users', [
            'name' => 'Puppet',
            'email' => 'puppet@example.test',
            'role_id' => Role::system('business_admin')->id,
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])->assertSessionHasErrors('role_id');
    }

    /**
     * EXPECTED: a user with only users.edit must not be able to reset the
     * password of a more privileged account (Business Admin) and so take it
     * over. Should be 403 and the admin's password must be unchanged.
     */
    public function test_user_manager_cannot_take_over_a_more_privileged_account(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $admin = $this->member('business_admin', $owner->business);
        $hr = $this->userWithPermissions($owner->business, ['dashboard.view', 'users.view', 'users.edit'], 'HR');

        $this->actingAs($hr)->put("/users/{$admin->id}", [
            'name' => $admin->name,
            'email' => $admin->email,
            'role_id' => $admin->role_id,
            'is_active' => true,
            'password' => 'Hijacked123',
            'password_confirmation' => 'Hijacked123',
        ]);

        $this->assertFalse(
            Hash::check('Hijacked123', $admin->fresh()->password),
            'A users.edit holder reset a Business Admin password.'
        );
    }

    /**
     * EXPECTED: deactivating a user is gated by users.delete (the toggle
     * route). A user with users.edit but NOT users.delete must not be able to
     * deactivate someone by sending is_active=false to PUT /users/{id}.
     */
    public function test_users_edit_without_users_delete_cannot_deactivate_via_update(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $cashier = $this->member('cashier', $owner->business);
        $editor = $this->userWithPermissions($owner->business, ['dashboard.view', 'users.view', 'users.edit'], 'User Editor');

        $this->actingAs($editor)->put("/users/{$cashier->id}", [
            'name' => $cashier->name,
            'email' => $cashier->email,
            'role_id' => $cashier->role_id,
            'is_active' => false,
        ]);

        $this->assertTrue($cashier->fresh()->is_active, 'users.edit alone deactivated a user (bypasses users.delete).');
    }

    /**
     * EXPECTED: like "you cannot deactivate your own account", a user must
     * not be able to deactivate the role they are signed in with (which
     * instantly locks out themselves and everyone else on that role).
     */
    public function test_user_cannot_deactivate_their_own_role(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $editor = $this->userWithPermissions($owner->business, ['dashboard.view', 'roles.view', 'roles.edit'], 'Supervisor');
        $colleague = $this->member('viewer', $owner->business);
        $colleague->forceFill(['role_id' => $editor->role_id])->save();

        $this->actingAs($editor)->put("/roles/{$editor->role_id}", [
            'name' => 'Supervisor',
            'is_active' => false,
        ]);

        $this->assertTrue(Role::find($editor->role_id)->is_active, 'User deactivated their own role and locked themselves out.');
    }

    /**
     * The grant rule must still let people hand out what they hold.
     */
    public function test_role_editor_can_grant_and_copy_permissions_they_hold(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $editor = $this->userWithPermissions($owner->business, ['dashboard.view', 'roles.view', 'roles.create', 'roles.edit', 'parties.view'], 'Role Editor');
        $target = $this->customRole($owner->business, 'Clerk', ['dashboard.view', 'users.create']);

        // May add a held permission, and keep one they don't hold (users.create).
        $this->actingAs($editor)->put("/permissions/{$target->id}", [
            'permissions' => ['dashboard.view', 'users.create', 'parties.view'],
        ])->assertSessionHasNoErrors();
        $this->assertEqualsCanonicalizing(['dashboard.view', 'users.create', 'parties.view'], $target->permissionNames());

        // Copying a stronger role keeps only what the creator holds.
        $this->actingAs($editor)->post('/roles', [
            'name' => 'Partial Copy',
            'copy_from' => Role::system('business_admin')->id,
        ])->assertSessionHasNoErrors();
        $copy = Role::where('slug', 'partial_copy')->firstOrFail();
        $this->assertEqualsCanonicalizing(
            array_values(array_intersect($editor->permissionNames(), Role::system('business_admin')->permissionNames())),
            $copy->permissionNames(),
        );
    }

    public function test_user_manager_can_assign_and_manage_roles_within_their_own_access(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $hr = $this->userWithPermissions($owner->business, ['dashboard.view', 'users.view', 'users.create', 'users.edit', 'parties.view'], 'HR');
        $clerk = $this->customRole($owner->business, 'Clerk', ['dashboard.view', 'parties.view']);

        $this->actingAs($hr)->post('/users', [
            'name' => 'New Clerk',
            'email' => 'clerk@example.test',
            'role_id' => $clerk->id,
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])->assertSessionHasNoErrors();

        $newClerk = User::where('email', 'clerk@example.test')->firstOrFail();
        $this->assertTrue($hr->canManage($newClerk));

        // The owner is unaffected by the rule.
        $this->assertTrue($owner->canAssignRole(Role::system('business_admin')));
    }

    // ── Authentication ───────────────────────────────────────────────────

    /**
     * EXPECTED: the 5-attempt login lockout applies to the ACCOUNT. Writing
     * the same mobile number differently ("98765 43210", "98765-43210", ...)
     * must not reset the counter. Currently the throttle key is the raw
     * input string, so each formatting variant gets 5 fresh guesses.
     */
    public function test_login_lockout_cannot_be_bypassed_by_reformatting_the_mobile_number(): void
    {
        $this->member('cashier', null, ['mobile' => '9876543210']);

        for ($i = 0; $i < 5; $i++) {
            $this->post('/login', ['login' => '9876543210', 'password' => 'wrong'.$i]);
        }

        $this->post('/login', ['login' => '98765 43210', 'password' => 'wrong-again'])
            ->assertSessionHasErrors(['login' => 'Too many attempts. Try again in 15 minute(s).']);
    }

    // ── Validation gaps ──────────────────────────────────────────────────

    /**
     * EXPECTED: a sales invoice can only be raised for a customer (or "both")
     * party, as offered by the create form. Posting a supplier-only party id
     * should fail validation on party_id.
     */
    public function test_sales_invoice_rejects_supplier_only_party(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $supplier = $this->party($owner, ['party_type' => 'supplier']);

        $this->actingAs($owner)->post('/invoices', [
            'type' => 'sales',
            'party_id' => $supplier->id,
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 10, 'tax_percent' => 0]],
        ])->assertSessionHasErrors('party_id');
    }

    /**
     * EXPECTED: invoice quantity/rate have upper bounds that fit the columns
     * (quantity decimal(12,3), rate/total decimal(15,2)), like products
     * (max 9999999999) and payments (max 9999999999999). Absurd values must
     * be a validation error, not an overflow/500 on MySQL.
     */
    public function test_invoice_item_quantity_and_rate_have_upper_bounds(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $customer = $this->party($owner);

        $this->actingAs($owner)->post('/invoices', [
            'type' => 'sales',
            'party_id' => $customer->id,
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Gold', 'quantity' => 99999999999, 'rate' => 999999999999999, 'tax_percent' => 0]],
        ])->assertSessionHasErrors(['items.0.quantity', 'items.0.rate']);
    }

    /**
     * EXPECTED: a malformed ?from= date on the activity log is ignored or
     * rejected (like the report pages do), not a 500 error.
     */
    public function test_activity_log_bad_date_filter_is_not_a_server_error(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);

        $this->actingAs($owner)->get('/activity-logs?from=not-a-date')->assertStatus(200);
        $this->actingAs($owner)->get('/activity-logs/export?to=not-a-date')->assertStatus(200);
    }

    /**
     * EXPECTED: CSV exports neutralise spreadsheet formulas (cells starting
     * with = + - @ are prefixed with ') so a party named "=1+2" cannot run as
     * a formula when the accountant opens the export in Excel.
     */
    public function test_report_csv_export_escapes_formula_cells(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $evil = $this->party($owner, ['party_name' => '=1+2']);

        $this->actingAs($owner)->post('/invoices', [
            'type' => 'sales',
            'party_id' => $evil->id,
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 10, 'tax_percent' => 0]],
        ])->assertSessionHasNoErrors();

        $csv = $this->get('/reports/register/sales?export=csv')->assertOk()->streamedContent();

        $this->assertStringContainsString('1+2', $csv); // sanity: the party's row was exported
        $this->assertStringNotContainsString(',=1+2,', $csv, 'Formula cell exported unescaped (CSV injection).');
    }
}
