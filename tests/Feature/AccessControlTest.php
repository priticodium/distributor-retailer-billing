<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Party;
use App\Models\Role;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AccessControlTest extends TestCase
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

    // ── Login ────────────────────────────────────────────────────────────

    public function test_login_with_email_or_mobile_records_last_login(): void
    {
        $user = $this->member('cashier', null, ['email' => 'cash@example.test', 'mobile' => '9876543210']);

        $this->post('/login', ['login' => '98765 43210', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertNotNull($user->fresh()->last_login_at);
        $this->assertDatabaseHas('activity_logs', ['user_id' => $user->id, 'event' => 'login']);

        $this->post('/logout');
        $this->assertGuest();

        $this->post('/login', ['login' => 'CASH@example.test', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_wrong_password_is_rejected_and_logged(): void
    {
        $user = $this->member('cashier');

        $this->post('/login', ['login' => $user->email, 'password' => 'nope'])->assertSessionHasErrors('login');
        $this->assertGuest();
        $this->assertDatabaseHas('activity_logs', ['user_id' => $user->id, 'event' => 'login_failed']);
    }

    public function test_deactivated_user_cannot_log_in_and_is_signed_out(): void
    {
        $user = $this->member('cashier', null, ['is_active' => false]);

        $this->post('/login', ['login' => $user->email, 'password' => 'password'])->assertSessionHasErrors('login');
        $this->assertGuest();

        // Deactivated while signed in: the next request signs them out.
        $active = $this->member('cashier');
        $this->actingAs($active)->get('/dashboard')->assertOk();
        $active->forceFill(['is_active' => false])->save();
        $this->get('/dashboard')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_idle_session_times_out(): void
    {
        config(['permissions.idle_timeout' => 30]);
        $user = $this->member('cashier');

        $this->actingAs($user)
            ->withSession(['last_activity_at' => now()->subMinutes(31)->getTimestamp()])
            ->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
        $this->assertDatabaseHas('activity_logs', ['user_id' => $user->id, 'event' => 'session_timeout']);
    }

    // ── Passwords ────────────────────────────────────────────────────────

    public function test_forgot_and_reset_password(): void
    {
        Notification::fake();
        $user = $this->member('cashier', null, ['mobile' => '9123456780']);

        // Unknown accounts get the same answer.
        $this->post('/forgot-password', ['login' => 'nobody@example.test'])->assertSessionHas('status');
        Notification::assertNothingSent();

        $this->post('/forgot-password', ['login' => '9123456780'])->assertSessionHas('status');
        Notification::assertSentTo($user, ResetPassword::class);

        $token = Password::createToken($user);
        $this->post('/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'NewPass123',
            'password_confirmation' => 'NewPass123',
        ])->assertRedirect('/login');

        $this->assertTrue(Hash::check('NewPass123', $user->fresh()->password));
    }

    public function test_change_password_requires_current_password(): void
    {
        $user = $this->member('viewer');
        $this->actingAs($user);

        $this->put('/profile/password', [
            'current_password' => 'wrong',
            'password' => 'Another123',
            'password_confirmation' => 'Another123',
        ])->assertSessionHasErrors('current_password');

        $this->put('/profile/password', [
            'current_password' => 'password',
            'password' => 'Another123',
            'password_confirmation' => 'Another123',
        ])->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('Another123', $user->fresh()->password));
        $this->assertNotNull($user->fresh()->password_changed_at);
    }

    // ── Permissions are enforced on the backend ──────────────────────────

    public function test_restricted_pages_return_403(): void
    {
        $viewer = $this->member('viewer');
        $this->actingAs($viewer);

        $this->get('/parties')->assertOk();
        $this->get('/parties/create')->assertForbidden()
            ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 403));
        $this->post('/parties', ['party_name' => 'X'])->assertForbidden();
        $this->get('/invoices/create?type=sales')->assertForbidden();
        $this->get('/users')->assertForbidden();
        $this->get('/roles')->assertForbidden();
        $this->get('/activity-logs')->assertForbidden();

        $sales = $this->member('salesperson');
        $this->actingAs($sales);
        $this->get('/invoices/create?type=sales')->assertOk();
        $this->get('/invoices/create?type=purchase')->assertForbidden();
    }

    public function test_shared_permissions_follow_the_role(): void
    {
        $this->actingAs($this->member('viewer'))
            ->get('/parties')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.permissions', fn ($p) => in_array('parties.view', $p->all(), true)
                    && ! in_array('parties.create', $p->all(), true)));
    }

    // ── Business isolation ───────────────────────────────────────────────

    public function test_users_only_see_their_own_business(): void
    {
        $mine = $this->member(Role::BUSINESS_OWNER);
        $theirs = $this->member(Role::BUSINESS_OWNER);

        Party::create(['user_id' => $theirs->id, 'business_id' => $theirs->business_id, 'party_name' => 'Secret Co', 'party_type' => 'customer', 'opening_balance_type' => 'to_collect']);

        $this->actingAs($mine);

        $this->get('/parties')->assertInertia(fn (Assert $page) => $page->where('parties.data', []));
        $this->get('/users')->assertInertia(fn (Assert $page) => $page->has('users.data', 1));
        $this->get("/users/{$theirs->id}/edit")->assertNotFound();
        $this->patch("/users/{$theirs->id}/toggle")->assertNotFound();
        $this->assertTrue($theirs->fresh()->is_active);
    }

    public function test_teammates_in_the_same_business_share_data(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $clerk = $this->member('salesperson', $owner->business);

        Party::create(['user_id' => $owner->id, 'business_id' => $owner->business_id, 'party_name' => 'Shared Co', 'party_type' => 'customer', 'opening_balance_type' => 'to_collect']);

        $this->actingAs($clerk)->get('/parties')->assertInertia(fn (Assert $page) => $page->has('parties.data', 1));
    }

    // ── User management ──────────────────────────────────────────────────

    public function test_owner_adds_and_deactivates_a_user(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $this->actingAs($owner);

        $this->post('/users', [
            'name' => 'New Cashier',
            'email' => 'new@example.test',
            'mobile' => '9000000001',
            'role_id' => Role::system('cashier')->id,
            'business_id' => 999, // ignored for non-super-admins
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])->assertRedirect('/users');

        $new = User::where('email', 'new@example.test')->firstOrFail();
        $this->assertSame($owner->business_id, $new->business_id);
        $this->assertSame($owner->id, $new->created_by);

        $this->patch("/users/{$new->id}/toggle")->assertRedirect();
        $this->assertFalse($new->fresh()->is_active);
        $this->assertDatabaseHas('activity_logs', ['event' => 'user_deactivated']);
    }

    public function test_roles_cannot_be_escalated(): void
    {
        $admin = $this->member('business_admin');
        $this->actingAs($admin);

        $payload = fn (string $role) => [
            'name' => 'Sneaky',
            'email' => 'sneaky'.uniqid().'@example.test',
            'role_id' => Role::system($role)->id,
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ];

        $this->post('/users', $payload(Role::SUPER_ADMIN))->assertSessionHasErrors('role_id');
        $this->post('/users', $payload(Role::BUSINESS_OWNER))->assertSessionHasErrors('role_id');
        $this->post('/users', $payload('manager'))->assertSessionHasNoErrors();

        // Can't change own role.
        $this->put("/users/{$admin->id}", [
            'name' => $admin->name,
            'email' => $admin->email,
            'role_id' => Role::system(Role::BUSINESS_OWNER)->id,
        ]);
        $this->assertSame('business_admin', $admin->fresh()->role->slug);
    }

    // ── Roles & permission matrix ────────────────────────────────────────

    public function test_custom_role_permissions_apply_immediately(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $this->actingAs($owner);

        $this->post('/roles', ['name' => 'Billing Clerk'])->assertRedirect();
        $role = Role::where('slug', 'billing_clerk')->firstOrFail();
        $this->assertSame($owner->business_id, $role->business_id);

        $this->put("/permissions/{$role->id}", ['permissions' => ['dashboard.view', 'parties.view', 'parties.create']])
            ->assertSessionHasNoErrors();

        $this->put("/permissions/{$role->id}", ['permissions' => ['made.up']])->assertSessionHasErrors();

        $clerk = $this->member('cashier', $owner->business);
        $clerk->forceFill(['role_id' => $role->id])->save();

        $this->actingAs($clerk->fresh());
        $this->get('/parties/create')->assertOk();
        $this->get('/sales')->assertForbidden();
    }

    public function test_business_cannot_edit_built_in_roles_or_other_businesses_roles(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $other = $this->member(Role::BUSINESS_OWNER);
        $foreign = Role::create(['business_id' => $other->business_id, 'name' => 'Theirs', 'slug' => 'theirs', 'is_system' => false, 'is_active' => true]);

        $this->actingAs($owner);

        $this->put('/permissions/'.Role::system('viewer')->id, ['permissions' => ['users.delete']])->assertForbidden();
        $this->put("/permissions/{$foreign->id}", ['permissions' => []])->assertNotFound();
        $this->delete('/roles/'.Role::system('viewer')->id)->assertForbidden();
    }

    public function test_super_admin_sees_every_business(): void
    {
        $this->member(Role::BUSINESS_OWNER);
        $this->member(Role::BUSINESS_OWNER);

        $this->actingAs(User::factory()->superAdmin()->create())
            ->get('/users')
            ->assertInertia(fn (Assert $page) => $page->has('users.data', 3)->where('showBusiness', true));
    }

    public function test_activity_logs_are_scoped_and_exportable(): void
    {
        $owner = $this->member(Role::BUSINESS_OWNER);
        $other = $this->member(Role::BUSINESS_OWNER);
        ActivityLog::record('profile_updated', 'Mine', $owner);
        ActivityLog::record('profile_updated', 'Not mine', $other);

        $this->actingAs($owner);
        $this->get('/activity-logs')->assertInertia(fn (Assert $page) => $page
            ->has('logs.data', 1)
            ->where('logs.data.0.description', 'Mine'));

        $csv = $this->get('/activity-logs/export')->assertOk()->streamedContent();
        $this->assertStringContainsString('Mine', $csv);
        $this->assertStringNotContainsString('Not mine', $csv);
    }

    public function test_screens_render(): void
    {
        $this->actingAs($this->member(Role::BUSINESS_OWNER));

        foreach ([
            '/users' => 'Users/Index',
            '/users/create' => 'Users/Form',
            '/roles' => 'Roles/Index',
            '/permissions' => 'Permissions/Index',
            '/profile' => 'Profile/Show',
            '/activity-logs' => 'ActivityLogs/Index',
        ] as $url => $component) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->component($component));
        }

        $this->post('/logout');
        $this->get('/forgot-password')->assertInertia(fn (Assert $page) => $page->component('Auth/ForgotPassword'));
        $this->get('/reset-password/abc?email=a@b.test')->assertInertia(fn (Assert $page) => $page->component('Auth/ResetPassword'));
    }
}
