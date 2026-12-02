<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    protected $fillable = [
        'business_id',
        'branch_id',
        'warehouse_id',
        'user_id',
        'party_id',
        'type',
        'invoice_no',
        'invoice_date',
        'due_date',
        'price_mode',
        'place_of_supply',
        'subtotal',
        'tax_amount',
        'cgst',
        'sgst',
        'igst',
        'item_discount',
        'discount_type',
        'discount_value',
        'discount',
        'total',
        'notes',
        'seller',
        'terms',
        'footer',
    ];

    protected $casts = [
        'invoice_date' => 'date',
        'due_date' => 'date',
        'subtotal' => 'decimal:2',
        'tax_amount' => 'decimal:2',
        'item_discount' => 'decimal:2',
        'discount_value' => 'decimal:2',
        'discount' => 'decimal:2',
        'total' => 'decimal:2',
        'cgst' => 'decimal:2',
        'sgst' => 'decimal:2',
        'igst' => 'decimal:2',
        'seller' => 'array',
    ];

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public static function nextNumber(int $businessId, string $type, ?\Illuminate\Support\Carbon $date = null): string
    {
        return DocumentNumber::next(
            static::class,
            'invoice_no',
            $businessId,
            $type,
            $type,
            $date,
        );
    }
}
