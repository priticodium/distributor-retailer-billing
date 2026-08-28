<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Party extends Model
{
    use HasFactory;

    protected $fillable = [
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
}