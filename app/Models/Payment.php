<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    public const MODES = ['cash', 'upi', 'bank_transfer', 'cheque', 'card'];

    protected $fillable = [
        'business_id',
        'user_id',
        'party_id',
        'bank_account_id',
        'type',
        'payment_no',
        'payment_date',
        'amount',
        'mode',
        'reference',
        'notes',
    ];

    protected $casts = [
        'payment_date' => 'date',
        'amount' => 'decimal:2',
    ];

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(BankAccount::class);
    }

    public static function nextNumber(int $businessId, string $type, ?\Illuminate\Support\Carbon $date = null): string
    {
        return DocumentNumber::next(
            static::class,
            'payment_no',
            $businessId,
            $type,
            'payment_'.$type,
            $date,
        );
    }
}
