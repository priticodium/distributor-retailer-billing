<?php

namespace App\Http\Controllers;

use App\Models\BankAccount;
use App\Models\Payment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class BankAccountController extends Controller
{
    public function index(): Response
    {
        $businessId = Auth::user()->business_id;

        BankAccount::cashFor($businessId);

        $accounts = BankAccount::where('business_id', $businessId)
            ->withBalance()
            ->orderByRaw("type = 'cash' desc")
            ->orderBy('name')
            ->get()
            ->map(fn (BankAccount $account) => [
                'id' => $account->id,
                'name' => $account->name,
                'type' => $account->type,
                'bank_name' => $account->bank_name,
                'account_number' => $account->account_number
                    ? '•••• '.substr($account->account_number, -4)
                    : null,
                'ifsc' => $account->ifsc,
                'opening_balance' => (float) $account->opening_balance,
                'balance' => round((float) $account->balance, 2),
            ]);

        $recent = Payment::with(['party:id,party_name', 'bankAccount:id,name'])
            ->where('business_id', $businessId)
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->limit(15)
            ->get()
            ->map(fn (Payment $payment) => [
                'id' => $payment->id,
                'date' => $payment->payment_date->format('d M Y'),
                'type' => $payment->type,
                'payment_no' => $payment->payment_no,
                'party_name' => $payment->party?->party_name,
                'account_name' => $payment->bankAccount?->name,
                'amount' => (float) $payment->amount,
            ]);

        return Inertia::render('CashBank/Index', [
            'accounts' => $accounts,
            'total' => round($accounts->sum('balance'), 2),
            'recent' => $recent,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'regex:/^[0-9]{6,18}$/'],
            'ifsc' => ['nullable', 'string', 'regex:/^[A-Z]{4}0[A-Z0-9]{6}$/i'],
            'opening_balance' => ['nullable', 'numeric'],
        ], [
            'account_number.regex' => 'Account number must be 6–18 digits.',
            'ifsc.regex' => 'Please enter a valid IFSC code.',
        ]);

        BankAccount::create([
            ...$validated,
            'ifsc' => isset($validated['ifsc']) ? strtoupper($validated['ifsc']) : null,
            'opening_balance' => $validated['opening_balance'] ?? 0,
            'business_id' => Auth::user()->business_id,
            'user_id' => Auth::id(),
            'type' => 'bank',
        ]);

        return redirect()
            ->route('cash-bank.index')
            ->with('success', 'Bank account added.');
    }
}
