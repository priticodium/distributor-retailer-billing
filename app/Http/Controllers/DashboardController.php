<?php

namespace App\Http\Controllers;

use App\Models\BankAccount;
use App\Models\Invoice;
use App\Models\Party;
use App\Models\Payment;
use App\Support\InvoiceStatus;
use Carbon\CarbonPeriod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $businessId = Auth::user()->business_id;

        // A platform Super Admin has no business, so no business dashboard.
        if (! $businessId) {
            return redirect()->route('users.index');
        }

        $period = in_array($request->query('period'), ['daily', 'weekly', 'monthly'], true)
            ? $request->query('period')
            : 'daily';

        return Inertia::render('Dashboard', [
            'stats' => $this->stats($businessId),
            ...$this->overview($businessId),
            'transactions' => $this->latestTransactions($businessId),
            'salesReport' => $this->salesReport($businessId, $period),
            'lastUpdated' => now()->format('d M Y | h:i A'),
        ]);
    }

    /**
     * Headline cards, status breakdowns and the "needs attention" list.
     */
    private function overview(int $businessId): array
    {
        $sales = InvoiceStatus::for($businessId, 'sales');
        $purchases = InvoiceStatus::for($businessId, 'purchase');

        $breakdown = fn ($invoices) => collect([
            InvoiceStatus::UNPAID => 'Unpaid',
            InvoiceStatus::PARTIAL => 'Partially Paid',
            InvoiceStatus::OVERDUE => 'Overdue',
            InvoiceStatus::PAID => 'Paid',
        ])->map(fn ($label, $status) => [
            'key' => $status,
            'label' => $label,
            'count' => $invoices->where('status', $status)->count(),
            'amount' => round($invoices->where('status', $status)->sum($status === InvoiceStatus::PAID ? 'total' : 'due'), 2),
        ])->values();

        $open = fn ($invoices) => $invoices->where('status', '!=', InvoiceStatus::PAID);

        [$monthStart, $monthEnd] = [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()];

        $billed = (float) Invoice::where('business_id', $businessId)->where('type', 'sales')
            ->whereDate('invoice_date', '>=', $monthStart)->whereDate('invoice_date', '<=', $monthEnd)->sum('total');
        $collected = (float) Payment::where('business_id', $businessId)->where('type', 'in')
            ->whereDate('payment_date', '>=', $monthStart)->whereDate('payment_date', '<=', $monthEnd)->sum('amount');

        $customers = Party::where('business_id', $businessId)->where('is_active', true)
            ->whereIn('party_type', ['customer', 'both'])->withBalance();
        $customerCounts = DB::query()->fromSub($customers, 'c')
            ->selectRaw('COUNT(*) as total, COALESCE(SUM(CASE WHEN balance > 0.004 THEN 1 ELSE 0 END), 0) as with_dues')
            ->first();

        $modes = Payment::where('business_id', $businessId)->where('type', 'in')
            ->groupBy('mode')->selectRaw('mode, COUNT(*) as count, SUM(amount) as amount')->get()->keyBy('mode');

        $today = now()->startOfDay();

        return [
            'cards' => [
                'awaiting_payment' => ['count' => $open($sales)->count(), 'total' => $sales->count(), 'amount' => round($open($sales)->sum('due'), 2)],
                'bills_to_pay' => ['count' => $open($purchases)->count(), 'total' => $purchases->count(), 'amount' => round($open($purchases)->sum('due'), 2)],
                'collected_this_month' => ['collected' => round($collected, 2), 'billed' => round($billed, 2), 'month' => now()->format('F')],
                'customers_with_dues' => ['count' => (int) $customerCounts->with_dues, 'total' => (int) $customerCounts->total],
            ],
            'salesStatus' => $breakdown($sales),
            'purchaseStatus' => $breakdown($purchases),
            'paymentModes' => collect(Payment::MODES)->map(fn ($mode) => [
                'key' => $mode,
                'count' => (int) ($modes[$mode]->count ?? 0),
                'amount' => round((float) ($modes[$mode]->amount ?? 0), 2),
            ])->values(),
            // Overdue first (oldest due date), then the rest by due date.
            'attention' => $open($sales)
                ->sortBy(fn ($i) => [$i['status'] === InvoiceStatus::OVERDUE ? 0 : 1, ($i['due_date'] ?? $i['invoice_date'])->timestamp])
                ->take(6)
                ->map(fn ($i) => [
                    'id' => $i['id'],
                    'invoice_no' => $i['invoice_no'],
                    'party_name' => $i['party_name'],
                    'due' => $i['due'],
                    'status' => $i['status'],
                    'due_date' => $i['due_date']?->format('d M Y'),
                    'days' => $i['due_date'] ? (int) $i['due_date']->diffInDays($today, false) : null,
                ])
                ->values(),
        ];
    }

    /**
     * @return array{to_collect: float, to_pay: float, cash_bank_balance: float}
     */
    private function stats(int $businessId): array
    {
        // Each party's running balance; positive ones are owed to us,
        // negative ones we owe.
        $balances = Party::where('business_id', $businessId)
            ->where('is_active', true)
            ->withBalance();

        $totals = DB::query()
            ->fromSub($balances, 'b')
            ->selectRaw('COALESCE(SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0) as to_collect')
            ->selectRaw('COALESCE(SUM(CASE WHEN balance < 0 THEN -balance ELSE 0 END), 0) as to_pay')
            ->first();

        $cashBank = DB::query()
            ->fromSub(BankAccount::where('business_id', $businessId)->withBalance(), 'a')
            ->sum('balance');

        return [
            'to_collect' => round((float) $totals->to_collect, 2),
            'to_pay' => round((float) $totals->to_pay, 2),
            'cash_bank_balance' => round((float) $cashBank, 2),
        ];
    }

    /**
     * Newest invoices and payments together, newest first.
     */
    private function latestTransactions(int $businessId, int $limit = 5): array
    {
        $invoices = Invoice::with('party:id,party_name')
            ->where('business_id', $businessId)
            ->orderByDesc('invoice_date')->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (Invoice $i) => [
                'key' => 'inv-'.$i->id,
                'sort' => $i->invoice_date->format('Y-m-d').' '.$i->created_at?->format('H:i:s'),
                'date' => $i->invoice_date->format('d M Y'),
                'type' => $i->type === 'sales' ? 'Sales Invoice' : 'Purchase Invoice',
                'txn_no' => $i->invoice_no,
                'party_name' => $i->party?->party_name,
                'amount' => (float) $i->total,
            ]);

        $payments = Payment::with('party:id,party_name')
            ->where('business_id', $businessId)
            ->orderByDesc('payment_date')->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (Payment $p) => [
                'key' => 'pay-'.$p->id,
                'sort' => $p->payment_date->format('Y-m-d').' '.$p->created_at?->format('H:i:s'),
                'date' => $p->payment_date->format('d M Y'),
                'type' => $p->type === 'in' ? 'Payment In' : 'Payment Out',
                'txn_no' => $p->payment_no,
                'party_name' => $p->party?->party_name,
                'amount' => (float) $p->amount,
            ]);

        return $invoices->concat($payments)
            ->sortByDesc('sort')
            ->take($limit)
            ->map(fn ($t) => collect($t)->except('sort')->all())
            ->values()
            ->all();
    }

    /**
     * Sales invoice totals for the last 7 days, weeks or months.
     */
    private function salesReport(int $businessId, string $period): array
    {
        $end = now()->startOfDay();

        [$start, $interval, $format, $bucket] = match ($period) {
            'weekly' => [$end->copy()->subWeeks(6)->startOfWeek(), '1 week', 'd M',
                fn (Carbon $d) => $d->copy()->startOfWeek()->format('Y-m-d')],
            'monthly' => [$end->copy()->subMonths(6)->startOfMonth(), '1 month', 'M Y',
                fn (Carbon $d) => $d->format('Y-m')],
            default => [$end->copy()->subDays(6), '1 day', 'd M',
                fn (Carbon $d) => $d->format('Y-m-d')],
        };

        $sales = Invoice::where('business_id', $businessId)
            ->where('type', 'sales')
            ->whereDate('invoice_date', '>=', $start->toDateString())
            ->whereDate('invoice_date', '<=', $end->toDateString())
            ->selectRaw('invoice_date, SUM(total) as total')
            ->groupBy('invoice_date')
            ->get()
            ->groupBy(fn ($row) => $bucket(Carbon::parse($row->invoice_date)))
            ->map(fn ($rows) => round((float) $rows->sum('total'), 2));

        $points = collect(CarbonPeriod::create($start, $interval, $end))
            ->map(fn (Carbon $date) => [
                'label' => $date->format($format),
                'amount' => $sales[$bucket($date)] ?? 0.0,
            ])
            ->values()
            ->all();

        return [
            'period' => $period,
            'from' => $start->format('d M Y'),
            'to' => $end->format('d M Y'),
            'points' => $points,
        ];
    }
}
