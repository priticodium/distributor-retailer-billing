<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\LogsChanges;
use App\Models\ActivityLog;
use App\Models\BankAccount;
use App\Models\Business;
use App\Models\BusinessLogo;
use App\Models\DocumentSeries;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Business Profile, GST, Financial Year, Invoice and Payment settings.
 * Each section saves only its own fields and logs what changed.
 */
class SettingsController extends Controller
{
    use LogsChanges;

    public const GSTIN_PATTERN = '/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/';

    public const PAN_PATTERN = '/^[A-Z]{5}[0-9]{4}[A-Z]$/';

    // ── Business Profile ─────────────────────────────────────────────────

    public function profile(Request $request): Response
    {
        $b = $this->business($request);

        return $this->render('Settings/Profile', [
            'profile' => [
                ...$b->only(['name', 'legal_name', 'gstin', 'pan', 'address', 'city', 'state_code', 'pincode', 'email', 'mobile', 'website']),
                'logo_url' => $b->logoUrl(),
            ],
            'states' => $this->states(),
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $b = $this->business($request);

        $request->merge([
            'gstin' => $request->filled('gstin') ? Str::upper(trim($request->input('gstin'))) : null,
            'pan' => $request->filled('pan') ? Str::upper(trim($request->input('pan'))) : null,
            'mobile' => $request->filled('mobile') ? preg_replace('/\D+/', '', $request->input('mobile')) : null,
        ]);

        $validated = ValidatorFactory::make($request->all(), [
            'name' => ['required', 'string', 'max:255'],
            'legal_name' => ['nullable', 'string', 'max:255'],
            'gstin' => ['nullable', 'regex:'.self::GSTIN_PATTERN],
            'pan' => ['nullable', 'regex:'.self::PAN_PATTERN],
            'address' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state_code' => ['nullable', Rule::in(array_keys(config('gst.states')))],
            'pincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'mobile' => ['nullable', 'digits_between:10,15'],
            'website' => ['nullable', 'url', 'max:255'],
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024', 'dimensions:max_width=2000,max_height=2000'],
            'remove_logo' => ['boolean'],
        ], [
            'gstin.regex' => 'Enter a valid 15-character GSTIN, e.g. 27ABCDE1234F1Z5.',
            'pan.regex' => 'Enter a valid PAN, e.g. ABCDE1234F.',
            'pincode.regex' => 'Enter a valid 6-digit PIN code.',
            'logo.max' => 'The logo must be 1 MB or smaller.',
        ])->after(function (Validator $v) use ($request) {
            $gstin = $request->input('gstin');
            if (! $gstin || $v->errors()->has('gstin')) {
                return;
            }
            // A GSTIN starts with the state code and embeds the PAN.
            if ($request->filled('state_code') && substr($gstin, 0, 2) !== $request->input('state_code')) {
                $v->errors()->add('gstin', 'The GSTIN does not match the selected state (it should start with '.$request->input('state_code').').');
            }
            if ($request->filled('pan') && substr($gstin, 2, 10) !== $request->input('pan')) {
                $v->errors()->add('pan', 'The PAN does not match the one inside the GSTIN.');
            }
        })->validate();

        $b->fill(collect($validated)->except(['logo', 'remove_logo'])->all());

        if ($request->hasFile('logo') || $request->boolean('remove_logo')) {
            $old = $b->logo_path;

            // Kept in the database, not on disk, so it survives on hosts
            // without a persistent disk (Vercel, Render).
            if ($request->hasFile('logo')) {
                $file = $request->file('logo');
                $bytes = $file->get();
                BusinessLogo::updateOrCreate(
                    ['business_id' => $b->id],
                    ['mime' => $file->getMimeType(), 'data' => base64_encode($bytes)],
                );
                $b->logo_path = Business::DB_LOGO_PREFIX.substr(sha1($bytes), 0, 16);
            } else {
                BusinessLogo::whereKey($b->id)->delete();
                $b->logo_path = null;
            }

            // A logo from before the move to the database is still a file.
            if ($old && ! str_starts_with($old, Business::DB_LOGO_PREFIX)) {
                Storage::disk('public')->delete($old);
            }
        }

        $this->saveAndLog($b, 'settings_updated', 'Updated business profile');

        return back()->with('success', 'Business profile saved.');
    }

    // ── GST Configuration ────────────────────────────────────────────────

    public function gst(Request $request): Response
    {
        $b = $this->business($request);

        return $this->render('Settings/Gst', [
            'gst' => [
                ...$b->only(['gst_registered', 'gst_scheme', 'default_tax_rate', 'price_mode', 'gstin', 'state_code']),
                'state' => $b->stateName(),
            ],
            'schemes' => config('gst.schemes'),
            'rates' => config('gst.rates'),
        ]);
    }

    public function updateGst(Request $request): RedirectResponse
    {
        $b = $this->business($request);

        $validated = $request->validate([
            'gst_registered' => ['required', 'boolean'],
            'gst_scheme' => ['required', Rule::in(array_keys(config('gst.schemes')))],
            'default_tax_rate' => ['required', 'numeric', Rule::in(config('gst.rates'))],
            'price_mode' => ['required', 'in:exclusive,inclusive'],
        ]);

        if ($validated['gst_registered'] && (! $b->gstin || ! $b->state_code)) {
            return back()->withErrors([
                'gst_registered' => 'Add your GSTIN and state in Business Profile before turning on GST.',
            ]);
        }

        $b->fill($validated);
        $this->saveAndLog($b, 'settings_updated', 'Updated GST settings');

        return back()->with('success', 'GST settings saved.');
    }

    // ── Financial Year ───────────────────────────────────────────────────

    public function financialYear(Request $request): Response
    {
        $b = $this->business($request);
        [$start, $end] = $b->financialYear();

        return $this->render('Settings/FinancialYear', [
            'settings' => [
                'fy_start_month' => $b->fy_start_month,
                'books_start_date' => $b->books_start_date?->toDateString(),
                'lock_date' => $b->lock_date?->toDateString(),
            ],
            'current' => [
                'label' => $b->financialYearLabel(),
                'start' => $start->format('d M Y'),
                'end' => $end->format('d M Y'),
            ],
            'hasInvoices' => Invoice::where('business_id', $b->id)->exists(),
        ]);
    }

    public function updateFinancialYear(Request $request): RedirectResponse
    {
        $b = $this->business($request);

        $validated = $request->validate([
            'fy_start_month' => ['required', 'integer', 'between:1,12'],
            'books_start_date' => ['nullable', 'date'],
            'lock_date' => ['nullable', 'date', 'after_or_equal:books_start_date', 'before:tomorrow'],
        ], [
            'lock_date.before' => 'The lock date cannot be in the future.',
            'lock_date.after_or_equal' => 'The lock date must be on or after the books start date.',
        ]);

        $b->fill($validated);
        $this->saveAndLog($b, 'settings_updated', 'Updated financial year settings');

        return back()->with('success', 'Financial year settings saved.');
    }

    // ── Invoice Settings ─────────────────────────────────────────────────

    public function invoice(Request $request): Response
    {
        $b = $this->business($request);

        return $this->render('Settings/Invoice', [
            'series' => collect(DocumentSeries::DOCUMENTS)->map(function ($label, $document) use ($b) {
                $s = $b->seriesFor($document);

                return [
                    'document' => $document,
                    'label' => $label,
                    'prefix' => $s->prefix,
                    'separator' => $s->separator ?? '',
                    'include_year' => $s->include_year,
                    'padding' => $s->padding,
                    'start_number' => $s->start_number,
                ];
            })->values(),
            'yearLabel' => $b->financialYearLabel(),
            'nextNumbers' => [
                'sales' => Invoice::nextNumber($b->id, 'sales'),
                'purchase' => Invoice::nextNumber($b->id, 'purchase'),
                'payment_in' => Payment::nextNumber($b->id, 'in'),
                'payment_out' => Payment::nextNumber($b->id, 'out'),
            ],
            'settings' => $b->only(['default_due_days', 'invoice_terms', 'invoice_footer', 'signatory_label', 'show_bank_on_invoice', 'invoice_bank_account_id']),
            'bankAccounts' => $this->bankAccounts($b, bankOnly: true),
        ]);
    }

    public function updateInvoice(Request $request): RedirectResponse
    {
        $b = $this->business($request);

        $validated = $request->validate([
            'series' => ['required', 'array'],
            'series.*.document' => ['required', Rule::in(array_keys(DocumentSeries::DOCUMENTS)), 'distinct'],
            'series.*.prefix' => ['required', 'string', 'max:20', 'regex:/^[A-Za-z0-9-]+$/'],
            'series.*.separator' => ['nullable', 'in:/,-,_'],
            'series.*.include_year' => ['required', 'boolean'],
            'series.*.padding' => ['required', 'integer', 'between:0,8'],
            'series.*.start_number' => ['required', 'integer', 'between:1,99999999'],
            'default_due_days' => ['required', 'integer', 'between:0,365'],
            'invoice_terms' => ['nullable', 'string', 'max:3000'],
            'invoice_footer' => ['nullable', 'string', 'max:500'],
            'signatory_label' => ['required', 'string', 'max:100'],
            'show_bank_on_invoice' => ['required', 'boolean'],
            'invoice_bank_account_id' => [
                'nullable',
                Rule::exists('bank_accounts', 'id')->where('business_id', $b->id)->where('type', 'bank'),
            ],
        ], [
            'series.*.prefix.required' => 'Enter a prefix.',
            'series.*.prefix.regex' => 'Use letters, numbers and hyphens only.',
        ]);

        DB::transaction(function () use ($b, $validated) {
            foreach ($validated['series'] as $row) {
                $series = $b->seriesFor($row['document']);
                $series->fill([
                    'prefix' => Str::upper($row['prefix']),
                    'separator' => $row['separator'] ?? '',
                    'include_year' => $row['include_year'],
                    'padding' => $row['padding'],
                    'start_number' => $row['start_number'],
                ]);
                $this->saveAndLog($series, 'settings_updated', 'Updated '.DocumentSeries::DOCUMENTS[$row['document']].' numbering', $b);
            }

            $b->fill(collect($validated)->except('series')->all());
            $this->saveAndLog($b, 'settings_updated', 'Updated invoice settings');
        });

        return back()->with('success', 'Invoice settings saved.');
    }

    // ── Payment Settings ─────────────────────────────────────────────────

    public function payment(Request $request): Response
    {
        $b = $this->business($request);

        return $this->render('Settings/Payment', [
            'settings' => [
                'payment_modes' => $b->enabledPaymentModes(),
                'default_payment_mode' => $b->default_payment_mode,
                'default_bank_account_id' => $b->default_bank_account_id,
                'upi_id' => $b->upi_id,
            ],
            'modes' => Payment::MODES,
            'bankAccounts' => $this->bankAccounts($b),
        ]);
    }

    public function updatePayment(Request $request): RedirectResponse
    {
        $b = $this->business($request);

        $validated = $request->validate([
            'payment_modes' => ['required', 'array', 'min:1'],
            'payment_modes.*' => [Rule::in(Payment::MODES)],
            'default_payment_mode' => ['required', Rule::in($request->input('payment_modes', []))],
            'default_bank_account_id' => ['nullable', Rule::exists('bank_accounts', 'id')->where('business_id', $b->id)],
            'upi_id' => ['nullable', 'string', 'max:100', 'regex:/^[\w.\-]{2,}@[a-zA-Z]{2,}$/'],
        ], [
            'payment_modes.required' => 'Turn on at least one payment method.',
            'default_payment_mode.in' => 'The default method must be one of the enabled methods.',
            'upi_id.regex' => 'Enter a valid UPI ID, e.g. business@okbank.',
        ]);

        $validated['payment_modes'] = array_values(array_intersect(Payment::MODES, $validated['payment_modes']));

        $b->fill($validated);
        $this->saveAndLog($b, 'settings_updated', 'Updated payment settings');

        return back()->with('success', 'Payment settings saved.');
    }

    // ── Helpers ──────────────────────────────────────────────────────────

    private function business(Request $request): Business
    {
        $business = $request->user()->business;
        abort_unless($business, 404, 'Your account is not linked to a business.');

        return $business;
    }

    private function render(string $component, array $props): Response
    {
        return Inertia::render($component, [
            ...$props,
            'canEdit' => request()->user()->can('settings.edit'),
        ]);
    }

    private function states(): array
    {
        return collect(config('gst.states'))
            ->map(fn ($name, $code) => ['code' => (string) $code, 'name' => $name])
            ->values()
            ->all();
    }

    private function bankAccounts(Business $b, bool $bankOnly = false): array
    {
        return BankAccount::where('business_id', $b->id)
            ->where('is_active', true)
            ->when($bankOnly, fn ($q) => $q->where('type', 'bank'))
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'bank_name', 'account_number'])
            ->map(fn (BankAccount $a) => [
                'id' => $a->id,
                'name' => $a->name.($a->account_number ? ' · ••'.substr($a->account_number, -4) : ''),
                'type' => $a->type,
            ])
            ->all();
    }
}
