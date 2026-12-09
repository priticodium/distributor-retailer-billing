<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\BuildsReports;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * GST return working reports: GSTR-1, GSTR-2, GSTR-3B, item-wise GST with
 * HSN, and the HSN-wise summary. Built from invoice lines, so they match the
 * invoices exactly. They help prepare the returns; filing is done on the GST portal.
 */
class GstReportController extends Controller
{
    use BuildsReports;

    /** B2C invoices above this value to another state are reported invoice-wise (B2CL). */
    public const B2CL_LIMIT = 100000;

    private const TAX = ['taxable', 'cgst', 'sgst', 'igst', 'tax'];

    // ── GSTR-1 (outward supplies) ────────────────────────────────────────

    public function gstr1(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $business = $request->user()->business;
        $states = config('gst.states');
        $lines = $this->lines($business->id, 'sales', $from, $to);

        $byInvoiceRate = $this->byInvoiceRate($lines);

        $b2b = $byInvoiceRate->filter(fn ($r) => $r['gstin'])->values();
        $b2cl = $byInvoiceRate->filter(fn ($r) => ! $r['gstin'] && $r['inter'] && $r['invoice_value'] > self::B2CL_LIMIT)->values();
        $b2cs = $byInvoiceRate->filter(fn ($r) => ! $r['gstin'] && ! ($r['inter'] && $r['invoice_value'] > self::B2CL_LIMIT))
            ->groupBy(fn ($r) => $r['pos'].'|'.$r['rate'])
            ->map(fn (Collection $g) => [
                'pos' => $g->first()['pos'],
                'pos_name' => $g->first()['pos_name'],
                'type' => $g->first()['inter'] ? 'Inter-state' : 'Intra-state',
                'rate' => $g->first()['rate'],
                ...$this->sum($g, self::TAX),
            ])
            ->sortBy([['pos', 'asc'], ['rate', 'asc']])
            ->values();
        $hsn = $this->hsnSummary($lines);

        $summary = [
            'b2b' => ['count' => $b2b->unique('invoice_id')->count(), ...$this->sum($b2b, self::TAX)],
            'b2cl' => ['count' => $b2cl->unique('invoice_id')->count(), ...$this->sum($b2cl, self::TAX)],
            'b2cs' => ['count' => $b2cs->count(), ...$this->sum($b2cs, self::TAX)],
            'total' => ['count' => $lines->unique('invoice_id')->count(), ...$this->sum($lines, self::TAX)],
        ];

        if ($this->wantsCsv($request)) {
            $section = $request->query('section', 'b2b');

            return match ($section) {
                'b2cl' => $this->invoiceRateCsv('gstr1-b2cl', $b2cl, $from, $to),
                'b2cs' => $this->csv(
                    'gstr1-b2cs-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                    ['Type', 'Place Of Supply', 'Rate', 'Taxable Value', 'IGST', 'CGST', 'SGST', 'Total Tax'],
                    $b2cs->map(fn ($r) => [$r['type'], $r['pos'].'-'.$r['pos_name'], $r['rate'], $r['taxable'], $r['igst'], $r['cgst'], $r['sgst'], $r['tax']]),
                ),
                'hsn' => $this->hsnCsv('gstr1-hsn', $hsn, $from, $to),
                default => $this->invoiceRateCsv('gstr1-b2b', $b2b, $from, $to),
            };
        }

        return Inertia::render('Reports/Gstr1', [
            'summary' => $summary,
            'b2b' => $b2b,
            'b2cl' => $b2cl,
            'b2cs' => $b2cs,
            'hsn' => $hsn,
            'b2clLimit' => self::B2CL_LIMIT,
            'business' => ['gstin' => $business->gstin, 'state' => $business->state_code ? ($states[$business->state_code] ?? null) : null],
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── GSTR-2 (inward supplies) ─────────────────────────────────────────

    public function gstr2(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $businessId = $request->user()->business_id;
        $lines = $this->lines($businessId, 'purchase', $from, $to);
        $rows = $this->byInvoiceRate($lines);

        $registered = $rows->filter(fn ($r) => $r['gstin'])->values();
        $unregistered = $rows->reject(fn ($r) => $r['gstin'])->values();

        if ($this->wantsCsv($request)) {
            return $this->invoiceRateCsv('gstr2', $rows, $from, $to);
        }

        return Inertia::render('Reports/Gstr2', [
            'rows' => $rows,
            'summary' => [
                'registered' => ['count' => $registered->unique('invoice_id')->count(), ...$this->sum($registered, self::TAX)],
                'unregistered' => ['count' => $unregistered->unique('invoice_id')->count(), ...$this->sum($unregistered, self::TAX)],
                'total' => ['count' => $rows->unique('invoice_id')->count(), ...$this->sum($rows, self::TAX)],
            ],
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── GSTR-3B (monthly summary) ────────────────────────────────────────

    public function gstr3b(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $businessId = $request->user()->business_id;
        $states = config('gst.states');

        $sales = $this->lines($businessId, 'sales', $from, $to);
        $purchases = $this->lines($businessId, 'purchase', $from, $to);

        $outward = $this->sum($sales->where('rate', '>', 0), self::TAX);
        $nil = $this->sum($sales->where('rate', 0), ['taxable']);
        $itc = $this->sum($purchases->where('rate', '>', 0), self::TAX);
        $inwardNil = $this->sum($purchases->where('rate', 0), ['taxable']);

        // 3.2: inter-state supplies to unregistered persons, by place of supply.
        $unregInter = $sales->filter(fn ($l) => ! $l['gstin'] && $l['inter'])
            ->groupBy('pos')
            ->map(fn (Collection $g, $pos) => ['pos' => $pos, 'pos_name' => $states[$pos] ?? $pos, ...$this->sum($g, ['taxable', 'igst'])])
            ->sortKeys()
            ->values();

        $net = collect(['igst', 'cgst', 'sgst'])->mapWithKeys(fn ($k) => [$k => round($outward[$k] - $itc[$k], 2)])->all();
        $net['tax'] = round(array_sum($net), 2);

        if ($this->wantsCsv($request)) {
            $rows = [
                ['3.1(a) Outward taxable supplies', $outward['taxable'], $outward['igst'], $outward['cgst'], $outward['sgst']],
                ['3.1(c) Nil rated / exempted supplies', $nil['taxable'], 0.0, 0.0, 0.0],
                ['4(A)(5) All other ITC', '', $itc['igst'], $itc['cgst'], $itc['sgst']],
                ['5 Inward nil rated / exempt supplies', $inwardNil['taxable'], '', '', ''],
                ['Net tax (output - ITC)', '', $net['igst'], $net['cgst'], $net['sgst']],
            ];

            return $this->csv('gstr3b-'.$from->format('Ymd').'-'.$to->format('Ymd'), ['Table', 'Taxable Value', 'IGST', 'CGST', 'SGST'], $rows);
        }

        return Inertia::render('Reports/Gstr3b', [
            'outward' => $outward,
            'nil' => $nil['taxable'],
            'itc' => $itc,
            'inwardNil' => $inwardNil['taxable'],
            'unregInter' => $unregInter,
            'net' => $net,
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── GST Sales / Purchase (with HSN), line by line ────────────────────

    public function items(Request $request, string $type): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $lines = $this->lines($request->user()->business_id, $type, $from, $to)->values();
        $totals = $this->sum($lines, self::TAX);
        $title = $type === 'sales' ? 'GST Sales (With HSN)' : 'GST Purchase (With HSN)';

        if ($this->wantsCsv($request)) {
            return $this->csv(
                str($title)->slug().'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Invoice No', 'Date', 'Party', 'GSTIN', 'Place of Supply', 'Item', 'HSN', 'Qty', 'Unit', 'GST %', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total Tax', 'Line Total'],
                $lines->map(fn ($l) => [
                    $l['invoice_no'], $l['date'], $l['party'], $l['gstin'], $l['pos_name'], $l['name'], $l['hsn'], $l['qty'], $l['unit'], $l['rate'],
                    $l['taxable'], $l['cgst'], $l['sgst'], $l['igst'], $l['tax'], round($l['taxable'] + $l['tax'], 2),
                ]),
                ['Total', '', '', '', '', '', '', '', '', '', ...array_values($totals), round($totals['taxable'] + $totals['tax'], 2)],
            );
        }

        return Inertia::render('Reports/GstItems', [
            'type' => $type,
            'title' => $title,
            'rows' => $lines,
            'totals' => $totals,
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── HSN-wise summary ─────────────────────────────────────────────────

    public function hsn(Request $request): Response|StreamedResponse
    {
        [$from, $to] = $this->range($request);
        $type = $request->query('type') === 'purchase' ? 'purchase' : 'sales';
        $rows = $this->hsnSummary($this->lines($request->user()->business_id, $type, $from, $to));

        if ($this->wantsCsv($request)) {
            return $this->hsnCsv("hsn-{$type}", $rows, $from, $to);
        }

        return Inertia::render('Reports/Hsn', [
            'type' => $type,
            'rows' => $rows,
            'totals' => [...$this->sum($rows, self::TAX), 'value' => round($rows->sum('value'), 2)],
            'filters' => [...$this->rangeFilters($from, $to), 'type' => $type],
            'meta' => $this->meta($request),
        ]);
    }

    // ── Building blocks ──────────────────────────────────────────────────

    /**
     * Every invoice line in the period with its tax split into CGST/SGST or IGST.
     */
    private function lines(int $businessId, string $type, Carbon $from, Carbon $to): Collection
    {
        $states = config('gst.states');

        $lines = InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->leftJoin('parties', 'parties.id', '=', 'invoices.party_id')
            ->where('invoices.business_id', $businessId)
            ->where('invoices.type', $type)
            ->tap(fn ($q) => $this->between($q, 'invoices.invoice_date', $from, $to))
            ->orderBy('invoices.invoice_date')
            ->orderBy('invoices.id')
            ->orderBy('invoice_items.id')
            ->get([
                'invoice_items.id', 'invoice_items.invoice_id', 'invoices.invoice_no', 'invoices.invoice_date', 'invoices.total as invoice_total',
                'invoices.place_of_supply', 'invoices.igst as invoice_igst', 'invoices.cgst as invoice_cgst', 'invoices.sgst as invoice_sgst',
                'parties.party_name', 'parties.gstin',
                'invoice_items.item_name', 'invoice_items.hsn_code', 'invoice_items.unit', 'invoice_items.quantity',
                'invoice_items.tax_percent', 'invoice_items.amount', 'invoice_items.tax_amount',
            ]);

        // Split so each invoice's lines add up to the CGST/SGST on the invoice.
        $lineCgst = Invoice::lineCgst($lines);

        return $lines
            ->map(function ($i) use ($states, $lineCgst) {
                $tax = (float) $i->tax_amount;
                $inter = (float) $i->invoice_igst > 0;
                $cgst = $inter ? 0.0 : $lineCgst[$i->id];
                $pos = $i->place_of_supply ?: ($i->gstin ? substr($i->gstin, 0, 2) : null);

                return [
                    'id' => $i->id,
                    'invoice_id' => $i->invoice_id,
                    'invoice_no' => $i->invoice_no,
                    'date' => Carbon::parse($i->invoice_date)->format('d-m-Y'),
                    'invoice_value' => (float) $i->invoice_total,
                    'party' => $i->party_name,
                    'gstin' => $i->gstin ? strtoupper($i->gstin) : null,
                    'pos' => $pos,
                    'pos_name' => $pos ? ($states[$pos] ?? $pos) : '—',
                    'inter' => $inter,
                    'name' => $i->item_name,
                    'hsn' => $i->hsn_code ?: '',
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
    }

    /** One row per invoice per GST rate, as the returns want it. */
    private function byInvoiceRate(Collection $lines): Collection
    {
        return $lines->groupBy(fn ($l) => $l['invoice_id'].'|'.$l['rate'])
            ->map(fn (Collection $g) => [
                ...collect($g->first())->only(['invoice_id', 'invoice_no', 'date', 'invoice_value', 'party', 'gstin', 'pos', 'pos_name', 'inter', 'rate'])->all(),
                ...$this->sum($g, self::TAX),
            ])
            ->values();
    }

    private function hsnSummary(Collection $lines): Collection
    {
        return $lines->groupBy(fn ($l) => $l['hsn'].'|'.$l['rate'].'|'.$l['unit'])
            ->map(fn (Collection $g) => [
                'hsn' => $g->first()['hsn'] ?: '—',
                'description' => $g->first()['name'],
                'unit' => $g->first()['unit'],
                'rate' => $g->first()['rate'],
                'qty' => round($g->sum('qty'), 3),
                'value' => round($g->sum('taxable') + $g->sum('tax'), 2),
                ...$this->sum($g, self::TAX),
            ])
            ->sortBy([['hsn', 'asc'], ['rate', 'asc']])
            ->values();
    }

    private function invoiceRateCsv(string $name, Collection $rows, Carbon $from, Carbon $to): StreamedResponse
    {
        return $this->csv(
            $name.'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
            ['GSTIN', 'Party', 'Invoice No', 'Invoice Date', 'Invoice Value', 'Place Of Supply', 'Rate', 'Taxable Value', 'IGST', 'CGST', 'SGST'],
            $rows->map(fn ($r) => [
                $r['gstin'], $r['party'], $r['invoice_no'], $r['date'], $r['invoice_value'], $r['pos'] ? $r['pos'].'-'.$r['pos_name'] : '',
                $r['rate'], $r['taxable'], $r['igst'], $r['cgst'], $r['sgst'],
            ]),
        );
    }

    private function hsnCsv(string $name, Collection $rows, Carbon $from, Carbon $to): StreamedResponse
    {
        return $this->csv(
            $name.'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
            ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value', 'Rate', 'Taxable Value', 'IGST', 'CGST', 'SGST'],
            $rows->map(fn ($r) => [$r['hsn'], $r['description'], $r['unit'], $r['qty'], $r['value'], $r['rate'], $r['taxable'], $r['igst'], $r['cgst'], $r['sgst']]),
        );
    }
}
