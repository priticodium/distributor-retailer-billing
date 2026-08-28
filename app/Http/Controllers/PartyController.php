<?php

namespace App\Http\Controllers;

use App\Models\Party;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PartyController extends Controller
{
    public function index(): Response
{
    $parties = Party::where('user_id', Auth::id())
        ->where('is_active', true)
        ->latest()
        ->paginate(20);

    return Inertia::render('Parties/Index', [
        'parties' => $parties,
    ]);
}    public function create(): Response
    {
        return Inertia::render('Parties/Create');
    }

    /**
     * Store a new party.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'party_name' => [
                'required',
                'string',
                'max:255',
            ],

            'mobile' => [
                'nullable',
                'string',
                'max:20',
            ],

            'email' => [
                'nullable',
                'email',
                'max:255',
            ],

            'opening_balance' => [
                'nullable',
                'numeric',
                'min:0',
            ],

            'opening_balance_type' => [
                'required',
                'in:to_collect,to_pay',
            ],

            'gstin' => [
                'nullable',
                'string',
                'size:15',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i',
            ],

            'pan_number' => [
                'nullable',
                'string',
                'size:10',
                'regex:/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i',
            ],

            'party_type' => [
                'required',
                'in:customer,supplier,both',
            ],

            'party_category' => [
                'nullable',
                'string',
                'max:100',
            ],

            'billing_address' => [
                'nullable',
                'string',
                'max:2000',
            ],

            'shipping_address' => [
                'nullable',
                'string',
                'max:2000',
            ],

            'credit_period' => [
                'nullable',
                'integer',
                'min:0',
                'max:3650',
            ],

            'credit_limit' => [
                'nullable',
                'numeric',
                'min:0',
            ],
        ], [
            'party_name.required' => 'Please enter party name.',

            'email.email' => 'Please enter a valid email address.',

            'gstin.size' => 'GSTIN must contain exactly 15 characters.',

            'gstin.regex' => 'Please enter a valid GSTIN.',

            'pan_number.size' => 'PAN must contain exactly 10 characters.',

            'pan_number.regex' => 'Please enter a valid PAN number.',
        ]);

        $validated['user_id'] = Auth::id();

        $validated['opening_balance'] =
            $validated['opening_balance'] ?? 0;

        $validated['credit_period'] =
            $validated['credit_period'] ?? 0;

        $validated['credit_limit'] =
            $validated['credit_limit'] ?? 0;

        Party::create($validated);

        return redirect()
            ->route('parties.create')
            ->with('success', 'Party created successfully.');
    }
}