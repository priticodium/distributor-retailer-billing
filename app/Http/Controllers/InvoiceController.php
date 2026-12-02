<?php

namespace App\Http\Controllers;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Product;
use App\Models\Warehouse;
use App\Support\InvoiceCalculator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function index(Request $request, string $type): Response
    {
        $businessId = Auth::user()->business_id;

        $search = trim((string) $request->query('search', ''));

        $invoices = Invoice::with(['party:id,party_name', 'branch:id,name'])
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($q) use ($search) {
                    $q->where('invoice_no', 'like', "%{$search}%")
                        ->orWhereHas('party', fn ($p) => $p->where('party_name', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Invoice $invoice) => [
                'id' => $invoice->id,
                'invoice_no' => $invoice->invoice_no,
                'invoice_date' => $invoice->invoice_date->format('d M Y'),
                'due_date' => $invoice->due_date?->format('d M Y'),
                'party_name' => $invoice->party?->party_name,
                'branch' => $invoice->branch?->name,
                'total' => (float) $invoice->total,
            ]);

        $summary = Invoice::where('business_id', $businessId)
            ->where('type', $type)
            ->selectRaw('COUNT(*) as count, COALESCE(SUM(total), 0) as total')
            ->first();

        return Inertia::render('Invoices/Index', [
            'type' => $type,
            'invoices' => $invoices,
            'filters' => ['search' => $search],
            'summary' => [
                'count' => (int) $summary->count,
                'total' => (float) $summary->total,
            ],
            'showBranch' => Branch::where('business_id', $businessId)->count() > 1,
        ]);
    }

    public function create(Request $request): Response
    {
        $type = $request->query('type') === 'purchase' ? 'purchase' : 'sales';
        $business = Auth::user()->business;

        Gate::authorize(self::module($type).'.create');

        $branches = Branch::where('business_id', $business->id)->where('is_active', true)
            ->orderByDesc('is_default')->orderBy('name')
            ->get(['id', 'name', 'state_code', 'is_default']);

        return Inertia::render('Invoices/Create', [
            'type' => $type,
            'products' => Product::forBusiness($business->id)->where('is_active', true)
                ->with('company:id,name')
                ->orderBy('name')
                ->get(['id', 'company_id', 'code', 'name', 'hsn_code', 'unit', 'price', 'purchase_price', 'tax_percent', 'stock'])
                ->map(fn (Product $p) => [
                    ...$p->only(['id', 'code', 'name', 'hsn_code', 'unit']),
                    'company' => $p->company?->name,
                    'price' => (float) $p->price,
                    'purchase_price' => $p->purchase_price !== null ? (float) $p->purchase_price : null,
                    'tax_percent' => (float) $p->tax_percent,
                    'stock' => (float) $p->stock,
                ]),
            'parties' => $this->partiesFor($business->id, $type),
            'nextNumber' => Invoice::nextNumber($business->id, $type),
            'today' => now()->toDateString(),
            'taxRates' => config('gst.rates'),
            'branches' => $branches,
            'warehouses' => Warehouse::where('business_id', $business->id)->where('is_active', true)
                ->orderByDesc('is_default')->orderBy('name')->get(['id', 'name', 'branch_id', 'is_default']),
            'states' => collect(config('gst.states'))->map(fn ($n, $c) => ['code' => (string) $c, 'name' => $n])->values(),
            'settings' => [
                'business_state' => $business->state_code,
                'price_mode' => $business->price_mode,
                'charges_gst' => $type === 'purchase' || $business->chargesGst(),
                'gst_note' => $type === 'sales' && ! $business->chargesGst()
                    ? ($business->gst_registered ? 'Composition scheme: this is a Bill of Supply without GST.' : 'Not registered for GST: no tax is charged.')
                    : ($type === 'sales' && ! $business->gstin ? 'Your GSTIN is not set. Add it in Business Settings → Business Profile; it is required on tax invoices.' : null),
                'default_tax_rate' => $business->default_tax_rate,
                'default_due_days' => $business->default_due_days,
                'terms' => $business->invoice_terms,
                'footer' => $business->invoice_footer,
                'books_start_date' => $business->books_start_date?->toDateString(),
                'lock_date' => $business->lock_date?->toDateString(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $business = $user->business;
        $businessId = $business->id;
        $type = $request->input('type') === 'purchase' ? 'purchase' : 'sales';

        // Checked before validation so a user without access learns nothing.
        Gate::authorize(self::module($type).'.create');

        $validated = $request->validate([
            'type' => ['required', 'in:sales,purchase'],
            'party_id' => [
                'required',
                Rule::exists('parties', 'id')->where('business_id', $businessId),
            ],
            // Sales numbers come from the numbering series when saved;
            // purchase numbers are the supplier's own bill number.
            'invoice_no' => $type === 'sales' ? ['nullable'] : [
                'required',
                'string',
                'max:50',
                Rule::unique('invoices')->where(fn ($q) => $q
                    ->where('business_id', $businessId)
                    ->where('type', 'purchase')),
            ],
            'invoice_date' => ['required', 'date', $business->dateRule()],
            'due_date' => ['nullable', 'date', 'after_or_equal:invoice_date'],
            // Defaults to the business's default branch.
            'branch_id' => [
                'nullable',
                Rule::exists('branches', 'id')->where('business_id', $businessId)->where('is_active', true),
            ],
            'warehouse_id' => [
                'nullable',
                Rule::exists('warehouses', 'id')->where('business_id', $businessId)->where('is_active', true),
            ],
            'place_of_supply' => ['nullable', Rule::in(array_map('strval', array_keys(config('gst.states'))))],
            'discount' => ['nullable', 'numeric', 'min:0', Rule::when($request->input('discount_type') === 'percent', ['max:100'])],
            'discount_type' => ['nullable', Rule::in(['amount', 'percent'])],
            'notes' => ['nullable', 'string', 'max:2000'],

            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => [
                'nullable',
                Rule::exists('products', 'id')->where('business_id', $businessId)->where('is_active', true),
            ],
            'items.*.item_name' => ['required', 'string', 'max:255'],
            'items.*.hsn_code' => ['nullable', 'string', 'max:10'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.unit' => ['nullable', 'string', 'max:20'],
            'items.*.rate' => ['required', 'numeric', 'min:0'],
            'items.*.tax_percent' => ['required', 'numeric', Rule::in(config('gst.rates'))],
            'items.*.discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ], [
            'party_id.required' => 'Please select a party.',
            'branch_id.required' => 'Please select a branch.',
            'invoice_no.unique' => 'This invoice number is already used.',
            'items.required' => 'Add at least one item.',
            'items.*.item_name.required' => 'Item name is required.',
            'items.*.quantity.gt' => 'Quantity must be more than 0.',
            'items.*.product_id.exists' => 'Pick an active product from your product list.',
            'items.*.discount_percent.max' => 'Discount cannot be more than 100%.',
            'discount.max' => 'Discount cannot be more than 100%.',
        ]);

        $branch = isset($validated['branch_id']) ? Branch::find($validated['branch_id']) : $business->defaultBranch();
        abort_unless($branch, 422, 'Add a branch in Business Settings first.');
        $ourState = $branch->state_code ?: $business->state_code;
        $placeOfSupply = $validated['place_of_supply'] ?? $ourState;

        $items = collect($validated['items'])->map(fn (array $item) => [
            ...$item,
            // Unregistered and composition businesses can't charge GST on sales.
            'tax_percent' => $type === 'sales' && ! $business->chargesGst() ? 0 : $item['tax_percent'],
        ])->all();

        // Totals are always calculated here, never trusted from the browser.
        $calc = InvoiceCalculator::calculate(
            $items,
            $business->price_mode,
            interState: $ourState && $placeOfSupply && $placeOfSupply !== $ourState,
            discount: (float) ($validated['discount'] ?? 0),
            discountType: $validated['discount_type'] ?? 'amount',
        );

        $invoice = DB::transaction(function () use ($validated, $business, $branch, $user, $type, $calc, $placeOfSupply) {
            $invoiceNo = $validated['invoice_no'] ?? null;

            if ($type === 'sales') {
                // Serialise numbering per business so two people saving at
                // once can't take the same number.
                Business::whereKey($business->id)->lockForUpdate()->first();
                $invoiceNo = Invoice::nextNumber($business->id, 'sales', Carbon::parse($validated['invoice_date']));
            }

            $invoice = Invoice::create([
                'business_id' => $business->id,
                'branch_id' => $branch->id,
                'warehouse_id' => $validated['warehouse_id'] ?? null,
                'user_id' => $user->id,
                'party_id' => $validated['party_id'],
                'type' => $type,
                'invoice_no' => $invoiceNo,
                'invoice_date' => $validated['invoice_date'],
                'due_date' => $validated['due_date'] ?? null,
                'price_mode' => $business->price_mode,
                'place_of_supply' => $placeOfSupply,
                'subtotal' => $calc['subtotal'],
                'tax_amount' => $calc['tax'],
                'cgst' => $calc['cgst'],
                'sgst' => $calc['sgst'],
                'igst' => $calc['igst'],
                'item_discount' => $calc['item_discount'],
                'discount_type' => $validated['discount_type'] ?? 'amount',
                'discount_value' => (float) ($validated['discount'] ?? 0),
                'discount' => $calc['discount'],
                'total' => $calc['total'],
                'notes' => $validated['notes'] ?? null,
                // The business profile in force when the invoice was issued.
                'seller' => $type === 'sales' ? $business->snapshot($branch) : null,
                'terms' => $type === 'sales' ? $business->invoice_terms : null,
                'footer' => $type === 'sales' ? $business->invoice_footer : null,
            ]);

            $invoice->items()->createMany($calc['items']);
            $this->moveStock($calc['items'], $type);

            return $invoice;
        });

        return redirect()
            ->route($type === 'sales' ? 'sales.index' : 'purchases.index')
            ->with('success', ($type === 'sales' ? 'Sales' : 'Purchase')." invoice {$invoice->invoice_no} saved.");
    }

    public function show(Request $request, Invoice $invoice): Response
    {
        $user = $request->user();
        abort_unless($invoice->business_id === $user->business_id, 404);
        Gate::authorize(self::module($invoice->type).'.view');

        $invoice->load(['items', 'party', 'branch:id,name', 'warehouse:id,name']);
        $party = $invoice->party;
        $states = config('gst.states');

        return Inertia::render('Invoices/Show', [
            'invoice' => [
                'id' => $invoice->id,
                'type' => $invoice->type,
                'invoice_no' => $invoice->invoice_no,
                'invoice_date' => $invoice->invoice_date->format('d M Y'),
                'due_date' => $invoice->due_date?->format('d M Y'),
                'price_mode' => $invoice->price_mode,
                'place_of_supply' => $invoice->place_of_supply
                    ? $invoice->place_of_supply.' - '.($states[$invoice->place_of_supply] ?? '')
                    : null,
                'branch' => $invoice->branch?->name,
                'warehouse' => $invoice->warehouse?->name,
                'subtotal' => (float) $invoice->subtotal,
                'tax_amount' => (float) $invoice->tax_amount,
                'cgst' => (float) $invoice->cgst,
                'sgst' => (float) $invoice->sgst,
                'igst' => (float) $invoice->igst,
                'item_discount' => (float) $invoice->item_discount,
                'discount_type' => $invoice->discount_type,
                'discount_value' => (float) $invoice->discount_value,
                'discount' => (float) $invoice->discount,
                'total' => (float) $invoice->total,
                'total_words' => InvoiceCalculator::inWords((float) $invoice->total),
                'notes' => $invoice->notes,
                'terms' => $invoice->terms,
                'footer' => $invoice->footer,
                // Invoices from before profiles existed fall back to the current profile.
                'seller' => $invoice->seller ?? ($invoice->type === 'sales' ? $user->business->snapshot($invoice->branch) : null),
                'party' => [
                    'name' => $party->party_name,
                    'gstin' => $party->gstin,
                    'mobile' => $party->mobile,
                    'email' => $party->email,
                    'address' => $party->billing_address,
                ],
                'items' => $invoice->items->map(fn ($i) => [
                    'id' => $i->id,
                    'item_name' => $i->item_name,
                    'hsn_code' => $i->hsn_code,
                    'quantity' => (float) $i->quantity,
                    'unit' => $i->unit,
                    'rate' => (float) $i->rate,
                    'discount_percent' => (float) $i->discount_percent,
                    'discount_amount' => (float) $i->discount_amount,
                    'tax_percent' => (float) $i->tax_percent,
                    'amount' => (float) $i->amount,
                    'tax_amount' => (float) $i->tax_amount,
                ]),
            ],
            'canPrint' => $user->can(self::module($invoice->type).'.print'),
        ]);
    }

    /**
     * Sales take products out of stock, purchases add them. Runs inside the
     * invoice transaction with the product rows locked, so two invoices saved
     * at once can't both sell the last unit.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    private function moveStock(array $items, string $type): void
    {
        $byProduct = [];
        foreach ($items as $index => $item) {
            if (! empty($item['product_id'])) {
                $byProduct[$item['product_id']]['qty'] = ($byProduct[$item['product_id']]['qty'] ?? 0) + (float) $item['quantity'];
                $byProduct[$item['product_id']]['index'] ??= $index;
            }
        }

        if (! $byProduct) {
            return;
        }

        $products = Product::whereIn('id', array_keys($byProduct))->lockForUpdate()->get()->keyBy('id');

        if ($type === 'sales') {
            $errors = [];
            foreach ($byProduct as $id => $row) {
                $product = $products[$id];
                if ($row['qty'] > (float) $product->stock) {
                    $errors["items.{$row['index']}.quantity"] = 'Only '.rtrim(rtrim(number_format((float) $product->stock, 3, '.', ''), '0'), '.')." {$product->unit} of {$product->name} in stock.";
                }
            }
            if ($errors) {
                throw ValidationException::withMessages($errors);
            }
        }

        foreach ($byProduct as $id => $row) {
            $type === 'sales'
                ? $products[$id]->decrement('stock', $row['qty'])
                : $products[$id]->increment('stock', $row['qty']);
        }
    }

    /**
     * Permission module for an invoice type.
     */
    public static function module(string $type): string
    {
        return $type === 'purchase' ? 'purchases' : 'sales';
    }

    /**
     * Customers for sales, suppliers for purchases ("both" fits either).
     */
    private function partiesFor(int $businessId, string $type)
    {
        return Party::where('business_id', $businessId)
            ->where('is_active', true)
            ->whereIn('party_type', [$type === 'sales' ? 'customer' : 'supplier', 'both'])
            ->orderBy('party_name')
            ->get(['id', 'party_name', 'mobile', 'gstin', 'credit_period']);
    }
}
