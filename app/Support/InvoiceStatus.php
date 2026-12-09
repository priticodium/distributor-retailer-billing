<?php

namespace App\Support;

use App\Models\Invoice;
use App\Models\Party;
use App\Models\Payment;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Works out whether each invoice is paid. Payments aren't linked to a
 * specific invoice, so each party's payments (plus any opening balance in
 * their favour) are applied to their opening balance first and then to
 * their invoices oldest-first.
 */
class InvoiceStatus
{
    public const PAID = 'paid';

    public const PARTIAL = 'partial';

    public const UNPAID = 'unpaid';

    public const OVERDUE = 'overdue';

    /**
     * @param  string  $type  "sales" (settled by payments in) or "purchase" (payments out)
     * @return Collection<int, array{id: int, invoice_no: string, party_id: int, party_name: ?string, invoice_date: Carbon, due_date: ?Carbon, total: float, paid: float, due: float, status: string}>
     */
    public static function for(int $businessId, string $type): Collection
    {
        $paymentType = $type === 'sales' ? 'in' : 'out';
        $openingType = $type === 'sales' ? 'to_collect' : 'to_pay';

        $credit = Payment::where('business_id', $businessId)
            ->where('type', $paymentType)
            ->groupBy('party_id')
            ->selectRaw('party_id, SUM(amount) as total')
            ->pluck('total', 'party_id')
            ->map(fn ($v) => (float) $v);

        // An opening balance in the same direction is the oldest debt. One in
        // the opposite direction (e.g. a customer's advance) is credit that
        // settles their invoices, as it nets off in the party's balance.
        Party::where('business_id', $businessId)
            ->where('opening_balance', '>', 0)
            ->get(['id', 'opening_balance', 'opening_balance_type'])
            ->each(function (Party $p) use ($credit, $openingType) {
                $credit[$p->id] = $p->opening_balance_type === $openingType
                    ? max(0, ($credit[$p->id] ?? 0) - (float) $p->opening_balance)
                    : ($credit[$p->id] ?? 0) + (float) $p->opening_balance;
            });

        $today = now()->startOfDay();

        return Invoice::with('party:id,party_name')
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->orderBy('invoice_date')
            ->orderBy('id')
            ->get(['id', 'invoice_no', 'party_id', 'invoice_date', 'due_date', 'total'])
            ->map(function (Invoice $invoice) use ($credit, $today) {
                $total = (float) $invoice->total;
                $paid = round(min($total, $credit[$invoice->party_id] ?? 0), 2);
                $credit[$invoice->party_id] = ($credit[$invoice->party_id] ?? 0) - $paid;
                $due = round($total - $paid, 2);

                $status = match (true) {
                    $due <= 0.004 => self::PAID,
                    $invoice->due_date && $invoice->due_date->lt($today) => self::OVERDUE,
                    $paid > 0 => self::PARTIAL,
                    default => self::UNPAID,
                };

                return [
                    'id' => $invoice->id,
                    'invoice_no' => $invoice->invoice_no,
                    'party_id' => $invoice->party_id,
                    'party_name' => $invoice->party?->party_name,
                    'invoice_date' => $invoice->invoice_date,
                    'due_date' => $invoice->due_date,
                    'total' => $total,
                    'paid' => $paid,
                    'due' => max(0, $due),
                    'status' => $status,
                ];
            });
    }
}
