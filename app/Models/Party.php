<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Party extends Model
{
    use HasFactory;

    protected $fillable = [
        'business_id',
        'user_id',
        'party_name',
        'mobile',
        'email',
        'gstin',
        'pan_number',
        'party_type',
        'party_category',
        'opening_balance',
        'opening_balance_type',
        'billing_address',
        'shipping_address',
        'credit_period',
        'credit_limit',
        'is_active',
    ];

    protected $casts = [
        'opening_balance' => 'decimal:2',
        'credit_limit' => 'decimal:2',
        'credit_period' => 'integer',
        'is_active' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Adds a signed `balance` column. Positive = the party owes us
     * (to collect), negative = we owe the party (to pay).
     *
     *   opening (to_collect +, to_pay −)
     *   + sales invoices − purchase invoices
     *   − payments received + payments made
     */
    public function scopeWithBalance(Builder $query): Builder
    {
        $invoices = Invoice::query()
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'sales' THEN total ELSE -total END), 0)")
            ->whereColumn('party_id', 'parties.id');

        $payments = Payment::query()
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'in' THEN -amount ELSE amount END), 0)")
            ->whereColumn('party_id', 'parties.id');

        return $query
            ->select('parties.*')
            ->selectRaw(
                "(CASE WHEN parties.opening_balance_type = 'to_collect' THEN parties.opening_balance ELSE -parties.opening_balance END)"
                .' + ('.$invoices->toSql().')'
                .' + ('.$payments->toSql().') as balance',
                [...$invoices->getBindings(), ...$payments->getBindings()]
            );
    }
}