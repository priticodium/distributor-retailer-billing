<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Product extends Model
{
    protected $fillable = [
        'business_id',
        'company_id',
        'name',
        'code',
        'hsn_code',
        'unit',
        'price',
        'purchase_price',
        'tax_percent',
        'stock',
        'low_stock_level',
        'is_active',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'purchase_price' => 'decimal:2',
        'tax_percent' => 'decimal:2',
        'stock' => 'decimal:3',
        'low_stock_level' => 'decimal:3',
        'is_active' => 'boolean',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function scopeForBusiness(Builder $query, int $businessId): Builder
    {
        return $query->where('business_id', $businessId);
    }

    /** "out", "low" or "ok". */
    public function stockStatus(): string
    {
        $stock = (float) $this->stock;

        if ($stock <= 0) {
            return 'out';
        }

        return $this->low_stock_level !== null && $stock <= (float) $this->low_stock_level ? 'low' : 'ok';
    }
}
