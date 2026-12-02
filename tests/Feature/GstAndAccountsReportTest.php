<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Company;
use App\Models\Party;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GstAndAccountsReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->user = User::factory()->withRole()->create();
        $this->actingAs($this->user);

        // Business in Maharashtra, so a Delhi place of supply is inter-state.
        $this->user->business->update(['state_code' => '27']);
        Branch::where('business_id', $this->user->business_id)->update(['state_code' => '27']);
    }

    private function party(string $name, string $type = 'customer', ?string $gstin = null, float $opening = 0): Party
    {
        return Party::create([
            'user_id' => $this->user->id,
            'business_id' => $this->user->business_id,
            'party_name' => $name,
            'party_type' => $type,
            'gstin' => $gstin,
            'opening_balance' => $opening,
            'opening_balance_type' => 'to_collect',
        ]);
    }

    private function invoice(string $type, Party $party, array $items, array $extra = []): void
    {
        $this->post('/invoices', [
            'type' => $type,
            'party_id' => $party->id,
            'invoice_date' => now()->toDateString(),
            'invoice_no' => $type === 'purchase' ? 'BILL-'.random_int(1000, 99999) : null,
            'items' => $items,
            ...$extra,
        ])->assertSessionHasNoErrors();
    }

    private function product(): Product
    {
        $company = Company::create(['business_id' => $this->user->business_id, 'name' => 'Hindustan Unilever', 'code' => 'HUL']);

        return Product::create([
            'business_id' => $this->user->business_id, 'company_id' => $company->id, 'name' => 'Lux Soap', 'code' => 'LUX',
            'hsn_code' => '3401', 'unit' => 'PCS', 'price' => 40, 'purchase_price' => 30, 'tax_percent' => 0, 'stock' => 100,
        ]);
    }

    public function test_every_new_report_renders(): void
    {
        foreach ([
            '/reports/gstr-1' => 'Reports/Gstr1',
            '/reports/gstr-2' => 'Reports/Gstr2',
            '/reports/gstr-3b' => 'Reports/Gstr3b',
            '/reports/gst-items/sales' => 'Reports/GstItems',
            '/reports/gst-items/purchase' => 'Reports/GstItems',
            '/reports/hsn?type=purchase' => 'Reports/Hsn',
            '/reports/profit-loss' => 'Reports/ProfitLoss',
            '/reports/balance-sheet' => 'Reports/BalanceSheet',
            '/reports/bill-profit' => 'Reports/BillProfit',
            '/reports/summary/sales' => 'Reports/Summary',
            '/reports/summary/purchase?group=month' => 'Reports/Summary',
            '/reports/daybook' => 'Reports/Daybook',
            '/reports/cash-bank' => 'Reports/CashBank',
        ] as $url => $component) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $p) => $p->component($component));
            $this->get($url.(str_contains($url, '?') ? '&' : '?').'export=csv')->assertOk()->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        }
    }

    public function test_gstr1_splits_b2b_b2cl_and_b2cs(): void
    {
        $registered = $this->party('Sharma Stores', 'customer', '27AAPFU0939F1ZV');
        $walkIn = $this->party('Walk-in Customer');

        $this->invoice('sales', $registered, [['item_name' => 'Soap', 'hsn_code' => '3401', 'quantity' => 10, 'rate' => 100, 'tax_percent' => 18]]);
        // Inter-state, unregistered, above ₹1 lakh → B2C Large.
        $this->invoice('sales', $walkIn, [['item_name' => 'TV', 'hsn_code' => '8528', 'quantity' => 1, 'rate' => 150000, 'tax_percent' => 18]], ['place_of_supply' => '07']);
        // Intra-state, unregistered → B2C Small.
        $this->invoice('sales', $walkIn, [['item_name' => 'Atta', 'hsn_code' => '1101', 'quantity' => 2, 'rate' => 100, 'tax_percent' => 5]]);

        $this->get('/reports/gstr-1')->assertInertia(fn (Assert $p) => $p
            ->has('b2b', 1)
            ->where('b2b.0.gstin', '27AAPFU0939F1ZV')
            ->where('b2b.0.cgst', 90)
            ->has('b2cl', 1)
            ->where('b2cl.0.igst', 27000)
            ->where('b2cl.0.pos', '07')
            ->has('b2cs', 1)
            ->where('b2cs.0.rate', 5)
            ->where('b2cs.0.taxable', 200)
            ->has('hsn', 3)
            ->where('summary.total.count', 3));

        $csv = $this->get('/reports/gstr-1?export=csv&section=b2cl')->streamedContent();
        $this->assertStringContainsString('07-Delhi', $csv);
    }

    public function test_gstr3b_nets_output_against_input_credit(): void
    {
        $customer = $this->party('Sharma Stores');
        $supplier = $this->party('Agarwal Traders', 'supplier', '27AAACA1234A1Z5');

        $this->invoice('sales', $customer, [
            ['item_name' => 'Soap', 'quantity' => 10, 'rate' => 100, 'tax_percent' => 18],
            ['item_name' => 'Rice', 'quantity' => 1, 'rate' => 500, 'tax_percent' => 0],
        ]);
        $this->invoice('purchase', $supplier, [['item_name' => 'Soap', 'quantity' => 10, 'rate' => 50, 'tax_percent' => 18]]);

        $this->get('/reports/gstr-3b')->assertInertia(fn (Assert $p) => $p
            ->where('outward.taxable', 1000)
            ->where('outward.tax', 180)
            ->where('nil', 500)
            ->where('itc.tax', 90)
            ->where('net.cgst', 45)
            ->where('net.tax', 90));

        $this->get('/reports/gstr-2')->assertInertia(fn (Assert $p) => $p->has('rows', 1)->where('summary.registered.tax', 90));
    }

    public function test_profit_and_loss_uses_stock_movement(): void
    {
        $product = $this->product();
        $customer = $this->party('Sharma Stores');
        $supplier = $this->party('Agarwal Traders', 'supplier');

        // Buy 50 at 30 (stock 150), sell 20 at 40 (stock 130).
        $this->invoice('purchase', $supplier, [['product_id' => $product->id, 'item_name' => 'Lux Soap', 'quantity' => 50, 'rate' => 30, 'tax_percent' => 0]]);
        $this->invoice('sales', $customer, [['product_id' => $product->id, 'item_name' => 'Lux Soap', 'quantity' => 20, 'rate' => 40, 'tax_percent' => 0]]);

        // Opening stock 100 × 30 = 3000, closing 130 × 30 = 3900.
        // Gross profit = 800 + 3900 − 3000 − 1500 = 200 = 20 × (40 − 30).
        $this->get('/reports/profit-loss')->assertInertia(fn (Assert $p) => $p
            ->where('data.sales', 800)
            ->where('data.purchases', 1500)
            ->where('data.opening_stock', 3000)
            ->where('data.closing_stock', 3900)
            ->where('data.gross_profit', 200)
            ->where('data.net_profit', 200));

        $this->get('/reports/bill-profit')->assertInertia(fn (Assert $p) => $p
            ->has('rows', 1)
            ->where('rows.0.cost', 600)
            ->where('rows.0.profit', 200)
            ->where('rows.0.margin', 25)
            ->where('missing', 0));
    }

    public function test_balance_sheet_balances(): void
    {
        $customer = $this->party('Sharma Stores', 'customer', null, 500);
        $this->invoice('sales', $customer, [['item_name' => 'Soap', 'quantity' => 10, 'rate' => 100, 'tax_percent' => 0]]);
        $this->post('/payments', [
            'type' => 'in', 'party_id' => $customer->id, 'bank_account_id' => BankAccount::cashFor($this->user->business_id)->id,
            'payment_date' => now()->toDateString(), 'amount' => 400, 'mode' => 'cash',
        ])->assertSessionHasNoErrors();

        // Cash 400 + debtors (500 + 1000 − 400 = 1100) = 1500; no liabilities, so capital 1500.
        $this->get('/reports/balance-sheet')->assertInertia(fn (Assert $p) => $p
            ->where('total', 1500)
            ->where('liabilities.0.amount', 1500)
            ->where('assets.0.amount', 400)
            ->where('assets.1.amount', 1100));
    }

    public function test_summary_daybook_and_cash_bank(): void
    {
        $customer = $this->party('Sharma Stores', 'customer', null, 5000);
        $cash = BankAccount::cashFor($this->user->business_id);
        $this->invoice('sales', $customer, [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 0]]);
        $this->invoice('sales', $customer, [['item_name' => 'Oil', 'quantity' => 1, 'rate' => 300, 'tax_percent' => 0]]);
        foreach ([1000, 250] as $amount) {
            $this->post('/payments', [
                'type' => 'in', 'party_id' => $customer->id, 'bank_account_id' => $cash->id,
                'payment_date' => now()->toDateString(), 'amount' => $amount, 'mode' => 'cash',
            ])->assertSessionHasNoErrors();
        }

        $this->get('/reports/summary/sales')->assertInertia(fn (Assert $p) => $p
            ->has('rows', 1)->where('rows.0.count', 2)->where('totals.total', 400));

        $this->get('/reports/daybook')->assertInertia(fn (Assert $p) => $p
            ->has('rows', 4)->where('totals.sales', 400)->where('totals.in', 1250));

        $this->get("/reports/cash-bank?account={$cash->id}")->assertInertia(fn (Assert $p) => $p
            ->has('rows', 2)
            ->where('rows.0.balance', 1000)
            ->where('rows.1.balance', 1250)
            ->where('totals.closing', 1250));
    }
}
