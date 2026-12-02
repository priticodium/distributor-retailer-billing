<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductTest extends TestCase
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

    private function company(string $name = 'Hindustan Unilever', string $code = 'HUL', array $attrs = []): Company
    {
        return Company::create(['business_id' => $this->user->business_id, 'name' => $name, 'code' => $code, ...$attrs]);
    }

    private function product(array $attrs = []): Product
    {
        return Product::create([
            'business_id' => $this->user->business_id,
            'company_id' => $attrs['company_id'] ?? Company::firstOrCreate(
                ['business_id' => $this->user->business_id, 'code' => 'HUL'],
                ['name' => 'Hindustan Unilever'],
            )->id,
            'name' => 'Lux Soap 100g',
            'code' => 'P'.random_int(1000, 9999),
            'hsn_code' => '3401',
            'unit' => 'PCS',
            'price' => 40,
            'purchase_price' => 32,
            'tax_percent' => 18,
            'stock' => 100,
            ...$attrs,
        ]);
    }

    private function party(): Party
    {
        return Party::create([
            'user_id' => $this->user->id,
            'business_id' => $this->user->business_id,
            'party_name' => 'Sharma Stores',
            'party_type' => 'both',
            'opening_balance' => 0,
            'opening_balance_type' => 'to_collect',
        ]);
    }

    private function csv(string $content): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('products.csv', $content);
    }

    // ── Company master ───────────────────────────────────────────────────

    public function test_creates_companies_with_unique_name_and_code(): void
    {
        $this->post('/companies', ['name' => '  Hindustan   Unilever ', 'code' => 'hul'])->assertSessionHasNoErrors();

        $company = Company::sole();
        $this->assertSame('Hindustan Unilever', $company->name);
        $this->assertSame('HUL', $company->code);
        $this->assertSame($this->user->business_id, $company->business_id);

        $this->post('/companies', ['name' => 'Other', 'code' => 'HUL'])->assertSessionHasErrors('code');
        $this->post('/companies', ['name' => 'hindustan unilever', 'code' => 'HUL2'])->assertSessionHasErrors('name');
        $this->post('/companies', ['name' => 'Bad', 'code' => 'A B!'])->assertSessionHasErrors('code');
    }

    public function test_company_list_counts_products_and_can_be_edited_and_deactivated(): void
    {
        $hul = $this->company();
        $this->product(['company_id' => $hul->id, 'code' => 'A1']);
        $this->product(['company_id' => $hul->id, 'code' => 'A2']);

        $this->get('/companies')->assertInertia(fn (Assert $page) => $page
            ->component('Companies/Index')
            ->where('companies.0.products', 2));

        $this->put("/companies/{$hul->id}", ['name' => 'HUL Ltd', 'code' => 'HUL'])->assertSessionHasNoErrors();
        $this->assertSame('HUL Ltd', $hul->fresh()->name);

        $this->patch("/companies/{$hul->id}/toggle")->assertSessionHasNoErrors();
        $this->assertFalse($hul->fresh()->is_active);
    }

    public function test_companies_are_separate_per_business(): void
    {
        $other = Business::create(['name' => 'Other Co']);
        $theirs = Company::create(['business_id' => $other->id, 'name' => 'Theirs', 'code' => 'HUL']);

        // Same code is fine in a different business.
        $this->post('/companies', ['name' => 'Hindustan Unilever', 'code' => 'HUL'])->assertSessionHasNoErrors();

        $this->get('/companies')->assertInertia(fn (Assert $page) => $page->has('companies', 1));
        $this->put("/companies/{$theirs->id}", ['name' => 'X', 'code' => 'X'])->assertNotFound();
        $this->patch("/companies/{$theirs->id}/toggle")->assertNotFound();
    }

    // ── Product master ───────────────────────────────────────────────────

    public function test_creates_a_product_mapped_to_a_company(): void
    {
        $itc = $this->company('ITC Limited', 'ITC');
        $payload = [
            'company_id' => $itc->id, 'name' => 'Classmate Notebook', 'code' => 'nb-100', 'hsn_code' => '4820',
            'unit' => 'pcs', 'price' => 55, 'purchase_price' => 45, 'tax_percent' => 12, 'stock' => 250,
        ];

        $this->post('/products', $payload)->assertRedirect('/products')->assertSessionHasNoErrors();

        $product = Product::sole();
        $this->assertSame('NB-100', $product->code);
        $this->assertSame('PCS', $product->unit);
        $this->assertSame($itc->id, $product->company_id);
        $this->assertEquals(250, $product->stock);

        $this->post('/products', [...$payload, 'name' => 'Other'])->assertSessionHasErrors('code');
    }

    public function test_product_needs_an_active_company_of_this_business(): void
    {
        $payload = ['name' => 'Soap', 'code' => 'S1', 'unit' => 'PCS', 'price' => 10, 'tax_percent' => 18, 'stock' => 0];

        $this->post('/products', $payload)->assertSessionHasErrors('company_id');

        $inactive = $this->company('Old Brand', 'OLD', ['is_active' => false]);
        $this->post('/products', [...$payload, 'company_id' => $inactive->id])->assertSessionHasErrors('company_id');

        $foreign = Company::create(['business_id' => Business::create(['name' => 'Other'])->id, 'name' => 'X', 'code' => 'X']);
        $this->post('/products', [...$payload, 'company_id' => $foreign->id])->assertSessionHasErrors('company_id');

        // A product may keep a company that was deactivated later.
        $active = $this->company();
        $product = $this->product(['company_id' => $active->id, 'code' => 'KEEP']);
        $active->update(['is_active' => false]);
        $this->put("/products/{$product->id}", [...$payload, 'code' => 'KEEP', 'company_id' => $active->id])->assertSessionHasNoErrors();
    }

    public function test_product_form_offers_active_companies(): void
    {
        $this->company('Hindustan Unilever', 'HUL');
        $this->company('Old Brand', 'OLD', ['is_active' => false]);

        $this->get('/products/create')->assertInertia(fn (Assert $page) => $page
            ->component('Products/Form')
            ->has('companies', 1)
            ->where('companies.0.code', 'HUL'));
    }

    public function test_codes_are_unique_per_business_only(): void
    {
        $this->product(['code' => 'SOAP1']);

        $other = User::factory()->withRole()->create(['business_id' => Business::create(['name' => 'Other Co'])->id]);
        $theirCompany = Company::create(['business_id' => $other->business_id, 'name' => 'Brand', 'code' => 'B']);
        $this->actingAs($other);

        $this->post('/products', [
            'company_id' => $theirCompany->id, 'name' => 'Soap', 'code' => 'SOAP1', 'unit' => 'PCS', 'price' => 10, 'tax_percent' => 18, 'stock' => 0,
        ])->assertSessionHasNoErrors();

        $this->assertSame(2, Product::where('code', 'SOAP1')->count());
    }

    public function test_list_filters_by_company_and_stock(): void
    {
        $hul = $this->company('HUL', 'HUL');
        $itc = $this->company('ITC', 'ITC');
        $this->product(['company_id' => $hul->id, 'name' => 'Lux', 'code' => 'A1']);
        $this->product(['company_id' => $itc->id, 'name' => 'Bingo', 'code' => 'A2', 'stock' => 0]);
        $this->product(['company_id' => $itc->id, 'name' => 'Yippee', 'code' => 'A3', 'stock' => 3, 'low_stock_level' => 5]);

        $this->get("/products?company={$itc->id}")->assertInertia(fn (Assert $page) => $page
            ->component('Products/Index')
            ->has('products.data', 2)
            ->where('products.data.0.company', 'ITC')
            ->has('companies', 2)
            ->where('summary.companies', 2)
            ->where('summary.out_of_stock', 1)
            ->where('summary.low_stock', 1));

        $this->get('/products?stock=out')->assertInertia(fn (Assert $page) => $page->has('products.data', 1)->where('products.data.0.name', 'Bingo'));
        $this->get('/products?search=yipp')->assertInertia(fn (Assert $page) => $page->has('products.data', 1));
    }

    public function test_other_businesses_products_are_hidden(): void
    {
        $other = Business::create(['name' => 'Other Co']);
        $theirs = Product::create(['business_id' => $other->id, 'name' => 'X', 'code' => 'X1', 'price' => 1, 'tax_percent' => 0]);

        $this->get('/products')->assertInertia(fn (Assert $page) => $page->has('products.data', 0));
        $this->get("/products/{$theirs->id}/edit")->assertNotFound();
        $this->put("/products/{$theirs->id}", ['name' => 'Y'])->assertNotFound();
    }

    // ── Stock on invoices ────────────────────────────────────────────────

    public function test_sales_invoice_reduces_stock_and_purchase_adds_it(): void
    {
        $product = $this->product(['stock' => 10]);
        $party = $this->party();

        $line = ['product_id' => $product->id, 'item_name' => $product->name, 'quantity' => 4, 'rate' => 40, 'tax_percent' => 18];

        $this->post('/invoices', [
            'type' => 'sales', 'party_id' => $party->id, 'invoice_date' => now()->toDateString(), 'items' => [$line],
        ])->assertSessionHasNoErrors();

        $this->assertEquals(6, $product->fresh()->stock);
        $this->assertSame($product->id, Invoice::sole()->items->first()->product_id);

        $this->post('/invoices', [
            'type' => 'purchase', 'party_id' => $party->id, 'invoice_no' => 'BILL-1', 'invoice_date' => now()->toDateString(),
            'items' => [[...$line, 'quantity' => 20, 'rate' => 32]],
        ])->assertSessionHasNoErrors();

        $this->assertEquals(26, $product->fresh()->stock);
    }

    public function test_cannot_sell_more_than_in_stock(): void
    {
        $product = $this->product(['stock' => 5]);
        $party = $this->party();
        $line = ['product_id' => $product->id, 'item_name' => $product->name, 'quantity' => 3, 'rate' => 40, 'tax_percent' => 18];

        // Two lines of 3 = 6, only 5 in stock.
        $this->post('/invoices', [
            'type' => 'sales', 'party_id' => $party->id, 'invoice_date' => now()->toDateString(), 'items' => [$line, $line],
        ])->assertSessionHasErrors('items.0.quantity');

        $this->assertSame(0, Invoice::count());
        $this->assertEquals(5, $product->fresh()->stock);
    }

    // ── CSV upload ───────────────────────────────────────────────────────

    public function test_bulk_upload_maps_company_by_code_or_name(): void
    {
        $hul = $this->company('Hindustan Unilever', 'HUL');
        $itc = $this->company('ITC Limited', 'ITC');

        $file = $this->csv(
            "code,name,company,hsn_code,unit,price,purchase_price,tax_percent,stock,low_stock_level\n"
            ."hul-lux100,Lux Soap 100g,hul,3401,pcs,40,32,18,240,50\n"
            ."ITC-AASH1K,Aashirvaad Atta 1kg,itc limited,1101,PKT,\"1,062\",54,5%,120,\n"
            ."\n"
            ."MIN1,Minimal Row,HUL,,,10,,,,\n"
        );

        $this->post('/products/import', ['file' => $file])->assertRedirect('/products')->assertSessionHasNoErrors();

        $this->assertSame($hul->id, Product::where('code', 'HUL-LUX100')->value('company_id'));
        $this->assertSame($itc->id, Product::where('code', 'ITC-AASH1K')->value('company_id'));
        $this->assertEquals(1062, Product::where('code', 'ITC-AASH1K')->value('price'));
        $this->assertEquals(5, Product::where('code', 'ITC-AASH1K')->value('tax_percent'));

        $min = Product::where('code', 'MIN1')->sole();
        $this->assertEquals(0, $min->stock);
        $this->assertSame('PCS', $min->unit);
        $this->assertEquals($this->user->business->default_tax_rate, $min->tax_percent);
    }

    public function test_bulk_upload_is_all_or_nothing(): void
    {
        $this->product(['code' => 'TAKEN']);

        $file = $this->csv(
            "code,name,company,price,tax_percent\n"
            ."GOOD1,Good,HUL,10,18\n"       // row 2 ok
            ."TAKEN,Clash,HUL,10,18\n"      // row 3 code exists
            ."BAD1,,HUL,abc,7\n"            // row 4 invalid
            ."GOOD1,Dupe,HUL,10,18\n"       // row 5 duplicate in file
            ."NEW2,No Company,,10,18\n"     // row 6 company missing
            ."NEW3,Unknown,Nestle,10,18\n"  // row 7 company not in master
        );

        $this->post('/products/import', ['file' => $file])
            ->assertSessionHasErrors('file')
            ->assertSessionHas('importProblems', fn ($p) => collect($p)->pluck('row')->all() === [3, 4, 5, 6, 7]);

        $this->assertSame(1, Product::count());
    }

    public function test_bulk_upload_can_update_existing_products(): void
    {
        $product = $this->product(['code' => 'LUX1', 'price' => 40, 'stock' => 10, 'hsn_code' => '3401']);

        $file = $this->csv("code,name,price,stock\nlux1,,45,500\n");

        $this->post('/products/import', ['file' => $file, 'update_existing' => '1'])->assertSessionHasNoErrors();

        $product->refresh();
        $this->assertEquals(45, $product->price);
        $this->assertEquals(500, $product->stock);
        $this->assertSame('Lux Soap 100g', $product->name); // blank cell kept
        $this->assertSame('3401', $product->hsn_code);       // column not in file kept
        $this->assertSame(1, Product::count());
    }

    public function test_bulk_upload_rejects_unknown_columns_and_template_downloads(): void
    {
        $this->post('/products/import', ['file' => $this->csv("code,name,price,colour\nA,B,1,red\n")])->assertSessionHasErrors('file');
        $this->get('/products/import/template')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->get('/products/import')->assertOk();
    }

    // ── Permissions ──────────────────────────────────────────────────────

    public function test_viewer_can_see_but_not_add_products_or_companies(): void
    {
        $this->actingAs(User::factory()->withRole('viewer', $this->user->business)->create());

        $this->get('/products')->assertOk();
        $this->get('/companies')->assertOk();
        $this->get('/products/create')->assertForbidden();
        $this->post('/products', [])->assertForbidden();
        $this->post('/companies', ['name' => 'X', 'code' => 'X'])->assertForbidden();
    }
}
