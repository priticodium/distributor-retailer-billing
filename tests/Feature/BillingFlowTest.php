<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BillingFlowTest extends TestCase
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

    private function party(array $attrs = []): Party
    {
        return Party::create([
            'user_id' => $this->user->id,
            'business_id' => $this->user->business_id,
            'party_name' => 'Party '.uniqid(),
            'party_type' => 'both',
            'opening_balance' => 0,
            'opening_balance_type' => 'to_collect',
            ...$attrs,
        ]);
    }

    public function test_dashboard_starts_empty(): void
    {
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('stats.to_collect', 0)
            ->where('stats.to_pay', 0)
            ->where('stats.cash_bank_balance', 0)
            ->where('transactions', [])
            ->has('salesReport.points', 7)
            ->where('business.name', $this->user->business->name)
        );
    }

    public function test_sales_invoice_totals_are_calculated_on_the_server(): void
    {
        $customer = $this->party();

        $this->post('/invoices', [
            'type' => 'sales',
            'party_id' => $customer->id,
            'invoice_no' => 'SL/26-27/1',
            'invoice_date' => now()->toDateString(),
            'discount' => 10,
            'items' => [
                ['item_name' => 'Soap', 'quantity' => 2, 'rate' => 100, 'tax_percent' => 18],
                ['item_name' => 'Oil', 'quantity' => 1, 'rate' => 50, 'tax_percent' => 5],
            ],
        ])->assertRedirect('/sales')->assertSessionHasNoErrors();

        $invoice = Invoice::with('items')->sole();

        // 200 + 50 = 250 subtotal, 36 + 2.5 = 38.5 GST, −10 discount
        $this->assertEquals(250, $invoice->subtotal);
        $this->assertEquals(38.5, $invoice->tax_amount);
        $this->assertEquals(278.5, $invoice->total);
        $this->assertCount(2, $invoice->items);
    }

    public function test_item_and_percent_bill_discounts(): void
    {
        $customer = $this->party();

        $this->post('/invoices', [
            'type' => 'sales',
            'party_id' => $customer->id,
            'invoice_date' => now()->toDateString(),
            'discount' => 10,
            'discount_type' => 'percent',
            'items' => [
                // 2 × 100 = 200, 10% off → 180 taxable, 18% GST = 32.40
                ['item_name' => 'Soap', 'quantity' => 2, 'rate' => 100, 'discount_percent' => 10, 'tax_percent' => 18],
                ['item_name' => 'Oil', 'quantity' => 1, 'rate' => 50, 'tax_percent' => 5],
            ],
        ])->assertRedirect('/sales')->assertSessionHasNoErrors();

        $invoice = Invoice::with('items')->sole();
        $soap = $invoice->items->firstWhere('item_name', 'Soap');

        $this->assertEquals(20, $soap->discount_amount);
        $this->assertEquals(180, $soap->amount);
        $this->assertEquals(32.4, $soap->tax_amount);
        $this->assertEquals(20, $invoice->item_discount);
        // 180 + 50 = 230 taxable, 32.40 + 2.50 = 34.90 GST, 264.90 − 10% = 238.41
        $this->assertEquals(230, $invoice->subtotal);
        $this->assertEquals(34.9, $invoice->tax_amount);
        $this->assertEquals(26.49, $invoice->discount);
        $this->assertEquals('percent', $invoice->discount_type);
        $this->assertEquals(238.41, $invoice->total);
    }

    public function test_discounts_cannot_exceed_one_hundred_percent(): void
    {
        $customer = $this->party();
        $base = [
            'type' => 'sales',
            'party_id' => $customer->id,
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'Soap', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]],
        ];

        $this->post('/invoices', [...$base, 'discount' => 150, 'discount_type' => 'percent'])->assertSessionHasErrors('discount');
        $this->post('/invoices', [...$base, 'items' => [[...$base['items'][0], 'discount_percent' => 120]]])
            ->assertSessionHasErrors('items.0.discount_percent');
    }

    public function test_invoice_rejects_other_users_party_and_duplicate_number(): void
    {
        $stranger = User::factory()->withRole()->create();
        $other = Party::create([
            'user_id' => $stranger->id,
            'business_id' => $stranger->business_id,
            'party_name' => 'Not mine',
            'party_type' => 'customer',
            'opening_balance_type' => 'to_collect',
        ]);

        $payload = [
            'type' => 'sales',
            'party_id' => $other->id,
            'invoice_no' => 'X1',
            'invoice_date' => now()->toDateString(),
            'items' => [['item_name' => 'A', 'quantity' => 1, 'rate' => 1, 'tax_percent' => 0]],
        ];

        $this->post('/invoices', $payload)->assertSessionHasErrors('party_id');

        // Sales numbers come from the series, so a typed number is ignored
        // and two saves get consecutive numbers.
        $mine = $this->party();
        $this->post('/invoices', [...$payload, 'party_id' => $mine->id])->assertSessionHasNoErrors();
        $this->post('/invoices', [...$payload, 'party_id' => $mine->id])->assertSessionHasNoErrors();
        $fy = $this->user->business->financialYearLabel();
        $this->assertSame(["SL/{$fy}/1", "SL/{$fy}/2"], Invoice::orderBy('id')->pluck('invoice_no')->all());

        // Supplier bill numbers are typed in and must be unique.
        $purchase = [...$payload, 'type' => 'purchase', 'party_id' => $mine->id];
        $this->post('/invoices', $purchase)->assertSessionHasNoErrors();
        $this->post('/invoices', $purchase)->assertSessionHasErrors('invoice_no');
    }

    public function test_dashboard_reflects_invoices_payments_and_bank_balances(): void
    {
        $customer = $this->party(['opening_balance' => 1000, 'opening_balance_type' => 'to_collect']);
        $supplier = $this->party(['opening_balance' => 300, 'opening_balance_type' => 'to_pay']);

        $this->post('/cash-bank', [
            'name' => 'HDFC Current',
            'account_number' => '123456789',
            'ifsc' => 'hdfc0001234',
            'opening_balance' => 5000,
        ])->assertSessionHasNoErrors();

        $bank = BankAccount::where('type', 'bank')->sole();
        $this->assertSame('HDFC0001234', $bank->ifsc);

        // Sale of 2,000 (no tax) and a purchase of 500.
        foreach ([['sales', $customer, 2000], ['purchase', $supplier, 500]] as [$type, $party, $rate]) {
            $this->post('/invoices', [
                'type' => $type,
                'party_id' => $party->id,
                'invoice_no' => Invoice::nextNumber($this->user->id, $type),
                'invoice_date' => now()->toDateString(),
                'items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => $rate, 'tax_percent' => 0]],
            ])->assertSessionHasNoErrors();
        }

        // Customer pays 1,200 into the bank; we pay supplier 200 in cash.
        $cash = BankAccount::cashFor($this->user->id);

        $this->post('/payments', [
            'type' => 'in', 'party_id' => $customer->id, 'bank_account_id' => $bank->id,
            'payment_no' => 'PI/1', 'payment_date' => now()->toDateString(),
            'amount' => 1200, 'mode' => 'upi',
        ])->assertSessionHasNoErrors();

        $this->post('/payments', [
            'type' => 'out', 'party_id' => $supplier->id, 'bank_account_id' => $cash->id,
            'payment_no' => 'PO/1', 'payment_date' => now()->toDateString(),
            'amount' => 200, 'mode' => 'cash',
        ])->assertSessionHasNoErrors();

        // Customer: 1000 + 2000 − 1200 = 1800 to collect
        // Supplier: −300 − 500 + 200 = −600 → 600 to pay
        // Cash & bank: 5000 + 1200 (bank) − 200 (cash) = 6000
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('stats.to_collect', 1800)
            ->where('stats.to_pay', 600)
            ->where('stats.cash_bank_balance', 6000)
            ->has('transactions', 4)
            ->where('salesReport.points.6.amount', 2000)
        );

        $this->get('/cash-bank')->assertInertia(fn (Assert $page) => $page
            ->component('CashBank/Index')
            ->where('total', 6000)
            ->has('accounts', 2)
            ->has('recent', 2)
        );

        $this->get('/parties')->assertInertia(fn (Assert $page) => $page
            ->component('Parties/Index')
            ->has('parties.data', 2)
        );
    }

    public function test_document_numbers_increment_per_financial_year(): void
    {
        $bid = $this->user->business_id;
        $fy = $this->user->business->financialYearLabel();
        $this->assertSame("SL/{$fy}/1", Invoice::nextNumber($bid, 'sales'));

        $party = $this->party();
        foreach ([1, 2, 9, 10] as $n) {
            Invoice::create([
                'user_id' => $this->user->id, 'business_id' => $this->user->business_id, 'party_id' => $party->id, 'type' => 'sales',
                'invoice_no' => "SL/{$fy}/{$n}", 'invoice_date' => now(),
            ]);
        }

        $this->assertSame("SL/{$fy}/11", Invoice::nextNumber($bid, 'sales'));
        $this->assertSame("PU/{$fy}/1", Invoice::nextNumber($bid, 'purchase'));
    }

    public function test_pages_render(): void
    {
        foreach ([
            '/sales' => 'Invoices/Index',
            '/purchases' => 'Invoices/Index',
            '/invoices/create?type=sales' => 'Invoices/Create',
            '/payments-in' => 'Payments/Index',
            '/payments-out' => 'Payments/Index',
            '/payments/create?type=out' => 'Payments/Create',
            '/cash-bank' => 'CashBank/Index',
            '/parties/create' => 'Parties/Create',
            '/parties/import' => 'Parties/Import',
        ] as $url => $component) {
            $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->component($component));
        }
    }

    public function test_bulk_upload_imports_valid_csv(): void
    {
        $csv = "\xEF\xBB\xBFparty_name,mobile,party_type,gstin,opening_balance,opening_balance_type\n"
            ."Sharma Traders,9876543210,customer,27abcde1234f1z5,2500,to_collect\n"
            ."\n"
            ."Mehta Supplies,,SUPPLIER,,1200,to_pay\n"
            ."Just A Name,,,,,\n";

        $this->post('/parties/import', [
            'file' => UploadedFile::fake()->createWithContent('parties.csv', $csv),
        ])->assertRedirect('/parties')->assertSessionHas('success', '3 parties imported.');

        $this->assertSame(3, Party::count());
        $this->assertSame('27ABCDE1234F1Z5', Party::where('party_name', 'Sharma Traders')->value('gstin'));
        $this->assertSame('supplier', Party::where('party_name', 'Mehta Supplies')->value('party_type'));
        $this->assertSame('customer', Party::where('party_name', 'Just A Name')->value('party_type'));
    }

    public function test_bulk_upload_is_all_or_nothing_and_reports_rows(): void
    {
        $this->party(['party_name' => 'Existing Co']);

        $csv = "party_name,email,gstin\n"
            ."Good One,good@example.com,\n"
            .",x@example.com,\n"
            ."Bad Email,not-an-email,\n"
            ."existing co,,\n"
            ."Good One,,\n"
            ."Bad Gst,,123\n";

        $this->post('/parties/import', [
            'file' => UploadedFile::fake()->createWithContent('parties.csv', $csv),
        ])->assertSessionHasErrors('file');

        $this->assertSame(1, Party::count()); // only the pre-existing one

        $rows = collect(session('importProblems'))->pluck('row')->all();
        $this->assertSame([3, 4, 5, 6, 7], $rows);
    }

    public function test_bulk_upload_rejects_unknown_columns(): void
    {
        $this->post('/parties/import', [
            'file' => UploadedFile::fake()->createWithContent('p.csv', "name,phone\nA,1\n"),
        ])->assertSessionHasErrors('file');

        $this->assertSame(0, Party::count());
    }

    public function test_template_downloads(): void
    {
        $response = $this->get('/parties/import/template')->assertOk();

        $this->assertStringContainsString('party_name,mobile,email', $response->streamedContent());
    }
}
