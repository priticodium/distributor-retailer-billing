<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Company;
use App\Models\Party;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->user = User::factory()->withRole()->create();
        $this->actingAs($this->user);
    }

    private function party(string $name, string $type = 'customer', float $opening = 0, string $openingType = 'to_collect'): Party
    {
        return Party::create([
            'user_id' => $this->user->id,
            'business_id' => $this->user->business_id,
            'party_name' => $name,
            'party_type' => $type,
            'opening_balance' => $opening,
            'opening_balance_type' => $openingType,
        ]);
    }

    private function invoice(string $type, Party $party, string $date, array $items, ?string $due = null): void
    {
        $this->post('/invoices', array_filter([
            'type' => $type,
            'party_id' => $party->id,
            'invoice_date' => $date,
            'due_date' => $due,
            'invoice_no' => $type === 'purchase' ? 'BILL-'.random_int(1000, 99999) : null,
            'items' => $items,
        ]))->assertSessionHasNoErrors();
    }

    private function pay(string $type, Party $party, float $amount, string $date, string $mode = 'cash'): void
    {
        $this->post('/payments', [
            'type' => $type, 'party_id' => $party->id, 'bank_account_id' => BankAccount::cashFor($this->user->id)->id,
            'payment_date' => $date, 'amount' => $amount, 'mode' => $mode,
        ])->assertSessionHasNoErrors();
    }

    public function test_hub_and_every_report_render(): void
    {
        $this->get('/reports')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Reports/Index'));

        foreach ([
            '/reports/register/sales' => 'Reports/Register',
            '/reports/register/purchase' => 'Reports/Register',
            '/reports/gst' => 'Reports/Gst',
            '/reports/outstanding' => 'Reports/Outstanding',
            '/reports/outstanding?type=payable' => 'Reports/Outstanding',
            '/reports/ledger' => 'Reports/Ledger',
            '/reports/stock' => 'Reports/Stock',
            '/reports/payments' => 'Reports/Payments',
        ] as $url => $component) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $p) => $p->component($component)->has('meta'));
        }
    }

    public function test_sales_register_lists_invoices_in_range_with_totals_and_status(): void
    {
        $customer = $this->party('Sharma Stores');
        $today = now()->toDateString();

        $this->invoice('sales', $customer, $today, [['item_name' => 'Soap', 'quantity' => 2, 'rate' => 100, 'tax_percent' => 18]]);
        $this->invoice('sales', $customer, $today, [['item_name' => 'Oil', 'quantity' => 1, 'rate' => 50, 'tax_percent' => 5]]);
        // Older invoice for another customer: outside the range, and does not soak up the payment.
        $this->invoice('sales', $this->party('Old Customer'), now()->subYears(2)->toDateString(), [['item_name' => 'Old', 'quantity' => 1, 'rate' => 999, 'tax_percent' => 0]]);
        $this->pay('in', $customer, 236, $today);

        $this->get("/reports/register/sales?from={$today}&to={$today}")
            ->assertInertia(fn (Assert $p) => $p
                ->has('rows', 2)
                ->where('totals.taxable', 250)
                ->where('totals.total', 288.5)
                ->where('totals.paid', 236)
                ->where('totals.due', 52.5)
                ->where('rows.0.status', 'paid'));

        $this->get("/reports/register/sales?from={$today}&to={$today}&status=unpaid")
            ->assertInertia(fn (Assert $p) => $p->has('rows', 1)->where('rows.0.total', 52.5));
    }

    public function test_gst_summary_groups_by_rate_and_nets_input_tax(): void
    {
        $customer = $this->party('Sharma Stores');
        $supplier = $this->party('Agarwal Traders', 'supplier');
        $today = now()->toDateString();

        $this->invoice('sales', $customer, $today, [
            ['item_name' => 'Soap', 'hsn_code' => '3401', 'quantity' => 2, 'rate' => 100, 'tax_percent' => 18],
            ['item_name' => 'Atta', 'hsn_code' => '1101', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 5],
        ]);
        $this->invoice('purchase', $supplier, $today, [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]]);

        $this->get('/reports/gst')->assertInertia(fn (Assert $p) => $p
            ->has('outward', 2)
            ->where('outward.0.rate', 5)
            ->where('outward.1.taxable', 200)
            ->where('outward.1.tax', 36)
            ->where('outTotals.tax', 41)
            ->where('inTotals.tax', 18)
            ->where('outTotals.cgst', 20.5)
            ->has('hsn', 2));

        $csv = $this->get('/reports/gst?export=csv')->assertOk()->streamedContent();
        $this->assertStringContainsString('NET GST PAYABLE', $csv);
    }

    public function test_outstanding_ageing_buckets_and_opening_balance(): void
    {
        $customer = $this->party('Sharma Stores', 'customer', 500);

        // 45 days overdue and one not yet due.
        $this->invoice('sales', $customer, now()->subDays(60)->toDateString(), [['item_name' => 'A', 'quantity' => 1, 'rate' => 1000, 'tax_percent' => 0]], now()->subDays(45)->toDateString());
        $this->invoice('sales', $customer, now()->toDateString(), [['item_name' => 'B', 'quantity' => 1, 'rate' => 300, 'tax_percent' => 0]], now()->addDays(15)->toDateString());
        // Payment clears the opening balance first, then 100 of the oldest invoice.
        $this->pay('in', $customer, 600, now()->toDateString());

        $this->get('/reports/outstanding')->assertInertia(fn (Assert $p) => $p
            ->has('rows', 1)
            ->where('rows.0.opening', 0)
            ->where('rows.0.d31_60', 900)
            ->where('rows.0.current', 300)
            ->where('rows.0.total', 1200)
            ->where('totals.total', 1200));

        $this->get('/reports/outstanding?type=payable')->assertInertia(fn (Assert $p) => $p->has('rows', 0));
    }

    public function test_party_ledger_running_balance_with_opening(): void
    {
        $customer = $this->party('Sharma Stores', 'customer', 100);
        $from = now()->subDays(10)->toDateString();

        $this->invoice('sales', $customer, now()->subDays(20)->toDateString(), [['item_name' => 'Old', 'quantity' => 1, 'rate' => 400, 'tax_percent' => 0]]);
        $this->invoice('sales', $customer, now()->toDateString(), [['item_name' => 'New', 'quantity' => 1, 'rate' => 1000, 'tax_percent' => 0]]);
        $this->pay('in', $customer, 300, now()->toDateString());

        $this->get("/reports/ledger?party={$customer->id}&from={$from}")->assertInertia(fn (Assert $p) => $p
            ->where('opening', 500)
            ->has('entries', 2)
            ->where('entries.0.balance', 1500)
            ->where('entries.1.balance', 1200)
            ->where('totals.closing', 1200));
    }

    public function test_ledger_ignores_other_business_party(): void
    {
        $stranger = User::factory()->withRole()->create();
        $other = Party::create([
            'user_id' => $stranger->id, 'business_id' => $stranger->business_id, 'party_name' => 'Not mine',
            'party_type' => 'customer', 'opening_balance' => 0, 'opening_balance_type' => 'to_collect',
        ]);

        $this->get("/reports/ledger?party={$other->id}")->assertInertia(fn (Assert $p) => $p->where('party', null)->has('entries', 0));
    }

    public function test_stock_summary_by_company_with_movement(): void
    {
        $company = Company::create(['business_id' => $this->user->business_id, 'name' => 'Hindustan Unilever', 'code' => 'HUL']);
        $product = Product::create([
            'business_id' => $this->user->business_id, 'company_id' => $company->id, 'name' => 'Lux Soap', 'code' => 'LUX',
            'unit' => 'PCS', 'price' => 40, 'purchase_price' => 30, 'tax_percent' => 18, 'stock' => 100,
        ]);
        $customer = $this->party('Sharma Stores');

        $this->invoice('sales', $customer, now()->toDateString(), [
            ['product_id' => $product->id, 'item_name' => 'Lux Soap', 'quantity' => 10, 'rate' => 40, 'tax_percent' => 18],
        ]);

        $this->get('/reports/stock')->assertInertia(fn (Assert $p) => $p
            ->has('groups', 1)
            ->where('groups.0.company', 'Hindustan Unilever')
            ->where('groups.0.products.0.sold', 10)
            ->where('groups.0.products.0.stock', 90)
            ->where('groups.0.products.0.value', 2700)
            ->where('totals.value', 2700));
    }

    public function test_payment_register_totals_by_mode(): void
    {
        $customer = $this->party('Sharma Stores', 'customer', 5000);
        $supplier = $this->party('Agarwal Traders', 'supplier', 5000, 'to_pay');
        $today = now()->toDateString();

        $this->pay('in', $customer, 1000, $today, 'upi');
        $this->pay('in', $customer, 500, $today, 'cash');
        $this->pay('out', $supplier, 200, $today, 'cash');

        $this->get('/reports/payments')->assertInertia(fn (Assert $p) => $p
            ->has('rows', 3)
            ->where('totals.in', 1500)
            ->where('totals.out', 200)
            ->where('totals.net', 1300)
            ->has('byMode', 2));

        $this->get('/reports/payments?type=in&mode=upi')->assertInertia(fn (Assert $p) => $p->has('rows', 1));
    }

    public function test_csv_export_and_permissions(): void
    {
        $customer = $this->party('Sharma Stores');
        $this->invoice('sales', $customer, now()->toDateString(), [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]]);

        $response = $this->get('/reports/register/sales?export=csv')->assertOk();
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));
        $csv = $response->streamedContent();
        $this->assertStringContainsString('"Invoice No",Date,Party', $csv);
        $this->assertStringContainsString('Sharma Stores', $csv);
        $this->assertStringContainsString('118.00', $csv);

        // Viewer can view reports but not export them.
        $viewer = User::factory()->withRole('viewer', $this->user->business)->create();
        $this->actingAs($viewer)->get('/reports/register/sales')->assertOk();
        $this->actingAs($viewer)->get('/reports/register/sales?export=csv')->assertForbidden();

        // Cashier has no reports access at all.
        $cashier = User::factory()->withRole('cashier', $this->user->business)->create();
        $this->actingAs($cashier)->get('/reports')->assertForbidden();
    }
}
