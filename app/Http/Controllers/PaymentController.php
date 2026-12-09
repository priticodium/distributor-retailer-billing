<?php

namespace App\Http\Controllers;

use App\Models\BankAccount;
use App\Models\Business;
use App\Models\Party;
use App\Models\Payment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(Request $request, string $type): Response
    {
        $businessId = Auth::user()->business_id;

        $search = trim((string) $request->query('search', ''));

        $payments = Payment::with(['party:id,party_name', 'bankAccount:id,name'])
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($q) use ($search) {
                    $q->where('payment_no', 'like', "%{$search}%")
                        ->orWhereHas('party', fn ($p) => $p->where('party_name', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Payment $payment) => [
                'id' => $payment->id,
                'payment_no' => $payment->payment_no,
                'payment_date' => $payment->payment_date->format('d M Y'),
                'party_name' => $payment->party?->party_name,
                'account_name' => $payment->bankAccount?->name,
                'mode' => $payment->mode,
                'amount' => (float) $payment->amount,
            ]);

        $summary = Payment::where('business_id', $businessId)
            ->where('type', $type)
            ->selectRaw('COUNT(*) as count, COALESCE(SUM(amount), 0) as total')
            ->first();

        return Inertia::render('Payments/Index', [
            'type' => $type,
            'payments' => $payments,
            'filters' => ['search' => $search],
            'summary' => [
                'count' => (int) $summary->count,
                'total' => (float) $summary->total,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $type = $request->query('type') === 'out' ? 'out' : 'in';
        $businessId = $this->business()->id;

        BankAccount::cashFor($businessId);

        $parties = Party::where('business_id', $businessId)
            ->where('is_active', true)
            ->withBalance()
            ->orderBy('party_name')
            ->get()
            ->map(fn (Party $party) => [
                'id' => $party->id,
                'party_name' => $party->party_name,
                'balance' => round((float) $party->balance, 2),
            ]);

        return Inertia::render('Payments/Create', [
            'type' => $type,
            'parties' => $parties,
            'accounts' => BankAccount::where('business_id', $businessId)
                ->where('is_active', true)
                ->orderByRaw("type = 'cash' desc")
                ->orderBy('name')
                ->get(['id', 'name', 'type']),
            'modes' => $modes = Auth::user()->business->enabledPaymentModes(),
            'defaultMode' => in_array(Auth::user()->business->default_payment_mode, $modes, true)
                ? Auth::user()->business->default_payment_mode
                : $modes[0],
            'defaultBankAccountId' => Auth::user()->business->default_bank_account_id,
            'nextNumber' => Payment::nextNumber($businessId, $type),
            'today' => now()->toDateString(),
            'selectedPartyId' => $request->integer('party_id') ?: null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $business = $this->business();
        $businessId = $business->id;

        $validated = $request->validate([
            'type' => ['required', 'in:in,out'],
            'party_id' => [
                'required',
                Rule::exists('parties', 'id')->where('business_id', $businessId),
            ],
            'bank_account_id' => [
                'required',
                Rule::exists('bank_accounts', 'id')->where('business_id', $businessId),
            ],
            // Numbered from the series when saved.
            'payment_date' => ['required', 'date', $business->dateRule()],
            'amount' => ['required', 'numeric', 'gt:0', 'max:9999999999999'],
            'mode' => ['required', Rule::in($business->enabledPaymentModes())],
            'reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ], [
            'party_id.required' => 'Please select a party.',
            'bank_account_id.required' => 'Please select an account.',
            'mode.in' => 'This payment method is turned off in Payment Settings.',
            'amount.gt' => 'Amount must be more than 0.',
        ]);

        $payment = DB::transaction(function () use ($validated, $businessId) {
            Business::whereKey($businessId)->lockForUpdate()->first();

            return Payment::create([
                ...$validated,
                'payment_no' => Payment::nextNumber($businessId, $validated['type'], Carbon::parse($validated['payment_date'])),
                'business_id' => $businessId,
                'user_id' => Auth::id(),
            ]);
        });

        return redirect()
            ->route($validated['type'] === 'in' ? 'payments-in.index' : 'payments-out.index')
            ->with('success', "Payment {$payment->payment_no} saved.");
    }

    /**
     * The signed-in user's business. Payments belong to a business, so an
     * account without one (a platform Super Admin) cannot record them.
     */
    private function business(): Business
    {
        $business = Auth::user()->business;
        abort_unless($business, 403, 'Payments belong to a business. Sign in with a business account to record one.');

        return $business;
    }
}
