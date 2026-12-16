<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Payment;
use App\Models\Role;
use App\Models\User;
use App\Models\Warehouse;
use App\Support\InvoiceCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BusinessSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Business $business;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();

        $this->owner = User::factory()->withRole(Role::BUSINESS_OWNER)->create();
        $this->business = $this->owner->business;
        $this->business->update(['state_code' => '27', 'gstin' => '27ABCDE1234F1Z5']);
        $this->actingAs($this->owner);
    }

    private function party(array $attrs = []): Party
    {
        return Party::create([
            'user_id' => $this->owner->id,
            'business_id' => $this->business->id,
            'party_name' => 'Party '.uniqid(),
            'party_type' => 'both',
            'opening_balance_type' => 'to_collect',
            ...$attrs,
        ]);
    }

    private function sell(array $attrs = []): Invoice
    {
        $this->post('/invoices', [
            'type' => 'sales',
            'party_id' => $this->party()->id,
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]],
            ...$attrs,
        ])->assertSessionHasNoErrors();

        return Invoice::latest('id')->first();
    }

    // ── Registration & profile ───────────────────────────────────────────

    public function test_sign_in_and_create_account_are_separate_pages(): void
    {
        auth()->logout();

        $this->get('/login')->assertOk()->assertInertia(fn ($page) => $page->component('Auth/Auth')->where('mode', 'login'));
        $this->get('/register')->assertOk()->assertInertia(fn ($page) => $page->component('Auth/Auth')->where('mode', 'register'));
    }

    public function test_new_business_gets_branch_warehouse_and_numbering(): void
    {
        auth()->logout();

        $this->post('/register', [
            'name' => 'Asha',
            'business_name' => 'Asha Traders',
            'email' => 'asha@example.test',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])->assertRedirect('/dashboard');

        $business = Business::where('name', 'Asha Traders')->sole();
        $this->assertSame(1, $business->branches()->where('is_default', true)->count());
        $this->assertSame(1, $business->warehouses()->where('is_default', true)->count());
        $this->assertSame(4, $business->series()->count());
    }

    public function test_profile_validates_gstin_against_state_and_pan(): void
    {
        $base = ['name' => 'Acme', 'state_code' => '27'];

        $this->post('/settings/business', [...$base, 'gstin' => 'NOT-A-GSTIN'])->assertSessionHasErrors('gstin');
        $this->post('/settings/business', [...$base, 'gstin' => '29ABCDE1234F1Z5'])->assertSessionHasErrors('gstin');
        $this->post('/settings/business', [...$base, 'gstin' => '27ABCDE1234F1Z5', 'pan' => 'ZZZZZ9999Z'])->assertSessionHasErrors('pan');
        $this->post('/settings/business', [...$base, 'pincode' => '12345'])->assertSessionHasErrors('pincode');

        $this->post('/settings/business', [
            ...$base,
            'legal_name' => 'Acme Private Limited',
            'gstin' => '27abcde1234f1z5',
            'pan' => 'abcde1234f',
            'pincode' => '411001',
        ])->assertSessionHasNoErrors();

        $this->business->refresh();
        $this->assertSame('27ABCDE1234F1Z5', $this->business->gstin);
        $this->assertSame('ABCDE1234F', $this->business->pan);
    }

    public function test_logo_upload_and_removal(): void
    {
        Storage::fake('public');

        $this->post('/settings/business', ['name' => 'Acme', 'logo' => UploadedFile::fake()->image('logo.png', 200, 200)])
            ->assertSessionHasNoErrors();

        // Stored in the database (no disk needed) and served from a versioned URL.
        $business = $this->business->fresh();
        $this->assertStringStartsWith(Business::DB_LOGO_PREFIX, $business->logo_path);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $url = $business->logoUrl();
        $this->assertStringContainsString('/business-logo/'.$business->id.'?v=', $url);

        $this->get($url)
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png')
            ->assertHeader('Cache-Control', 'immutable, max-age=31536000, private');

        // Another business can't fetch it.
        $other = User::factory()->withRole()->create();
        $this->actingAs($other)->get($url)->assertNotFound();
        $this->actingAs($this->owner);

        // A new logo gets a new URL, so cached copies aren't reused.
        $this->post('/settings/business', ['name' => 'Acme', 'logo' => UploadedFile::fake()->image('new.png', 300, 300)]);
        $this->assertNotSame($url, $this->business->fresh()->logoUrl());

        $this->post('/settings/business', ['name' => 'Acme', 'logo' => UploadedFile::fake()->create('x.pdf', 10)])
            ->assertSessionHasErrors('logo');

        $this->post('/settings/business', ['name' => 'Acme', 'remove_logo' => true])->assertSessionHasNoErrors();
        $this->assertNull($this->business->fresh()->logo_path);
        $this->assertNull($this->business->fresh()->logoUrl());
        $this->get($url)->assertNotFound();
    }

    public function test_a_logo_saved_on_disk_before_still_shows_and_is_cleaned_up(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('logos/old.png', 'png-bytes');
        $this->business->forceFill(['logo_path' => 'logos/old.png'])->save();

        $this->assertStringEndsWith('logos/old.png', $this->business->fresh()->logoUrl());

        $this->post('/settings/business', ['name' => 'Acme', 'logo' => UploadedFile::fake()->image('logo.png', 200, 200)])
            ->assertSessionHasNoErrors();

        Storage::disk('public')->assertMissing('logos/old.png');
    }

    public function test_settings_changes_are_logged_with_old_and_new_values(): void
    {
        $this->put('/settings/gst', [
            'gst_registered' => true,
            'gst_scheme' => 'regular',
            'default_tax_rate' => 12,
            'price_mode' => 'inclusive',
        ])->assertSessionHasNoErrors();

        $log = ActivityLog::where('event', 'settings_updated')->latest('id')->firstOrFail();
        $this->assertSame($this->business->id, $log->business_id);
        $this->assertSame('exclusive', $log->properties['changes']['price_mode']['from']);
        $this->assertSame('inclusive', $log->properties['changes']['price_mode']['to']);

        // Saving without changes doesn't add noise.
        $count = ActivityLog::count();
        $this->put('/settings/gst', ['gst_registered' => true, 'gst_scheme' => 'regular', 'default_tax_rate' => 12, 'price_mode' => 'inclusive']);
        $this->assertSame($count, ActivityLog::count());
    }

    // ── Permissions & isolation ──────────────────────────────────────────

    public function test_settings_permissions_are_enforced(): void
    {
        $accountant = User::factory()->withRole('accountant', $this->business)->create();
        $this->actingAs($accountant);

        $this->get('/settings/gst')->assertOk()->assertInertia(fn (Assert $p) => $p->where('canEdit', false));
        $this->put('/settings/gst', ['gst_registered' => false, 'gst_scheme' => 'regular', 'default_tax_rate' => 0, 'price_mode' => 'exclusive'])
            ->assertForbidden();
        $this->post('/settings/branches', ['name' => 'Sneaky'])->assertForbidden();

        $this->actingAs(User::factory()->withRole('salesperson', $this->business)->create());
        $this->get('/settings/business')->assertForbidden();
    }

    public function test_settings_are_per_business(): void
    {
        $other = User::factory()->withRole(Role::BUSINESS_OWNER)->create();
        $otherBranch = $other->business->branches()->first();
        $otherWarehouse = $other->business->warehouses()->first();

        $this->put('/settings/invoice', $this->invoiceSettings(['prefix' => 'ACME']))->assertSessionHasNoErrors();
        $this->assertSame('SL', $other->business->seriesFor('sales')->prefix);

        $this->put("/settings/branches/{$otherBranch->id}", ['name' => 'Hijack'])->assertNotFound();
        $this->patch("/settings/warehouses/{$otherWarehouse->id}/toggle")->assertNotFound();
        $this->post('/settings/warehouses', ['name' => 'W2', 'branch_id' => $otherBranch->id])->assertSessionHasErrors('branch_id');
        $this->post('/invoices', [
            'type' => 'sales', 'party_id' => $this->party()->id, 'invoice_date' => now()->toDateString(),
            'branch_id' => $otherBranch->id,
            'items' => [['item_name' => 'A', 'quantity' => 1, 'rate' => 1, 'tax_percent' => 0]],
        ])->assertSessionHasErrors('branch_id');
    }

    // ── Invoice numbering ────────────────────────────────────────────────

    private function invoiceSettings(array $sales = []): array
    {
        return [
            'series' => [
                ['document' => 'sales', 'prefix' => 'SL', 'separator' => '/', 'include_year' => true, 'padding' => 0, 'start_number' => 1, ...$sales],
            ],
            'default_due_days' => 0,
            'signatory_label' => 'Authorised Signatory',
            'show_bank_on_invoice' => false,
        ];
    }

    public function test_invoice_numbers_follow_the_configured_rule(): void
    {
        $this->put('/settings/invoice', $this->invoiceSettings([
            'prefix' => 'inv', 'separator' => '-', 'include_year' => false, 'padding' => 4, 'start_number' => 100,
        ]))->assertSessionHasNoErrors();

        $this->assertSame('INV-0100', $this->sell()->invoice_no);
        $this->assertSame('INV-0101', $this->sell()->invoice_no);

        // Lowering "start from" never re-uses a number.
        $this->put('/settings/invoice', $this->invoiceSettings([
            'prefix' => 'INV', 'separator' => '-', 'include_year' => false, 'padding' => 4, 'start_number' => 1,
        ]));
        $this->assertSame('INV-0102', $this->sell()->invoice_no);

        $this->put('/settings/invoice', $this->invoiceSettings(['prefix' => 'IN V']))->assertSessionHasErrors('series.0.prefix');
    }

    public function test_financial_year_start_month_changes_the_year_in_numbers(): void
    {
        $this->travelTo(now()->setDate(2027, 2, 15));
        $this->assertStringStartsWith('SL/26-27/', Invoice::nextNumber($this->business->id, 'sales'));

        $this->put('/settings/financial-year', ['fy_start_month' => 1])->assertSessionHasNoErrors();
        $this->assertSame('SL/2027/1', Invoice::nextNumber($this->business->id, 'sales'));
    }

    // ── GST ──────────────────────────────────────────────────────────────

    public function test_intra_state_sale_splits_cgst_and_sgst(): void
    {
        $invoice = $this->sell(['place_of_supply' => '27']);

        $this->assertEquals(18, $invoice->tax_amount);
        $this->assertEquals(9, $invoice->cgst);
        $this->assertEquals(9, $invoice->sgst);
        $this->assertEquals(0, $invoice->igst);
    }

    public function test_inter_state_sale_uses_igst(): void
    {
        $invoice = $this->sell(['place_of_supply' => '29']);

        $this->assertEquals(18, $invoice->igst);
        $this->assertEquals(0, $invoice->cgst);
        $this->assertSame('29', $invoice->place_of_supply);
    }

    public function test_tax_inclusive_pricing(): void
    {
        $this->business->update(['price_mode' => 'inclusive']);

        $invoice = $this->sell(['items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 118, 'tax_percent' => 18]]]);

        $this->assertEquals(100, $invoice->subtotal);
        $this->assertEquals(18, $invoice->tax_amount);
        $this->assertEquals(118, $invoice->total);
        $this->assertSame('inclusive', $invoice->price_mode);
    }

    public function test_composition_and_unregistered_businesses_do_not_charge_gst_on_sales(): void
    {
        $this->business->update(['gst_scheme' => 'composition']);
        $this->assertEquals(0, $this->sell()->tax_amount);

        $this->business->update(['gst_scheme' => 'regular', 'gst_registered' => false]);
        $this->assertEquals(0, $this->sell()->tax_amount);

        // Purchases still record the supplier's GST.
        $this->post('/invoices', [
            'type' => 'purchase', 'party_id' => $this->party()->id, 'invoice_no' => 'B-1', 'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]],
        ])->assertSessionHasNoErrors();
        $this->assertEquals(18, Invoice::where('type', 'purchase')->sole()->tax_amount);
    }

    public function test_gst_needs_gstin_and_state_first(): void
    {
        $this->business->update(['gstin' => null, 'gst_registered' => false]);

        $this->put('/settings/gst', ['gst_registered' => true, 'gst_scheme' => 'regular', 'default_tax_rate' => 18, 'price_mode' => 'exclusive'])
            ->assertSessionHasErrors('gst_registered');
    }

    // ── Invoices use the business profile ────────────────────────────────

    public function test_invoice_keeps_the_profile_it_was_issued_with(): void
    {
        $bank = BankAccount::create(['business_id' => $this->business->id, 'user_id' => $this->owner->id, 'name' => 'HDFC Current', 'type' => 'bank', 'bank_name' => 'HDFC Bank', 'account_number' => '50100012345678', 'ifsc' => 'HDFC0000001']);
        $this->business->update([
            'name' => 'Acme Old', 'invoice_terms' => 'No returns.', 'invoice_footer' => 'Thank you!',
            'invoice_bank_account_id' => $bank->id, 'show_bank_on_invoice' => true,
        ]);

        $invoice = $this->sell();
        $this->business->update(['name' => 'Acme New', 'invoice_terms' => 'Changed.']);

        $this->get("/invoices/{$invoice->id}")->assertInertia(fn (Assert $p) => $p
            ->component('Invoices/Show')
            ->where('invoice.seller.name', 'Acme Old')
            ->where('invoice.seller.gstin', '27ABCDE1234F1Z5')
            ->where('invoice.seller.bank.ifsc', 'HDFC0000001')
            ->where('invoice.terms', 'No returns.')
            ->where('invoice.footer', 'Thank you!')
            ->where('invoice.total_words', 'One Hundred Eighteen Rupees Only'));
    }

    public function test_branch_gstin_and_state_are_used_on_the_invoice(): void
    {
        $this->post('/settings/branches', ['name' => 'Bengaluru', 'state_code' => '29', 'gstin' => '29ABCDE1234F1Z5'])
            ->assertSessionHasNoErrors();
        $branch = Branch::where('name', 'Bengaluru')->sole();

        // Selling from Karnataka into Karnataka is intra-state.
        $invoice = $this->sell(['branch_id' => $branch->id, 'place_of_supply' => '29']);
        $this->assertEquals(9, $invoice->cgst);
        $this->assertSame('29ABCDE1234F1Z5', $invoice->seller['gstin']);
        $this->assertSame($branch->id, $invoice->branch_id);
    }

    public function test_other_business_invoices_are_hidden(): void
    {
        $invoice = $this->sell();
        $this->actingAs(User::factory()->withRole(Role::BUSINESS_OWNER)->create());
        $this->get("/invoices/{$invoice->id}")->assertNotFound();
    }

    // ── Financial year locks ─────────────────────────────────────────────

    public function test_lock_date_and_books_start_block_entries(): void
    {
        $this->put('/settings/financial-year', [
            'fy_start_month' => 4,
            'books_start_date' => now()->subMonths(6)->toDateString(),
            'lock_date' => now()->subDays(10)->toDateString(),
        ])->assertSessionHasNoErrors();

        $item = [['item_name' => 'A', 'quantity' => 1, 'rate' => 1, 'tax_percent' => 0]];

        $this->post('/invoices', ['type' => 'sales', 'party_id' => $this->party()->id, 'invoice_date' => now()->subDays(10)->toDateString(), 'items' => $item])
            ->assertSessionHasErrors('invoice_date');
        $this->post('/invoices', ['type' => 'sales', 'party_id' => $this->party()->id, 'invoice_date' => now()->subYear()->toDateString(), 'items' => $item])
            ->assertSessionHasErrors('invoice_date');

        $cash = BankAccount::cashFor($this->business->id);
        $this->post('/payments', ['type' => 'in', 'party_id' => $this->party()->id, 'bank_account_id' => $cash->id, 'payment_date' => now()->subDays(20)->toDateString(), 'amount' => 10, 'mode' => 'cash'])
            ->assertSessionHasErrors('payment_date');

        $this->put('/settings/financial-year', ['fy_start_month' => 4, 'lock_date' => now()->addDay()->toDateString()])
            ->assertSessionHasErrors('lock_date');
    }

    // ── Payments ─────────────────────────────────────────────────────────

    public function test_payment_methods_and_numbering_follow_settings(): void
    {
        $this->put('/settings/payment', ['payment_modes' => ['upi'], 'default_payment_mode' => 'cash'])
            ->assertSessionHasErrors('default_payment_mode');
        $this->put('/settings/payment', ['payment_modes' => ['upi', 'cash'], 'default_payment_mode' => 'upi', 'upi_id' => 'acme@okhdfc'])
            ->assertSessionHasNoErrors();

        $this->assertSame(['cash', 'upi'], $this->business->fresh()->enabledPaymentModes());

        $this->get('/payments/create?type=in')->assertInertia(fn (Assert $p) => $p
            ->where('modes', ['cash', 'upi'])
            ->where('defaultMode', 'upi'));

        $cash = BankAccount::cashFor($this->business->id);
        $payload = ['type' => 'in', 'party_id' => $this->party()->id, 'bank_account_id' => $cash->id, 'payment_date' => now()->toDateString(), 'amount' => 50];

        $this->post('/payments', [...$payload, 'mode' => 'cheque'])->assertSessionHasErrors('mode');
        $this->post('/payments', [...$payload, 'mode' => 'upi', 'payment_no' => 'IGNORED'])->assertSessionHasNoErrors();

        $fy = $this->business->financialYearLabel();
        $this->assertSame("PI/{$fy}/1", Payment::sole()->payment_no);
    }

    // ── Branches & warehouses ────────────────────────────────────────────

    public function test_one_default_branch_and_it_cannot_be_deactivated(): void
    {
        $head = $this->business->branches()->sole();

        $this->post('/settings/branches', ['name' => 'Pune', 'is_default' => true])->assertSessionHasNoErrors();
        $pune = Branch::where('name', 'Pune')->sole();

        $this->assertTrue($pune->is_default);
        $this->assertFalse($head->fresh()->is_default);

        $this->patch("/settings/branches/{$pune->id}/toggle")->assertSessionHas('error');
        $this->assertTrue($pune->fresh()->is_active);

        $this->patch("/settings/branches/{$head->id}/toggle");
        $this->assertFalse($head->fresh()->is_active);

        $this->post('/settings/branches', ['name' => 'Pune'])->assertSessionHasErrors('name');
        $this->assertDatabaseHas('activity_logs', ['event' => 'branch_created']);
    }

    public function test_warehouses_can_be_added_and_linked_to_a_branch(): void
    {
        $branch = $this->business->branches()->sole();

        $this->post('/settings/warehouses', ['name' => 'Bhiwandi Godown', 'branch_id' => $branch->id, 'pincode' => '421302'])
            ->assertSessionHasNoErrors();

        $warehouse = Warehouse::where('name', 'Bhiwandi Godown')->sole();
        $this->assertSame($branch->id, $warehouse->branch_id);

        $invoice = $this->sell(['warehouse_id' => $warehouse->id]);
        $this->assertSame($warehouse->id, $invoice->warehouse_id);
    }

    // ── Screens ──────────────────────────────────────────────────────────

    public function test_settings_screens_render(): void
    {
        foreach ([
            '/settings/business' => 'Settings/Profile',
            '/settings/gst' => 'Settings/Gst',
            '/settings/financial-year' => 'Settings/FinancialYear',
            '/settings/invoice' => 'Settings/Invoice',
            '/settings/payment' => 'Settings/Payment',
            '/settings/branches' => 'Settings/Branches',
            '/settings/warehouses' => 'Settings/Warehouses',
        ] as $url => $component) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $p) => $p->component($component)->where('canEdit', true));
        }

        $this->get('/settings')->assertRedirect('/settings/business');
    }

    public function test_amount_in_words(): void
    {
        $this->assertSame('One Lakh Twenty-Five Thousand Fifty Rupees and Fifty Paise Only', InvoiceCalculator::inWords(125050.5));
        $this->assertSame('Two Crore Rupees Only', InvoiceCalculator::inWords(20000000));
        $this->assertSame('One Rupee Only', InvoiceCalculator::inWords(1));
    }
}
