<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BankAccount extends Model
{
    protected $fillable = [
        'business_id',
        'user_id',
        'name',
        'type',
        'bank_name',
        'account_number',
        'ifsc',
        'opening_balance',
        'is_active',
    ];

    protected $casts = [
        'opening_balance' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * Adds a `balance` column: opening balance + money in − money out.
     */
    public function scopeWithBalance(Builder $query): Builder
    {
        $net = Payment::query()
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'in' THEN amount ELSE -amount END), 0)")
            ->whereColumn('bank_account_id', 'bank_accounts.id');

        return $query
            ->select('bank_accounts.*')
            ->selectSub($net, 'payments_net')
            ->selectRaw('bank_accounts.opening_balance + ('.$net->toSql().') as balance', $net->getBindings());
    }

    /**
     * The business's cash-in-hand account, created on first use.
     */
    public static function cashFor(int $businessId): self
    {
        return static::firstOrCreate(
            ['business_id' => $businessId, 'type' => 'cash'],
            ['name' => 'Cash in Hand', 'opening_balance' => 0, 'user_id' => auth()->id()]
        );
    }
}
