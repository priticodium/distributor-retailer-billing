<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\BuildsReports;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Party;
use App\Models\Payment;
use App\Models\Product;
use App\Support\InvoiceStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Business reports. Every report is scoped to the signed-in user's business,
 * takes a date range (default: current financial year to date) and can be
 * downloaded as CSV with the reports.export permission (?export=csv).
 */
class ReportController extends Controller
{
    use BuildsReports;

    public const MODES = ['cash' => 'Cash', 'upi' => 'UPI', 'bank_transfer' => 'Bank Transfer', 'cheque' => 'Cheque', 'card' => 'Card'];

    public function index(): Response
    {
        return Inertia::render('Reports/Index');
    }

    // ── Sales / purchase register ────────────────────────────────────────

    public function register(Request $request, string $type): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $partyId = $request->integer('party') ?: null;
        $status = in_array($request->query('status'), ['paid', 'partial', 'unpaid', 'overdue'], true) ? $request->query('status') : null;

        $statuses = InvoiceStatus::for($businessId, $type)->keyBy('id');

        $invoices = Invoice::with('party:id,party_name,gstin')
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))
            ->when($partyId, fn ($q, $id) => $q->where('party_id', $id))
            ->orderBy('invoice_date')
            ->orderBy('id')
            ->get()
            ->map(function (Invoice $i) use ($statuses) {
                $s = $statuses[$i->id] ?? ['paid' => 0, 'due' => (float) $i->total, 'status' => 'unpaid'];

                return [
                    'id' => $i->id,
                    'invoice_no' => $i->invoice_no,
                    'date' => $i->invoice_date->format('d-m-Y'),
                    'party' => $i->party?->party_name,
                    'gstin' => $i->party?->gstin,
                    'place_of_supply' => $i->place_of_supply,
                    'taxable' => (float) $i->subtotal,
                    'cgst' => (float) $i->cgst,
                    'sgst' => (float) $i->sgst,
                    'igst' => (float) $i->igst,
                    'discount' => (float) $i->discount,
                    'total' => (float) $i->total,
                    'paid' => (float) $s['paid'],
                    'due' => (float) $s['due'],
                    'status' => $s['status'],
                ];
            })
            ->when($status, fn ($c) => $c->where('status', $status)->values());

        $totals = $this->sum($invoices, ['taxable', 'cgst', 'sgst', 'igst', 'discount', 'total', 'paid', 'due']);
        $label = $type === 'sales' ? 'Sales Register' : 'Purchase Register';

        if ($this->wantsCsv($request)) {
            return $this->csv(
                str($label)->slug().'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Invoice No', 'Date', 'Party', 'GSTIN', 'Place of Supply', 'Taxable', 'CGST', 'SGST', 'IGST', 'Discount', 'Total', 'Paid', 'Due', 'Status'],
                $invoices->map(fn ($r) => [
                    $r['invoice_no'], $r['date'], $r['party'], $r['gstin'], $r['place_of_supply'],
                    $r['taxable'], $r['cgst'], $r['sgst'], $r['igst'], $r['discount'], $r['total'], $r['paid'], $r['due'], ucfirst($r['status']),
                ]),
                ['Total', '', count($invoices).' invoices', '', '', ...array_values($totals), ''],
            );
        }

        return Inertia::render('Reports/Register', [
            'type' => $type,
            'title' => $label,
            'rows' => $invoices,
            'totals' => $totals,
            'filters' => [...$this->rangeFilters($from, $to), 'party' => $partyId, 'status' => $status],
            'parties' => $this->parties($businessId, $type === 'sales' ? 'customer' : 'supplier'),
            'meta' => $this->meta($request),
        ]);
    }

    // ── GST summary ──────────────────────────────────────────────────────

    public function gst(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);

        $items = InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoices.business_id', $businessId)
            ->tap(fn ($q) => $this->between($q, 'invoices.invoice_date', $from, $to))
            ->orderBy('invoice_items.id')
            ->get([
                'invoice_items.id', 'invoice_items.invoice_id', 'invoices.type', 'invoices.igst as invoice_igst',
                'invoices.cgst as invoice_cgst', 'invoices.sgst as invoice_sgst',
                'invoice_items.hsn_code', 'invoice_items.item_name', 'invoice_items.unit',
                'invoice_items.quantity', 'invoice_items.tax_percent', 'invoice_items.amount', 'invoice_items.tax_amount',
            ]);

        // Split so each invoice's lines add up to the CGST/SGST on the invoice.
        $lineCgst = Invoice::lineCgst($items);

        $items = $items
            ->map(function ($i) use ($lineCgst) {
                $tax = (float) $i->tax_amount;
                $inter = (float) $i->invoice_igst > 0;
                $cgst = $inter ? 0.0 : $lineCgst[$i->id];

                return [
                    'type' => $i->type,
                    'hsn' => $i->hsn_code ?: '—',
                    'name' => $i->item_name,
                    'unit' => $i->unit,
                    'qty' => (float) $i->quantity,
                    'rate' => (float) $i->tax_percent,
                    'taxable' => (float) $i->amount,
                    'cgst' => $cgst,
                    'sgst' => $inter ? 0.0 : round($tax - $cgst, 2),
                    'igst' => $inter ? $tax : 0.0,
                    'tax' => $tax,
                ];
            });

        $byRate = fn (string $type) => $items->where('type', $type)->groupBy(fn ($i) => (string) $i['rate'])
            ->map(fn (Collection $g) => ['rate' => $g->first()['rate'], ...$this->sum($g, ['taxable', 'cgst', 'sgst', 'igst', 'tax'])])
            ->sortBy('rate')
            ->values();

        $outward = $byRate('sales');
        $inward = $byRate('purchase');

        $hsn = $items->where('type', 'sales')->groupBy(fn ($i) => $i['hsn'].'|'.$i['rate'])
            ->map(fn (Collection $g) => [
                'hsn' => $g->first()['hsn'],
                'description' => $g->first()['name'],
                'unit' => $g->first()['unit'],
                'rate' => $g->first()['rate'],
                'qty' => round($g->sum('qty'), 3),
                ...$this->sum($g, ['taxable', 'cgst', 'sgst', 'igst', 'tax']),
            ])
            ->sortBy('hsn')
            ->values();

        $outTotals = $this->sum($outward, ['taxable', 'cgst', 'sgst', 'igst', 'tax']);
        $inTotals = $this->sum($inward, ['taxable', 'cgst', 'sgst', 'igst', 'tax']);

        if ($this->wantsCsv($request)) {
            $net = fn (string $k) => round($outTotals[$k] - $inTotals[$k], 2);
            $rows = collect()
                ->push(['OUTWARD SUPPLIES (SALES)'])
                ->merge($outward->map(fn ($r) => ['', $r['rate'].'%', $r['taxable'], $r['cgst'], $r['sgst'], $r['igst'], $r['tax']]))
                ->push(['', 'Total', ...array_values($outTotals)])
                ->push([])
                ->push(['INWARD SUPPLIES (PURCHASES)'])
                ->merge($inward->map(fn ($r) => ['', $r['rate'].'%', $r['taxable'], $r['cgst'], $r['sgst'], $r['igst'], $r['tax']]))
                ->push(['', 'Total', ...array_values($inTotals)])
                ->push([])
                ->push(['NET GST PAYABLE', '', '', $net('cgst'), $net('sgst'), $net('igst'), $net('tax')])
                ->push([])
                ->push(['HSN SUMMARY (SALES)'])
                ->push(['HSN', 'Description', 'Unit', 'Qty', 'GST %', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total Tax'])
                ->merge($hsn->map(fn ($r) => [$r['hsn'], $r['description'], $r['unit'], $r['qty'], $r['rate'], $r['taxable'], $r['cgst'], $r['sgst'], $r['igst'], $r['tax']]));

            return $this->csv('gst-summary-'.$from->format('Ymd').'-'.$to->format('Ymd'), ['Section', 'GST Rate', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total Tax'], $rows);
        }

        return Inertia::render('Reports/Gst', [
            'outward' => $outward,
            'inward' => $inward,
            'outTotals' => $outTotals,
            'inTotals' => $inTotals,
            'hsn' => $hsn,
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Outstanding (receivables / payables with ageing) ─────────────────

    public function outstanding(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        $type = $request->query('type') === 'payable' ? 'payable' : 'receivable';
        $invoiceType = $type === 'receivable' ? 'sales' : 'purchase';
        $today = now()->startOfDay();

        // Opening balance still unpaid (payments clear it first, as in InvoiceStatus).
        $paymentType = $type === 'receivable' ? 'in' : 'out';
        $openingType = $type === 'receivable' ? 'to_collect' : 'to_pay';
        $paid = Payment::where('business_id', $businessId)->where('type', $paymentType)
            ->groupBy('party_id')->selectRaw('party_id, SUM(amount) as total')->pluck('total', 'party_id');
        $opening = Party::where('business_id', $businessId)->where('opening_balance_type', $openingType)->where('opening_balance', '>', 0)
            ->get(['id', 'opening_balance'])
            ->mapWithKeys(fn (Party $p) => [$p->id => max(0, round((float) $p->opening_balance - (float) ($paid[$p->id] ?? 0), 2))]);

        $buckets = ['current' => 0.0, 'd1_30' => 0.0, 'd31_60' => 0.0, 'd61_90' => 0.0, 'd90' => 0.0];
        $byParty = [];

        foreach (InvoiceStatus::for($businessId, $invoiceType) as $row) {
            if ($row['due'] <= 0.004) {
                continue;
            }
            $days = $row['due_date'] && $row['due_date']->lt($today) ? (int) $row['due_date']->diffInDays($today) : 0;
            $bucket = match (true) {
                $days === 0 => 'current',
                $days <= 30 => 'd1_30',
                $days <= 60 => 'd31_60',
                $days <= 90 => 'd61_90',
                default => 'd90',
            };
            $byParty[$row['party_id']] ??= ['opening' => 0.0, 'invoices' => 0, ...$buckets];
            $byParty[$row['party_id']][$bucket] += $row['due'];
            $byParty[$row['party_id']]['invoices']++;
        }

        foreach ($opening as $partyId => $amount) {
            if ($amount > 0) {
                $byParty[$partyId] ??= ['opening' => 0.0, 'invoices' => 0, ...$buckets];
                $byParty[$partyId]['opening'] = $amount;
            }
        }

        $parties = Party::whereIn('id', array_keys($byParty))->get(['id', 'party_name', 'mobile', 'credit_limit'])->keyBy('id');

        $rows = collect($byParty)->map(function ($b, $partyId) use ($parties) {
            $total = round($b['opening'] + $b['current'] + $b['d1_30'] + $b['d31_60'] + $b['d61_90'] + $b['d90'], 2);
            $party = $parties[$partyId] ?? null;

            return [
                'party_id' => $partyId,
                'party' => $party?->party_name,
                'mobile' => $party?->mobile,
                'invoices' => $b['invoices'],
                'opening' => round($b['opening'], 2),
                'current' => round($b['current'], 2),
                'd1_30' => round($b['d1_30'], 2),
                'd31_60' => round($b['d31_60'], 2),
                'd61_90' => round($b['d61_90'], 2),
                'd90' => round($b['d90'], 2),
                'total' => $total,
                'over_limit' => $party && (float) $party->credit_limit > 0 && $total > (float) $party->credit_limit,
            ];
        })->sortByDesc('total')->values();

        $totals = $this->sum($rows, ['opening', 'current', 'd1_30', 'd31_60', 'd61_90', 'd90', 'total']);

        if ($this->wantsCsv($request)) {
            return $this->csv(
                "outstanding-{$type}-".$today->format('Ymd'),
                ['Party', 'Mobile', 'Open Invoices', 'Opening Balance', 'Not Yet Due', '1-30 Days', '31-60 Days', '61-90 Days', 'Over 90 Days', 'Total Outstanding'],
                $rows->map(fn ($r) => [$r['party'], $r['mobile'], $r['invoices'], $r['opening'], $r['current'], $r['d1_30'], $r['d31_60'], $r['d61_90'], $r['d90'], $r['total']]),
                ['Total', '', $rows->sum('invoices'), ...array_values($totals)],
            );
        }

        return Inertia::render('Reports/Outstanding', [
            'type' => $type,
            'rows' => $rows,
            'totals' => $totals,
            'asOf' => $today->format('d M Y'),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Party ledger ─────────────────────────────────────────────────────

    public function ledger(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $party = $request->integer('party')
            ? Party::where('business_id', $businessId)->find($request->integer('party'))
            : null;

        $entries = collect();
        $opening = 0.0;

        if ($party) {
            // Positive = the party owes us (Dr), negative = we owe them (Cr).
            $opening = ($party->opening_balance_type === 'to_collect' ? 1 : -1) * (float) $party->opening_balance;
            $before = $from->toDateString();

            $opening += (float) Invoice::where('party_id', $party->id)->whereDate('invoice_date', '<', $before)
                ->selectRaw("COALESCE(SUM(CASE WHEN type = 'sales' THEN total ELSE -total END), 0) as v")->value('v');
            $opening += (float) Payment::where('party_id', $party->id)->whereDate('payment_date', '<', $before)
                ->selectRaw("COALESCE(SUM(CASE WHEN type = 'out' THEN amount ELSE -amount END), 0) as v")->value('v');

            $invoices = Invoice::where('party_id', $party->id)->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))->get()
                ->map(fn (Invoice $i) => [
                    'date' => $i->invoice_date, 'sort' => 1, 'id' => $i->id,
                    'type' => $i->type === 'sales' ? 'Sales Invoice' : 'Purchase Invoice',
                    'number' => $i->invoice_no,
                    'link' => "/invoices/{$i->id}",
                    'debit' => $i->type === 'sales' ? (float) $i->total : 0.0,
                    'credit' => $i->type === 'sales' ? 0.0 : (float) $i->total,
                ]);

            $payments = Payment::where('party_id', $party->id)->tap(fn ($q) => $this->between($q, 'payment_date', $from, $to))->get()
                ->map(fn (Payment $p) => [
                    'date' => $p->payment_date, 'sort' => 2, 'id' => $p->id,
                    'type' => ($p->type === 'in' ? 'Payment In' : 'Payment Out').' ('.(self::MODES[$p->mode] ?? ucfirst((string) $p->mode)).')',
                    'number' => $p->payment_no,
                    'link' => null,
                    'debit' => $p->type === 'out' ? (float) $p->amount : 0.0,
                    'credit' => $p->type === 'in' ? (float) $p->amount : 0.0,
                ]);

            $balance = $opening;
            $entries = $invoices->concat($payments)
                ->sortBy([
                    fn ($a, $b) => $a['date']->toDateString() <=> $b['date']->toDateString(),
                    ['sort', 'asc'],
                    ['id', 'asc'],
                ])
                ->values()
                ->map(function ($e) use (&$balance) {
                    $balance = round($balance + $e['debit'] - $e['credit'], 2);

                    return [...$e, 'date' => $e['date']->format('d-m-Y'), 'balance' => $balance];
                });
        }

        $debit = round($entries->sum('debit'), 2);
        $credit = round($entries->sum('credit'), 2);
        $closing = round($opening + $debit - $credit, 2);

        if ($party && $this->wantsCsv($request)) {
            $drCr = fn (float $v) => number_format(abs($v), 2, '.', '').' '.($v >= 0 ? 'Dr' : 'Cr');

            return $this->csv(
                'ledger-'.str($party->party_name)->slug().'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Date', 'Particulars', 'Voucher No', 'Debit', 'Credit', 'Balance'],
                collect([[$from->format('d-m-Y'), 'Opening Balance', '', '', '', $drCr($opening)]])
                    ->merge($entries->map(fn ($e) => [$e['date'], $e['type'], $e['number'], $e['debit'] ?: '', $e['credit'] ?: '', $drCr($e['balance'])])),
                ['', 'Closing Balance', '', $debit, $credit, $drCr($closing)],
            );
        }

        return Inertia::render('Reports/Ledger', [
            'party' => $party?->only(['id', 'party_name', 'mobile', 'gstin', 'billing_address']),
            'opening' => round($opening, 2),
            'entries' => $entries,
            'totals' => ['debit' => $debit, 'credit' => $credit, 'closing' => $closing],
            'filters' => [...$this->rangeFilters($from, $to), 'party' => $party?->id],
            'parties' => $this->parties($businessId),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Stock summary (company-wise) ─────────────────────────────────────

    public function stock(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $companyId = $request->integer('company') ?: null;

        // Quantity sold and bought per product in the period.
        $moves = InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoices.business_id', $businessId)
            ->whereNotNull('invoice_items.product_id')
            ->tap(fn ($q) => $this->between($q, 'invoices.invoice_date', $from, $to))
            ->groupBy('invoice_items.product_id', 'invoices.type')
            ->selectRaw('invoice_items.product_id, invoices.type, SUM(invoice_items.quantity) as qty, SUM(invoice_items.amount) as value')
            ->get()
            ->groupBy('product_id');

        $products = Product::forBusiness($businessId)
            ->with('company:id,name,code')
            ->when($companyId, fn ($q, $id) => $q->where('company_id', $id))
            ->orderBy('name')
            ->get()
            ->map(function (Product $p) use ($moves) {
                $m = $moves[$p->id] ?? collect();
                $sold = $m->firstWhere('type', 'sales');
                $bought = $m->firstWhere('type', 'purchase');
                $cost = (float) ($p->purchase_price ?: $p->price);

                return [
                    'id' => $p->id,
                    'company' => $p->company?->name ?? 'No company',
                    'company_code' => $p->company?->code,
                    'code' => $p->code,
                    'name' => $p->name,
                    'unit' => $p->unit,
                    'purchased' => round((float) ($bought->qty ?? 0), 3),
                    'sold' => round((float) ($sold->qty ?? 0), 3),
                    'sales_value' => round((float) ($sold->value ?? 0), 2),
                    'stock' => (float) $p->stock,
                    'rate' => $cost,
                    'value' => round(max(0, (float) $p->stock) * $cost, 2),
                    'status' => $p->stockStatus(),
                    'is_active' => (bool) $p->is_active,
                ];
            });

        $groups = $products->groupBy('company')->sortKeys()->map(fn (Collection $g, $company) => [
            'company' => $company,
            'company_code' => $g->first()['company_code'],
            'products' => $g->values(),
            'totals' => $this->sum($g, ['sales_value', 'value']),
        ])->values();

        $totals = $this->sum($products, ['sales_value', 'value']);

        if ($this->wantsCsv($request)) {
            return $this->csv(
                'stock-summary-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Company', 'Code', 'Product', 'Unit', 'Purchased (period)', 'Sold (period)', 'Sales Value (period)', 'Stock in Hand', 'Cost Rate', 'Stock Value'],
                $products->sortBy('company')->map(fn ($r) => [$r['company'], $r['code'], $r['name'], $r['unit'], $r['purchased'], $r['sold'], $r['sales_value'], $r['stock'], $r['rate'], $r['value']]),
                ['Total', '', $products->count().' products', '', '', '', $totals['sales_value'], '', '', $totals['value']],
            );
        }

        return Inertia::render('Reports/Stock', [
            'groups' => $groups,
            'totals' => [...$totals, 'products' => $products->count(), 'low' => $products->where('status', 'low')->count(), 'out' => $products->where('status', 'out')->count()],
            'filters' => [...$this->rangeFilters($from, $to), 'company' => $companyId],
            'companies' => Company::forBusiness($businessId)->orderBy('name')->get(['id', 'name']),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Payment register ─────────────────────────────────────────────────

    public function payments(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $type = in_array($request->query('type'), ['in', 'out'], true) ? $request->query('type') : null;
        $mode = array_key_exists((string) $request->query('mode'), self::MODES) ? $request->query('mode') : null;

        $payments = Payment::with(['party:id,party_name', 'bankAccount:id,name'])
            ->where('business_id', $businessId)
            ->tap(fn ($q) => $this->between($q, 'payment_date', $from, $to))
            ->when($type, fn ($q, $t) => $q->where('type', $t))
            ->when($mode, fn ($q, $m) => $q->where('mode', $m))
            ->orderBy('payment_date')
            ->orderBy('id')
            ->get()
            ->map(fn (Payment $p) => [
                'id' => $p->id,
                'payment_no' => $p->payment_no,
                'date' => $p->payment_date->format('d-m-Y'),
                'type' => $p->type,
                'party' => $p->party?->party_name,
                'mode' => self::MODES[$p->mode] ?? ucfirst((string) $p->mode),
                'account' => $p->bankAccount?->name,
                'reference' => $p->reference,
                'in' => $p->type === 'in' ? (float) $p->amount : 0.0,
                'out' => $p->type === 'out' ? (float) $p->amount : 0.0,
            ]);

        $byMode = $payments->groupBy('mode')->map(fn (Collection $g, $m) => ['mode' => $m, ...$this->sum($g, ['in', 'out'])])->values();
        $totals = $this->sum($payments, ['in', 'out']);

        if ($this->wantsCsv($request)) {
            return $this->csv(
                'payment-register-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Payment No', 'Date', 'Type', 'Party', 'Mode', 'Account', 'Reference', 'Received', 'Paid'],
                $payments->map(fn ($r) => [$r['payment_no'], $r['date'], $r['type'] === 'in' ? 'In' : 'Out', $r['party'], $r['mode'], $r['account'], $r['reference'], $r['in'] ?: '', $r['out'] ?: '']),
                ['Total', '', '', count($payments).' payments', '', '', '', $totals['in'], $totals['out']],
            );
        }

        return Inertia::render('Reports/Payments', [
            'rows' => $payments,
            'byMode' => $byMode,
            'totals' => [...$totals, 'net' => round($totals['in'] - $totals['out'], 2)],
            'filters' => [...$this->rangeFilters($from, $to), 'type' => $type, 'mode' => $mode],
            'modes' => self::MODES,
            'meta' => $this->meta($request),
        ]);
    }
}
