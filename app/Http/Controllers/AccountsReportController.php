<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\BuildsReports;
use App\Models\BankAccount;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Party;
use App\Models\Payment;
use App\Models\Product;
use App\Support\InvoiceStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Accounting-style reports built from invoices, payments, bank accounts and
 * product stock: Profit & Loss, Balance Sheet, bill-wise profit, sales /
 * purchase summary, daybook and cash & bank.
 *
 * Stock is valued at each product's purchase price (selling price when no
 * purchase price is set). Stock on a past date is worked back from today's
 * stock using invoice lines picked from the product master.
 */
class AccountsReportController extends Controller
{
    use BuildsReports;

    // ── Profit & Loss ────────────────────────────────────────────────────

    public function profitLoss(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);

        $sums = fn (string $type) => Invoice::where('business_id', $businessId)->where('type', $type)
            ->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))
            ->selectRaw('COALESCE(SUM(subtotal), 0) as taxable, COALESCE(SUM(discount), 0) as discount, COUNT(*) as count')
            ->first();

        $sales = $sums('sales');
        $purchases = $sums('purchase');
        $openingStock = $this->stockValueAt($businessId, $from->copy()->subDay());
        $closingStock = $this->stockValueAt($businessId, $to);

        $gross = round((float) $sales->taxable + $closingStock - $openingStock - (float) $purchases->taxable, 2);
        $net = round($gross - (float) $sales->discount + (float) $purchases->discount, 2);

        $data = [
            'sales' => round((float) $sales->taxable, 2),
            'sales_count' => (int) $sales->count,
            'purchases' => round((float) $purchases->taxable, 2),
            'purchase_count' => (int) $purchases->count,
            'opening_stock' => $openingStock,
            'closing_stock' => $closingStock,
            'gross_profit' => $gross,
            'discount_allowed' => round((float) $sales->discount, 2),
            'discount_received' => round((float) $purchases->discount, 2),
            'net_profit' => $net,
        ];

        if ($this->wantsCsv($request)) {
            return $this->csv('profit-and-loss-'.$from->format('Ymd').'-'.$to->format('Ymd'), ['Particulars', 'Amount'], [
                ['Sales (taxable value)', $data['sales']],
                ['Less: Opening stock', -$data['opening_stock']],
                ['Less: Purchases (taxable value)', -$data['purchases']],
                ['Add: Closing stock', $data['closing_stock']],
                ['Gross Profit', $data['gross_profit']],
                ['Less: Discount allowed on sales bills', -$data['discount_allowed']],
                ['Add: Discount received on purchase bills', $data['discount_received']],
                [$net >= 0 ? 'Net Profit' : 'Net Loss', $data['net_profit']],
            ]);
        }

        return Inertia::render('Reports/ProfitLoss', [
            'data' => $data,
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Balance Sheet ────────────────────────────────────────────────────

    public function balanceSheet(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [, $asOf] = $this->range($request);
        $date = $asOf->toDateString();

        $accounts = $this->accountBalances($businessId, $asOf);
        $partyBalances = $this->partyBalances($businessId, $asOf);
        $debtors = round($partyBalances->filter(fn ($b) => $b > 0)->sum(), 2);
        $creditors = round(abs($partyBalances->filter(fn ($b) => $b < 0)->sum()), 2);
        $stock = $this->stockValueAt($businessId, $asOf);

        $gst = (float) Invoice::where('business_id', $businessId)->whereDate('invoice_date', '<=', $date)
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'sales' THEN tax_amount ELSE -tax_amount END), 0) as v")->value('v');
        $gst = round($gst, 2);

        $assets = collect([
            ...$accounts->map(fn ($a) => ['label' => $a['name'], 'group' => $a['type'] === 'cash' ? 'Cash in Hand' : 'Bank Accounts', 'amount' => $a['closing']]),
            ['label' => 'Sundry Debtors (customers to collect from)', 'group' => 'Current Assets', 'amount' => $debtors],
            ['label' => 'Closing Stock', 'group' => 'Current Assets', 'amount' => $stock],
            ...($gst < 0 ? [['label' => 'GST Input Credit', 'group' => 'Current Assets', 'amount' => abs($gst)]] : []),
        ])->values();

        $liabilities = collect([
            ['label' => 'Sundry Creditors (suppliers to pay)', 'group' => 'Current Liabilities', 'amount' => $creditors],
            ...($gst > 0 ? [['label' => 'GST Payable', 'group' => 'Duties & Taxes', 'amount' => $gst]] : []),
        ]);

        $totalAssets = round($assets->sum('amount'), 2);
        $capital = round($totalAssets - $liabilities->sum('amount'), 2);
        $liabilities->prepend(['label' => "Owner's Capital & Profit (balancing figure)", 'group' => 'Capital Account', 'amount' => $capital]);

        if ($this->wantsCsv($request)) {
            $rows = collect([['LIABILITIES', '', '']])
                ->merge($liabilities->map(fn ($l) => [$l['group'], $l['label'], $l['amount']]))
                ->push(['', 'Total', $totalAssets])
                ->push([])
                ->push(['ASSETS', '', ''])
                ->merge($assets->map(fn ($a) => [$a['group'], $a['label'], $a['amount']]))
                ->push(['', 'Total', $totalAssets]);

            return $this->csv('balance-sheet-'.$asOf->format('Ymd'), ['Group', 'Particulars', 'Amount'], $rows);
        }

        return Inertia::render('Reports/BalanceSheet', [
            'assets' => $assets,
            'liabilities' => $liabilities->values(),
            'total' => $totalAssets,
            'filters' => ['to' => $date],
            'meta' => $this->meta($request),
        ]);
    }

    // ── Bill-wise profit ─────────────────────────────────────────────────

    public function billProfit(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $costs = $this->costRates($businessId);

        $rows = Invoice::with(['party:id,party_name', 'items:id,invoice_id,product_id,quantity'])
            ->where('business_id', $businessId)
            ->where('type', 'sales')
            ->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))
            ->orderBy('invoice_date')
            ->orderBy('id')
            ->get()
            ->map(function (Invoice $i) use ($costs) {
                $cost = 0.0;
                $missing = 0;
                foreach ($i->items as $item) {
                    if ($item->product_id && isset($costs[$item->product_id])) {
                        $cost += (float) $item->quantity * $costs[$item->product_id];
                    } else {
                        $missing++;
                    }
                }
                $taxable = (float) $i->subtotal;
                $withTax = $taxable + (float) $i->tax_amount;
                // Bill discount is taken off the tax-inclusive total; only its pre-tax share reduces profit.
                $discount = $withTax > 0 ? round((float) $i->discount * $taxable / $withTax, 2) : 0.0;
                $profit = round($taxable - $discount - $cost, 2);

                return [
                    'id' => $i->id,
                    'invoice_no' => $i->invoice_no,
                    'date' => $i->invoice_date->format('d-m-Y'),
                    'party' => $i->party?->party_name,
                    'sale' => round($taxable - $discount, 2),
                    'cost' => round($cost, 2),
                    'profit' => $profit,
                    'margin' => $taxable - $discount > 0 ? round($profit * 100 / ($taxable - $discount), 1) : 0.0,
                    'missing_cost' => $missing,
                ];
            });

        $totals = $this->sum($rows, ['sale', 'cost', 'profit']);
        $totals['margin'] = $totals['sale'] > 0 ? round($totals['profit'] * 100 / $totals['sale'], 1) : 0.0;

        if ($this->wantsCsv($request)) {
            return $this->csv(
                'bill-wise-profit-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Invoice No', 'Date', 'Party', 'Sale (excl. GST)', 'Cost', 'Profit', 'Margin %', 'Lines Without Cost'],
                $rows->map(fn ($r) => [$r['invoice_no'], $r['date'], $r['party'], $r['sale'], $r['cost'], $r['profit'], $r['margin'], $r['missing_cost']]),
                ['Total', '', count($rows).' invoices', $totals['sale'], $totals['cost'], $totals['profit'], $totals['margin'], $rows->sum('missing_cost')],
            );
        }

        return Inertia::render('Reports/BillProfit', [
            'rows' => $rows,
            'totals' => $totals,
            'missing' => $rows->sum('missing_cost'),
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Sales / purchase summary (day or month wise) ─────────────────────

    public function summary(Request $request, string $type): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $group = $request->query('group') === 'month' ? 'month' : 'day';
        $statuses = InvoiceStatus::for($businessId, $type)->keyBy('id');

        $rows = Invoice::where('business_id', $businessId)
            ->where('type', $type)
            ->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))
            ->orderBy('invoice_date')
            ->get(['id', 'invoice_date', 'subtotal', 'tax_amount', 'discount', 'total'])
            ->groupBy(fn (Invoice $i) => $i->invoice_date->format($group === 'month' ? 'Y-m' : 'Y-m-d'))
            ->map(function (Collection $g, string $key) use ($group, $statuses) {
                $paid = $g->sum(fn ($i) => (float) ($statuses[$i->id]['paid'] ?? 0));
                $total = (float) $g->sum('total');

                return [
                    'key' => $key,
                    'label' => Carbon::parse($group === 'month' ? $key.'-01' : $key)->format($group === 'month' ? 'M Y' : 'd M Y, D'),
                    'count' => $g->count(),
                    'taxable' => round((float) $g->sum('subtotal'), 2),
                    'tax' => round((float) $g->sum('tax_amount'), 2),
                    'discount' => round((float) $g->sum('discount'), 2),
                    'total' => round($total, 2),
                    'paid' => round($paid, 2),
                    'due' => round($total - $paid, 2),
                ];
            })
            ->values();

        $totals = [...$this->sum($rows, ['taxable', 'tax', 'discount', 'total', 'paid', 'due']), 'count' => $rows->sum('count')];
        $title = $type === 'sales' ? 'Sales Summary' : 'Purchase Summary';

        if ($this->wantsCsv($request)) {
            return $this->csv(
                str($title)->slug().'-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                [$group === 'month' ? 'Month' : 'Date', 'Invoices', 'Taxable', 'GST', 'Discount', 'Total', $type === 'sales' ? 'Received' : 'Paid', 'Due'],
                $rows->map(fn ($r) => [$r['label'], $r['count'], $r['taxable'], $r['tax'], $r['discount'], $r['total'], $r['paid'], $r['due']]),
                ['Total', $totals['count'], $totals['taxable'], $totals['tax'], $totals['discount'], $totals['total'], $totals['paid'], $totals['due']],
            );
        }

        return Inertia::render('Reports/Summary', [
            'type' => $type,
            'title' => $title,
            'rows' => $rows,
            'totals' => $totals,
            'filters' => [...$this->rangeFilters($from, $to), 'group' => $group],
            'meta' => $this->meta($request),
        ]);
    }

    // ── Daybook ──────────────────────────────────────────────────────────

    public function daybook(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        // A daybook is about one day unless a range is asked for.
        if (! $request->query('from') && ! $request->query('to')) {
            $request->query->set('from', now()->toDateString());
        }
        [$from, $to] = $this->range($request);

        $invoices = Invoice::with('party:id,party_name')->where('business_id', $businessId)
            ->tap(fn ($q) => $this->between($q, 'invoice_date', $from, $to))
            ->get()
            ->map(fn (Invoice $i) => [
                'key' => 'i'.$i->id, 'sort_date' => $i->invoice_date->toDateString(), 'sort_time' => (string) $i->created_at,
                'date' => $i->invoice_date->format('d-m-Y'),
                'type' => $i->type === 'sales' ? 'Sale' : 'Purchase',
                'number' => $i->invoice_no,
                'party' => $i->party?->party_name,
                'link' => "/invoices/{$i->id}",
                'amount' => (float) $i->total,
                'in' => 0.0,
                'out' => 0.0,
            ]);

        $payments = Payment::with(['party:id,party_name', 'bankAccount:id,name'])->where('business_id', $businessId)
            ->tap(fn ($q) => $this->between($q, 'payment_date', $from, $to))
            ->get()
            ->map(fn (Payment $p) => [
                'key' => 'p'.$p->id, 'sort_date' => $p->payment_date->toDateString(), 'sort_time' => (string) $p->created_at,
                'date' => $p->payment_date->format('d-m-Y'),
                'type' => ($p->type === 'in' ? 'Payment In' : 'Payment Out').' · '.(ReportController::MODES[$p->mode] ?? $p->mode),
                'number' => $p->payment_no,
                'party' => $p->party?->party_name,
                'link' => null,
                'amount' => (float) $p->amount,
                'in' => $p->type === 'in' ? (float) $p->amount : 0.0,
                'out' => $p->type === 'out' ? (float) $p->amount : 0.0,
            ]);

        $rows = $invoices->concat($payments)->sortBy([['sort_date', 'asc'], ['sort_time', 'asc']])->values()
            ->map(fn ($r) => collect($r)->except(['sort_date', 'sort_time'])->all());

        $totals = [
            'sales' => round($rows->where('type', 'Sale')->sum('amount'), 2),
            'purchases' => round($rows->where('type', 'Purchase')->sum('amount'), 2),
            'in' => round($rows->sum('in'), 2),
            'out' => round($rows->sum('out'), 2),
        ];

        if ($this->wantsCsv($request)) {
            return $this->csv(
                'daybook-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Date', 'Type', 'Number', 'Party', 'Amount', 'Money In', 'Money Out'],
                $rows->map(fn ($r) => [$r['date'], $r['type'], $r['number'], $r['party'], $r['amount'], $r['in'] ?: '', $r['out'] ?: '']),
                ['Total', '', count($rows).' entries', '', '', $totals['in'], $totals['out']],
            );
        }

        return Inertia::render('Reports/Daybook', [
            'rows' => $rows,
            'totals' => $totals,
            'filters' => $this->rangeFilters($from, $to),
            'meta' => $this->meta($request),
        ]);
    }

    // ── Cash & bank ──────────────────────────────────────────────────────

    public function cashBank(Request $request): Response|StreamedResponse
    {
        $businessId = $request->user()->business_id;
        [$from, $to] = $this->range($request);
        $accountId = $request->integer('account') ?: null;

        $opening = $this->accountBalances($businessId, $from->copy()->subDay())->keyBy('id');
        $closing = $this->accountBalances($businessId, $to)->keyBy('id');

        $accounts = $closing->map(fn ($a) => [
            'id' => $a['id'],
            'name' => $a['name'],
            'type' => $a['type'],
            'opening' => $opening[$a['id']]['closing'] ?? 0.0,
            'closing' => $a['closing'],
        ])->values();

        $payments = Payment::with(['party:id,party_name', 'bankAccount:id,name'])
            ->where('business_id', $businessId)
            ->tap(fn ($q) => $this->between($q, 'payment_date', $from, $to))
            ->when($accountId, fn ($q, $id) => $q->where('bank_account_id', $id))
            ->orderBy('payment_date')
            ->orderBy('id')
            ->get();

        $flows = $payments->groupBy('bank_account_id');
        $accounts = $accounts->map(fn ($a) => [
            ...$a,
            'in' => round((float) ($flows[$a['id']] ?? collect())->where('type', 'in')->sum('amount'), 2),
            'out' => round((float) ($flows[$a['id']] ?? collect())->where('type', 'out')->sum('amount'), 2),
        ]);

        $balance = $accountId ? ($opening[$accountId]['closing'] ?? 0.0) : null;
        $rows = $payments->map(function (Payment $p) use (&$balance) {
            $in = $p->type === 'in' ? (float) $p->amount : 0.0;
            $out = $p->type === 'out' ? (float) $p->amount : 0.0;
            if ($balance !== null) {
                $balance = round($balance + $in - $out, 2);
            }

            return [
                'id' => $p->id,
                'date' => $p->payment_date->format('d-m-Y'),
                'number' => $p->payment_no,
                'party' => $p->party?->party_name,
                'account' => $p->bankAccount?->name,
                'mode' => ReportController::MODES[$p->mode] ?? $p->mode,
                'in' => $in,
                'out' => $out,
                'balance' => $balance,
            ];
        });

        $shown = $accountId ? $accounts->where('id', $accountId) : $accounts;
        $totals = $this->sum($shown, ['opening', 'in', 'out', 'closing']);

        if ($this->wantsCsv($request)) {
            return $this->csv(
                'cash-and-bank-'.$from->format('Ymd').'-'.$to->format('Ymd'),
                ['Date', 'Payment No', 'Party', 'Account', 'Mode', 'Money In', 'Money Out', 'Balance'],
                $rows->map(fn ($r) => [$r['date'], $r['number'], $r['party'], $r['account'], $r['mode'], $r['in'] ?: '', $r['out'] ?: '', $r['balance'] ?? '']),
                ['Total', '', '', '', '', $totals['in'], $totals['out'], $accountId ? $totals['closing'] : ''],
            );
        }

        return Inertia::render('Reports/CashBank', [
            'accounts' => $accounts,
            'rows' => $rows,
            'totals' => $totals,
            'filters' => [...$this->rangeFilters($from, $to), 'account' => $accountId],
            'meta' => $this->meta($request),
        ]);
    }

    // ── Building blocks ──────────────────────────────────────────────────

    /** @return array<int, float> product id → cost per unit */
    private function costRates(int $businessId): array
    {
        return Product::forBusiness($businessId)->get(['id', 'price', 'purchase_price'])
            ->mapWithKeys(fn (Product $p) => [$p->id => (float) ($p->purchase_price ?: $p->price)])
            ->all();
    }

    /**
     * Stock value at the end of $date: today's stock, minus what was bought
     * after that day, plus what was sold after it, valued at cost.
     */
    private function stockValueAt(int $businessId, Carbon $date): float
    {
        $after = InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoices.business_id', $businessId)
            ->whereNotNull('invoice_items.product_id')
            ->whereDate('invoices.invoice_date', '>', $date->toDateString())
            ->groupBy('invoice_items.product_id')
            ->selectRaw("invoice_items.product_id, SUM(CASE WHEN invoices.type = 'sales' THEN invoice_items.quantity ELSE -invoice_items.quantity END) as qty")
            ->pluck('qty', 'product_id');

        return round(Product::forBusiness($businessId)->get(['id', 'stock', 'price', 'purchase_price'])
            ->sum(fn (Product $p) => max(0, (float) $p->stock + (float) ($after[$p->id] ?? 0)) * (float) ($p->purchase_price ?: $p->price)), 2);
    }

    /** Each cash / bank account's balance at the end of $date. */
    private function accountBalances(int $businessId, Carbon $date): Collection
    {
        $net = Payment::where('business_id', $businessId)->whereDate('payment_date', '<=', $date->toDateString())
            ->groupBy('bank_account_id')
            ->selectRaw("bank_account_id, SUM(CASE WHEN type = 'in' THEN amount ELSE -amount END) as v")
            ->pluck('v', 'bank_account_id');

        return BankAccount::where('business_id', $businessId)->orderByRaw("CASE WHEN type = 'cash' THEN 0 ELSE 1 END")->orderBy('name')
            ->get(['id', 'name', 'type', 'opening_balance'])
            ->map(fn (BankAccount $a) => [
                'id' => $a->id,
                'name' => $a->name,
                'type' => $a->type,
                'closing' => round((float) $a->opening_balance + (float) ($net[$a->id] ?? 0), 2),
            ]);
    }

    /** Signed balance per party at the end of $date (positive = party owes us). */
    private function partyBalances(int $businessId, Carbon $date): Collection
    {
        $d = $date->toDateString();
        $invoices = Invoice::where('business_id', $businessId)->whereDate('invoice_date', '<=', $d)->groupBy('party_id')
            ->selectRaw("party_id, SUM(CASE WHEN type = 'sales' THEN total ELSE -total END) as v")->pluck('v', 'party_id');
        $payments = Payment::where('business_id', $businessId)->whereDate('payment_date', '<=', $d)->groupBy('party_id')
            ->selectRaw("party_id, SUM(CASE WHEN type = 'out' THEN amount ELSE -amount END) as v")->pluck('v', 'party_id');

        return Party::where('business_id', $businessId)->get(['id', 'opening_balance', 'opening_balance_type'])
            ->mapWithKeys(fn (Party $p) => [$p->id => round(
                ($p->opening_balance_type === 'to_collect' ? 1 : -1) * (float) $p->opening_balance
                + (float) ($invoices[$p->id] ?? 0) + (float) ($payments[$p->id] ?? 0),
                2,
            )]);
    }
}
