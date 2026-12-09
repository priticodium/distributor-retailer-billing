<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\LogsChanges;
use App\Models\ActivityLog;
use App\Models\Company;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Product master: each business keeps its own products, grouped by the
 * company (manufacturer or brand) they come from, with a unique code,
 * HSN code, price per unit and current stock.
 */
class ProductController extends Controller
{
    use LogsChanges;

    public function index(Request $request): Response
    {
        $businessId = $request->user()->business_id;
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'company' => $request->query('company') ? (int) $request->query('company') : null,
            'stock' => in_array($request->query('stock'), ['low', 'out'], true) ? $request->query('stock') : null,
            'status' => in_array($request->query('status'), ['active', 'inactive'], true) ? $request->query('status') : null,
        ];

        $base = Product::forBusiness($businessId);

        $products = (clone $base)
            ->with('company:id,name,code')
            ->when($filters['search'] !== '', function ($q) use ($filters) {
                $term = '%'.$filters['search'].'%';
                $q->where(fn ($w) => $w->where('name', 'like', $term)->orWhere('code', 'like', $term)->orWhere('hsn_code', 'like', $term));
            })
            ->when($filters['company'], fn ($q, $c) => $q->where('company_id', $c))
            ->when($filters['stock'] === 'out', fn ($q) => $q->where('stock', '<=', 0))
            ->when($filters['stock'] === 'low', fn ($q) => $q->where('stock', '>', 0)->whereNotNull('low_stock_level')->whereColumn('stock', '<=', 'low_stock_level'))
            ->when($filters['status'], fn ($q, $s) => $q->where('is_active', $s === 'active'))
            ->orderBy(Company::select('name')->whereColumn('companies.id', 'products.company_id'))
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Product $p) => [
                ...$p->only(['id', 'name', 'code', 'hsn_code', 'unit', 'is_active']),
                'company' => $p->company?->name,
                'company_code' => $p->company?->code,
                'price' => (float) $p->price,
                'purchase_price' => $p->purchase_price !== null ? (float) $p->purchase_price : null,
                'tax_percent' => (float) $p->tax_percent,
                'stock' => (float) $p->stock,
                'stock_status' => $p->stockStatus(),
                'stock_value' => round((float) $p->stock * (float) ($p->purchase_price ?? $p->price), 2),
            ]);

        $summary = (clone $base)->where('is_active', true)->selectRaw(
            'COUNT(*) as products, COUNT(DISTINCT company_id) as companies,
             SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END) as out_of_stock,
             SUM(CASE WHEN stock > 0 AND low_stock_level IS NOT NULL AND stock <= low_stock_level THEN 1 ELSE 0 END) as low_stock,
             SUM(CASE WHEN stock > 0 THEN stock * COALESCE(purchase_price, price) ELSE 0 END) as stock_value'
        )->first();

        return Inertia::render('Products/Index', [
            'products' => $products,
            'filters' => $filters,
            'companies' => $this->companies($businessId, all: true),
            'summary' => [
                'products' => (int) $summary->products,
                'companies' => (int) $summary->companies,
                'out_of_stock' => (int) $summary->out_of_stock,
                'low_stock' => (int) $summary->low_stock,
                'stock_value' => round((float) $summary->stock_value, 2),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $business = $request->user()->business;

        return Inertia::render('Products/Form', [
            'product' => null,
            'companies' => $this->companies($business->id),
            'taxRates' => config('gst.rates'),
            'defaultTaxRate' => (float) $business->default_tax_rate,
            'suggestedCode' => $this->suggestCode($business->id),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $request->user()->business_id;
        $data = $this->validated($request, $businessId);

        $product = Product::create([...$data, 'business_id' => $businessId, 'is_active' => true]);

        ActivityLog::record('product_created', "Created product {$product->code} - {$product->name}", null, $product);

        $redirect = $request->boolean('add_another') ? redirect()->route('products.create') : redirect()->route('products.index');

        return $redirect->with('success', "Product {$product->name} added.");
    }

    public function edit(Request $request, Product $product): Response
    {
        $this->authorizeProduct($request, $product);

        return Inertia::render('Products/Form', [
            'product' => [
                ...$product->only(['id', 'company_id', 'name', 'code', 'hsn_code', 'unit', 'is_active']),
                'price' => (float) $product->price,
                'purchase_price' => $product->purchase_price !== null ? (float) $product->purchase_price : null,
                'tax_percent' => (float) $product->tax_percent,
                'stock' => (float) $product->stock,
                'low_stock_level' => $product->low_stock_level !== null ? (float) $product->low_stock_level : null,
            ],
            'companies' => $this->companies($product->business_id, include: $product->company_id),
            'taxRates' => config('gst.rates'),
            'defaultTaxRate' => (float) $request->user()->business->default_tax_rate,
            'suggestedCode' => null,
        ]);
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeProduct($request, $product);
        $data = $this->validated($request, $product->business_id, $product);
        // The form sends back the stock it was opened with (stock_loaded).
        $loaded = $request->validate(['stock_loaded' => ['nullable', 'numeric']])['stock_loaded'] ?? null;

        DB::transaction(function () use ($product, $data, $loaded) {
            // Writing the form's stock figure as-is would undo sales and
            // purchases saved while it was open, so only the user's own change
            // (submitted − loaded) is applied on top of today's stock.
            $current = (float) Product::whereKey($product->id)->lockForUpdate()->value('stock');
            $product->stock = $current;
            $product->syncOriginalAttribute('stock');
            $loaded = $loaded ?? $current;
            $data['stock'] = round((float) $data['stock'], 3) === round((float) $loaded, 3)
                ? $current
                : max(0, round($current + (float) $data['stock'] - (float) $loaded, 3));

            $product->fill($data);
            $this->saveAndLog($product, 'product_updated', "Updated product {$product->code} - {$product->name}");
        });

        return redirect()->route('products.index')->with('success', "Product {$product->name} saved.");
    }

    public function toggle(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeProduct($request, $product);

        $product->is_active = ! $product->is_active;
        $this->saveAndLog($product, 'product_updated', ($product->is_active ? 'Activated' : 'Deactivated')." product {$product->code} - {$product->name}");

        return back()->with('success', "Product {$product->name} ".($product->is_active ? 'activated.' : 'deactivated.'));
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, int $businessId, ?Product $product = null): array
    {
        $request->merge([
            'code' => $request->filled('code') ? Str::upper(trim($request->input('code'))) : null,
            'unit' => $request->filled('unit') ? Str::upper(trim($request->input('unit'))) : 'PCS',
            'hsn_code' => $request->filled('hsn_code') ? trim($request->input('hsn_code')) : null,
        ]);

        return $request->validate([
            ...self::rules($businessId, $product?->company_id),
            'code' => [...self::rules($businessId)['code'], Rule::unique('products')->where('business_id', $businessId)->ignore($product?->id)],
        ], self::messages());
    }

    /**
     * Field rules shared with the CSV import (code uniqueness is added by the caller).
     * The company must be an active company of this business; a product being
     * edited may keep its current company even if that was deactivated.
     *
     * @return array<string, array<int, mixed>>
     */
    public static function rules(int $businessId, ?int $currentCompanyId = null): array
    {
        return [
            'company_id' => [
                'required',
                Rule::exists('companies', 'id')->where('business_id', $businessId)
                    ->where(fn ($q) => $q->where('is_active', true)->orWhere('id', $currentCompanyId ?? 0)),
            ],
            'name' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9][A-Z0-9\-\/_.]*$/'],
            'hsn_code' => ['nullable', 'regex:/^[0-9]{4,8}$/'],
            'unit' => ['required', 'string', 'max:20'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999999'],
            'purchase_price' => ['nullable', 'numeric', 'min:0', 'max:9999999999'],
            'tax_percent' => ['required', 'numeric', Rule::in(config('gst.rates'))],
            'stock' => ['required', 'numeric', 'min:0', 'max:999999999'],
            'low_stock_level' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function messages(): array
    {
        return [
            'company_id.required' => 'Select the company this product belongs to.',
            'company_id.exists' => 'Select one of your active companies.',
            'code.unique' => 'Another product already uses this code.',
            'code.regex' => 'Use letters, numbers, and - / _ . only.',
            'hsn_code.regex' => 'HSN code is 4 to 8 digits.',
            'tax_percent.in' => 'GST rate must be one of: '.implode(', ', config('gst.rates')).'.',
        ];
    }

    /**
     * Companies for the dropdowns: active ones (plus the product's current one), or all for filters.
     *
     * @return array<int, array{id: int, name: string, code: string, is_active: bool}>
     */
    private function companies(int $businessId, bool $all = false, ?int $include = null): array
    {
        return Company::forBusiness($businessId)
            ->when(! $all, fn ($q) => $q->where(fn ($w) => $w->where('is_active', true)->orWhere('id', $include ?? 0)))
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'is_active'])
            ->toArray();
    }

    /** Next free "P0001"-style code. */
    private function suggestCode(int $businessId): string
    {
        $next = Product::forBusiness($businessId)->where('code', 'like', 'P%')->pluck('code')
            ->filter(fn ($c) => preg_match('/^P[0-9]+$/', $c))
            ->map(fn ($c) => (int) substr($c, 1))
            ->max() + 1;

        return 'P'.str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }

    private function authorizeProduct(Request $request, Product $product): void
    {
        abort_unless($product->business_id === $request->user()->business_id, 404);
    }
}
