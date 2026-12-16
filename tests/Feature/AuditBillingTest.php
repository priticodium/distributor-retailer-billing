<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Party;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Audit of money / stock / GST logic. Every test here demonstrates a bug:
 * it fails against the current code and passes once the bug is fixed.
 */
class AuditBillingTest extends TestCase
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

    private function product(array $attrs = []): Product
    {
        return Product::create([
            'business_id' => $this->user->business_id,
            'name' => 'Item '.uniqid(),
            'code' => 'P'.random_int(1000, 999999),
            'unit' => 'KG',
            'price' => 100,
            'purchase_price' => 50,
            'tax_percent' => 18,
            'stock' => 10,
            'is_active' => true,
            ...$attrs,
        ]);
    }

    private function invoice(array $attrs): TestResponse
    {
        return $this->post('/invoices', [
            'type' => 'sales',
            'invoice_date' => now()->toDateString(),
            ...$attrs,
        ]);
    }

    // Expected: a sale may take exactly the stock on hand, even when the
    // quantity is split over two lines (0.1 kg + 0.2 kg of a 0.3 kg stock).
    // Bug: InvoiceController::moveStock sums quantities as floats
    // (0.1 + 0.2 = 0.30000000000000004) and compares with ">", so it rejects
    // the sale with "Only 0.3 KG in stock".
    public function test_selling_exactly_the_fractional_stock_split_across_lines_is_allowed(): void
    {
        $customer = $this->party();
        $product = $this->product(['stock' => 0.3]);

        $line = ['product_id' => $product->id, 'item_name' => $product->name, 'rate' => 100, 'tax_percent' => 0];

        $this->invoice([
            'party_id' => $customer->id,
            'items' => [[...$line, 'quantity' => 0.1], [...$line, 'quantity' => 0.2]],
        ])->assertSessionHasNoErrors();

        $this->assertEquals(0, (float) $product->fresh()->stock);
    }

    // Expected: a supplier's bill number is only unique for that supplier.
    // Two different suppliers can both send us bill "1".
    // Bug: the purchase invoice_no rule (and the DB unique index
    // business_id+type+invoice_no) is business-wide, so the second supplier's
    // genuine bill cannot be entered.
    public function test_two_suppliers_can_use_the_same_bill_number(): void
    {
        $supplierA = $this->party(['party_type' => 'supplier']);
        $supplierB = $this->party(['party_type' => 'supplier']);

        foreach ([$supplierA, $supplierB] as $supplier) {
            $this->invoice([
                'type' => 'purchase',
                'party_id' => $supplier->id,
                'invoice_no' => 'INV-1',
                'items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 0]],
            ])->assertSessionHasNoErrors();
        }

        $this->assertSame(2, Invoice::where('type', 'purchase')->count());
    }

    // Expected: the bill discount comes off the GST-inclusive total but GST is
    // still charged in full on the pre-discount value (InvoiceCalculator), so
    // the whole discount is a cost to the seller. Sale 100 + 18 GST − 18
    // discount = 100 collected; 18 goes to the government, leaving 82.
    // P&L does this (net = gross − full discount). Bug: bill-wise profit only
    // deducts the "pre-tax share" (18 × 100/118 = 15.25), reporting sale 84.75
    // and overstating profit by 2.75 — and disagreeing with P&L.
    public function test_bill_wise_profit_deducts_the_whole_bill_discount_like_profit_and_loss(): void
    {
        $customer = $this->party();
        $product = $this->product(['purchase_price' => 50, 'stock' => 10]);

        $this->invoice([
            'party_id' => $customer->id,
            'discount' => 18,
            'items' => [['product_id' => $product->id, 'item_name' => $product->name, 'quantity' => 1, 'rate' => 100, 'tax_percent' => 18]],
        ])->assertSessionHasNoErrors();

        $invoice = Invoice::sole();
        $this->assertEquals(100, $invoice->total);

        $billProfit = $this->get('/reports/bill-profit')->assertOk()->viewData('page')['props'];
        $pl = $this->get('/reports/profit-loss')->assertOk()->viewData('page')['props']['data'];

        // Revenue the seller keeps = taxable − discount = 82; cost 50 → profit 32.
        $this->assertEquals(82, $billProfit['rows'][0]['sale']);
        $this->assertEquals(32, $billProfit['rows'][0]['profit']);
        // Same discount treatment as P&L.
        $this->assertEquals($pl['sales'] - $pl['discount_allowed'], $billProfit['totals']['sale']);
    }

    // Expected: the CGST / SGST in the GST returns equals the CGST / SGST
    // printed on the invoices (and in the sales register).
    // Bug: InvoiceCalculator splits the invoice's total tax once
    // (0.10 → 0.05 + 0.05), while GstReportController::lines and
    // ReportController::gst split every line (0.05 → 0.03 + 0.02) and sum, so
    // GSTR-1 shows CGST 0.06 / SGST 0.04 against invoices showing 0.05 / 0.05.
    // Each invoice with an odd paise tax line drifts by a paisa.
    public function test_gstr1_cgst_and_sgst_match_the_invoices(): void
    {
        $customer = $this->party();

        $this->invoice([
            'party_id' => $customer->id,
            'items' => [
                ['item_name' => 'A', 'quantity' => 1, 'rate' => 1, 'tax_percent' => 5],
                ['item_name' => 'B', 'quantity' => 1, 'rate' => 1, 'tax_percent' => 5],
            ],
        ])->assertSessionHasNoErrors();

        $invoice = Invoice::sole();
        $this->assertEquals(0.05, $invoice->cgst);
        $this->assertEquals(0.05, $invoice->sgst);

        $gstr1 = $this->get('/reports/gstr-1')->assertOk()->viewData('page')['props']['summary']['total'];
        $register = $this->get('/reports/register/sales')->assertOk()->viewData('page')['props']['totals'];

        $this->assertEquals($register['cgst'], $gstr1['cgst']);
        $this->assertEquals($register['sgst'], $gstr1['sgst']);

        // The GST summary report uses the same split.
        $summary = $this->get('/reports/gst')->assertOk()->viewData('page')['props']['outTotals'];
        $this->assertEquals($register['cgst'], $summary['cgst']);
        $this->assertEquals($register['sgst'], $summary['sgst']);
    }

    // Expected: an advance a customer paid before we started using the app
    // (opening balance "to_pay") settles their first invoice, just as a
    // Payment In would. Their ledger balance is 0, the dashboard shows nothing
    // to collect. Bug: InvoiceStatus ignores opening balances in the opposite
    // direction, so the invoice stays "unpaid" with 500 due and the
    // outstanding report / "awaiting payment" card show 500 receivable.
    public function test_customer_advance_in_opening_balance_settles_their_invoice(): void
    {
        $customer = $this->party(['opening_balance' => 500, 'opening_balance_type' => 'to_pay']);

        $this->invoice([
            'party_id' => $customer->id,
            'items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => 500, 'tax_percent' => 0]],
        ])->assertSessionHasNoErrors();

        $dashboard = $this->get('/dashboard')->viewData('page')['props'];
        $this->assertEquals(0, $dashboard['stats']['to_collect']);

        $row = $this->get('/reports/register/sales')->viewData('page')['props']['rows'][0];
        $this->assertSame('paid', $row['status']);
        $this->assertEquals(0, $row['due']);

        $outstanding = $this->get('/reports/outstanding')->viewData('page')['props']['totals'];
        $this->assertEquals(0, $outstanding['total']);
        $this->assertEquals(0, $dashboard['cards']['awaiting_payment']['amount']);
    }

    // Expected: what the invoice line shows is self-consistent:
    // quantity × rate − discount = amount. Bug: rate is validated only as
    // "numeric" but stored in a decimal(15,2) column (cast decimal:2), while
    // the amount is computed from the unrounded rate. 1000 × 0.004 gives
    // amount 4.00 but the printed rate is 0.00, so the bill reads
    // "1000 × 0.00 = 4.00". Rates with more than 2 decimals should be rejected
    // or rounded before the amount is computed.
    public function test_line_amount_matches_stored_rate_times_quantity(): void
    {
        $customer = $this->party();

        $this->invoice([
            'party_id' => $customer->id,
            'items' => [['item_name' => 'Screws', 'quantity' => 1000, 'rate' => 0.004, 'tax_percent' => 0]],
        ]);

        // Rejecting the 3-decimal rate (no invoice saved) also counts as fixed.
        $item = InvoiceItem::first();
        if ($item) {
            $this->assertEquals(round((float) $item->quantity * (float) $item->rate, 2), (float) $item->amount);
        } else {
            $this->addToAssertionCount(1);
        }
    }

    // Expected: one supplier can't enter the same bill number twice, and sales
    // numbers stay unique across the business in the database itself (the
    // B2 index change scopes only purchase numbers to the supplier).
    public function test_bill_numbers_stay_unique_per_supplier_and_sales_numbers_per_business(): void
    {
        $supplier = $this->party(['party_type' => 'supplier']);
        $bill = [
            'type' => 'purchase',
            'party_id' => $supplier->id,
            'invoice_no' => 'INV-1',
            'items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 0]],
        ];

        $this->invoice($bill)->assertSessionHasNoErrors();
        $this->invoice($bill)->assertSessionHasErrors('invoice_no');

        $customerA = $this->party(['party_type' => 'customer']);
        $customerB = $this->party(['party_type' => 'customer']);
        $sale = ['items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => 100, 'tax_percent' => 0]]];
        $this->invoice(['party_id' => $customerA->id, ...$sale])->assertSessionHasNoErrors();
        $first = Invoice::where('type', 'sales')->sole();

        $this->expectException(QueryException::class);
        Invoice::create([
            ...$first->only(['business_id', 'branch_id', 'user_id', 'type', 'invoice_no', 'invoice_date', 'price_mode']),
            'party_id' => $customerB->id,
        ]);
    }

    // Expected: saving the product form keeps stock movements made while it
    // was open. Bug: update() wrote back the stock figure loaded with the
    // form, so a sale saved in between was silently undone.
    public function test_product_edit_does_not_overwrite_stock_sold_while_the_form_was_open(): void
    {
        $company = Company::create(['business_id' => $this->user->business_id, 'name' => 'Acme', 'code' => 'ACME']);
        $product = $this->product(['company_id' => $company->id, 'stock' => 10, 'hsn_code' => '3401']);
        $customer = $this->party();
        $form = fn (array $attrs = []) => [
            'company_id' => $company->id,
            'name' => $product->name,
            'code' => $product->code,
            'hsn_code' => '3401',
            'unit' => 'KG',
            'price' => 100,
            'purchase_price' => 50,
            'tax_percent' => 18,
            'stock' => 10,
            ...$attrs,
        ];
        $sell = fn (float $qty) => $this->invoice([
            'party_id' => $customer->id,
            'items' => [['product_id' => $product->id, 'item_name' => $product->name, 'quantity' => $qty, 'rate' => 100, 'tax_percent' => 0]],
        ])->assertSessionHasNoErrors();

        // Form opened at 10, 3 sold meanwhile, saved with only the price changed.
        $this->get("/products/{$product->id}/edit")->assertOk();
        $sell(3);
        $this->put("/products/{$product->id}", $form(['price' => 120, 'stock_loaded' => 10]))->assertSessionHasNoErrors();
        $this->assertEquals(7, (float) $product->fresh()->stock);
        $this->assertEquals(120, (float) $product->fresh()->price);

        // Form opened at 7, 2 sold meanwhile, user adds 5 → 7 − 2 + 5 = 10.
        $this->get("/products/{$product->id}/edit")->assertOk();
        $sell(2);
        $this->put("/products/{$product->id}", $form(['stock' => 12, 'stock_loaded' => 7]))->assertSessionHasNoErrors();
        $this->assertEquals(10, (float) $product->fresh()->stock);

        // No concurrent movement: the figure entered is saved as-is.
        $this->get("/products/{$product->id}/edit")->assertOk();
        $this->put("/products/{$product->id}", $form(['stock' => 4.5, 'stock_loaded' => 10]))->assertSessionHasNoErrors();
        $this->assertEquals(4.5, (float) $product->fresh()->stock);

        // Without stock_loaded (an older form or API client) the figure is saved as sent.
        $this->put("/products/{$product->id}", $form(['stock' => 6]))->assertSessionHasNoErrors();
        $this->assertEquals(6, (float) $product->fresh()->stock);
    }

    // Expected: "_" in a numbering prefix is a literal character. Bug:
    // DocumentNumber escaped it as "\_" without an ESCAPE clause, which sqlite
    // doesn't understand, so the last number was never found and "A_B/0001"
    // was issued again.
    public function test_document_number_prefix_with_underscore_keeps_counting(): void
    {
        $customer = $this->party();
        $series = $this->user->business->seriesFor('sales');
        $sale = ['party_id' => $customer->id, 'items' => [['item_name' => 'Goods', 'quantity' => 1, 'rate' => 10, 'tax_percent' => 0]]];

        // A look-alike series ("_" would match the "X" as a wildcard).
        $series->update(['prefix' => 'AXB', 'separator' => '/', 'include_year' => false, 'padding' => 4, 'start_number' => 9]);
        $this->invoice($sale)->assertSessionHasNoErrors();

        $series->update(['prefix' => 'A_B', 'start_number' => 1]);
        $this->invoice($sale)->assertSessionHasNoErrors();
        $this->invoice($sale)->assertSessionHasNoErrors();

        $this->assertSame(['AXB/0009', 'A_B/0001', 'A_B/0002'], Invoice::orderBy('id')->pluck('invoice_no')->all());
    }
}
