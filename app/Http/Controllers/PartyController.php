<?php

namespace App\Http\Controllers;

use App\Models\Party;
use App\Support\GstinLookup;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PartyController extends Controller
{
    public function index(): Response
    {
        $parties = Party::where('business_id', Auth::user()->business_id)
            ->where('is_active', true)
            ->withBalance()
            ->latest()
            ->paginate(20);

        return Inertia::render('Parties/Index', [
            'parties' => $parties,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Parties/Create');
    }

    /**
     * Store a new party.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate(self::rules(), self::messages());

        $party = Party::create(self::prepare($validated));

        // "Save & New" stays on a fresh form; plain "Save" goes to the list,
        // so a second click can't create the same party twice.
        return redirect()
            ->route($request->boolean('and_new') ? 'parties.create' : 'parties.index')
            ->with('success', "Party {$party->party_name} created successfully.");
    }

    /**
     * Validation rules shared by the form and the bulk upload.
     *
     * @return array<string, array<int, mixed>>
     */
    /**
     * Party details for a GSTIN, for the "Get Details" button.
     */
    public function gstinDetails(string $gstin): JsonResponse
    {
        $result = GstinLookup::find($gstin);

        return response()->json($result, $result['ok'] ? 200 : 422);
    }

    public static function rules(): array
    {
        return [
            'party_name' => ['required', 'string', 'max:255'],
            'mobile' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255'],
            'opening_balance' => ['nullable', 'numeric', 'min:0'],
            'opening_balance_type' => ['required', 'in:to_collect,to_pay'],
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
            'party_type' => ['required', 'in:customer,supplier,both'],
            'party_category' => ['nullable', 'string', 'max:100'],
            'billing_address' => ['nullable', 'string', 'max:2000'],
            'shipping_address' => ['nullable', 'string', 'max:2000'],
            'credit_period' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'credit_limit' => ['nullable', 'numeric', 'min:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function messages(): array
    {
        return [
            'party_name.required' => 'Please enter party name.',
            'email.email' => 'Please enter a valid email address.',
            'gstin.size' => 'GSTIN must contain exactly 15 characters.',
            'gstin.regex' => 'Please enter a valid GSTIN.',
            'pan_number.size' => 'PAN must contain exactly 10 characters.',
            'pan_number.regex' => 'Please enter a valid PAN number.',
        ];
    }

    /**
     * Fill defaults on validated data before saving.
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    public static function prepare(array $validated): array
    {
        return [
            ...$validated,
            'business_id' => Auth::user()->business_id,
            'user_id' => Auth::id(),
            'gstin' => isset($validated['gstin']) ? strtoupper($validated['gstin']) : null,
            'pan_number' => isset($validated['pan_number']) ? strtoupper($validated['pan_number']) : null,
            'opening_balance' => $validated['opening_balance'] ?? 0,
            'credit_period' => $validated['credit_period'] ?? 0,
            'credit_limit' => $validated['credit_limit'] ?? 0,
        ];
    }
}
