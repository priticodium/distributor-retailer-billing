<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class Business extends Model
{
    public const DEFAULT_SERIES = [
        'sales' => 'SL',
        'purchase' => 'PU',
        'payment_in' => 'PI',
        'payment_out' => 'PO',
    ];

    protected $fillable = [
        'name',
        'legal_name',
        'email',
        'mobile',
        'website',
        'gstin',
        'pan',
        'address',
        'city',
        'state_code',
        'pincode',
        'is_active',
        'gst_registered',
        'gst_scheme',
        'default_tax_rate',
        'price_mode',
        'fy_start_month',
        'books_start_date',
        'lock_date',
        'default_due_days',
        'invoice_terms',
        'invoice_footer',
        'signatory_label',
        'show_bank_on_invoice',
        'payment_modes',
        'default_payment_mode',
        'default_bank_account_id',
        'invoice_bank_account_id',
        'upi_id',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'gst_registered' => 'boolean',
        'show_bank_on_invoice' => 'boolean',
        'default_tax_rate' => 'float',
        'fy_start_month' => 'integer',
        'default_due_days' => 'integer',
        'books_start_date' => 'date',
        'lock_date' => 'date',
        'payment_modes' => 'array',
    ];

    protected static function booted(): void
    {
        // New businesses get a head office, a warehouse and numbering series.
        static::created(fn (Business $business) => $business->provision());
    }

    public function provision(): void
    {
        if (! $this->branches()->exists()) {
            $branch = $this->branches()->create([
                'name' => 'Head Office',
                'code' => 'HO',
                'gstin' => $this->gstin,
                'address' => $this->address,
                'state_code' => $this->state_code,
                'phone' => $this->mobile,
                'email' => $this->email,
                'is_default' => true,
            ]);

            $this->warehouses()->create([
                'branch_id' => $branch->id,
                'name' => 'Main Warehouse',
                'code' => 'MAIN',
                'is_default' => true,
            ]);
        }

        foreach (self::DEFAULT_SERIES as $document => $prefix) {
            $this->series()->firstOrCreate(['document' => $document], ['prefix' => $prefix]);
        }
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function roles(): HasMany
    {
        return $this->hasMany(Role::class);
    }

    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class);
    }

    public function warehouses(): HasMany
    {
        return $this->hasMany(Warehouse::class);
    }

    public function series(): HasMany
    {
        return $this->hasMany(DocumentSeries::class);
    }

    public function invoiceBankAccount(): BelongsTo
    {
        return $this->belongsTo(BankAccount::class, 'invoice_bank_account_id');
    }

    public function seriesFor(string $document): DocumentSeries
    {
        return $this->series()->firstOrCreate(
            ['document' => $document],
            ['prefix' => self::DEFAULT_SERIES[$document]]
        );
    }

    public function defaultBranch(): ?Branch
    {
        return $this->branches()->where('is_active', true)->orderByDesc('is_default')->orderBy('id')->first();
    }

    /** logo_path value for a logo kept in business_logos: "db:" + a version hash. */
    public const DB_LOGO_PREFIX = 'db:';

    public function logoUrl(): ?string
    {
        if (! $this->logo_path) {
            return null;
        }

        // Logos uploaded before they moved into the database are still on disk.
        if (! str_starts_with($this->logo_path, self::DB_LOGO_PREFIX)) {
            return Storage::disk('public')->url($this->logo_path);
        }

        return route('business.logo', [
            'business' => $this->id,
            'v' => substr($this->logo_path, strlen(self::DB_LOGO_PREFIX)),
        ]);
    }

    public function stateName(): ?string
    {
        return config('gst.states')[$this->state_code] ?? null;
    }

    /**
     * Composition dealers and unregistered businesses can't charge GST.
     */
    public function chargesGst(): bool
    {
        return $this->gst_registered && $this->gst_scheme === 'regular';
    }

    public function enabledPaymentModes(): array
    {
        $modes = $this->payment_modes ?: Payment::MODES;

        return array_values(array_intersect(Payment::MODES, $modes));
    }

    /**
     * Start and end of the financial year that contains $date.
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    public function financialYear(?Carbon $date = null): array
    {
        $date = ($date ?? now())->copy()->startOfDay();
        $month = $this->fy_start_month ?: 4;
        $year = $date->month >= $month ? $date->year : $date->year - 1;
        $start = Carbon::create($year, $month, 1)->startOfDay();

        return [$start, $start->copy()->addYear()->subDay()];
    }

    /**
     * "26-27" for April–March years, "2026" for calendar years.
     */
    public function financialYearLabel(?Carbon $date = null): string
    {
        [$start, $end] = $this->financialYear($date);

        return $start->year === $end->year
            ? (string) $start->year
            : sprintf('%02d-%02d', $start->year % 100, $end->year % 100);
    }

    /**
     * Why a transaction can't be dated $date, or null if it can.
     */
    public function dateBlockedReason(Carbon $date): ?string
    {
        if ($this->lock_date && $date->lte($this->lock_date)) {
            return 'Books are locked up to '.$this->lock_date->format('d M Y').'. Choose a later date.';
        }

        if ($this->books_start_date && $date->lt($this->books_start_date)) {
            return 'Your books start on '.$this->books_start_date->format('d M Y').'.';
        }

        return null;
    }

    /**
     * Validation rule enforcing the books start and lock dates.
     */
    public function dateRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            try {
                $date = Carbon::parse($value)->startOfDay();
            } catch (\Throwable) {
                return; // the "date" rule reports this
            }

            if ($reason = $this->dateBlockedReason($date)) {
                $fail($reason);
            }
        };
    }

    /**
     * Seller details frozen onto each invoice.
     */
    public function snapshot(?Branch $branch = null): array
    {
        $bank = $this->show_bank_on_invoice ? $this->invoiceBankAccount : null;

        return [
            'name' => $this->name,
            'legal_name' => $this->legal_name,
            'logo_url' => $this->logoUrl(),
            'gstin' => $branch?->gstin ?: $this->gstin,
            'pan' => $this->pan,
            'address' => $branch?->address ?: $this->address,
            'city' => $branch?->city ?: $this->city,
            'state_code' => $branch?->state_code ?: $this->state_code,
            'state' => config('gst.states')[$branch?->state_code ?: $this->state_code] ?? null,
            'pincode' => $branch?->pincode ?: $this->pincode,
            'email' => $branch?->email ?: $this->email,
            'mobile' => $branch?->phone ?: $this->mobile,
            'branch' => $branch?->name,
            'signatory_label' => $this->signatory_label,
            'bank' => $bank ? [
                'name' => $bank->bank_name ?: $bank->name,
                'account_number' => $bank->account_number,
                'ifsc' => $bank->ifsc,
            ] : null,
            'upi_id' => $this->upi_id,
        ];
    }
}
