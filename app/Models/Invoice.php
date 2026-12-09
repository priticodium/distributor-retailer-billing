<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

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

    /**
     * CGST share of each invoice line's tax. The invoice splits its total tax
     * once (InvoiceCalculator), so splitting every line in half would drift
     * by a paisa; instead each invoice's CGST is spread over its lines so the
     * lines add up to the invoice's own CGST (and SGST = tax − CGST).
     *
     * @param  iterable<object{id: int, invoice_id: int, tax_amount: mixed, invoice_cgst: mixed, invoice_sgst: mixed}>  $lines
     * @return array<int, float> CGST keyed by line id
     */
    public static function lineCgst(iterable $lines): array
    {
        $out = [];
        foreach (collect($lines)->groupBy('invoice_id') as $group) {
            $total = round($group->sum(fn ($l) => (float) $l->tax_amount), 2);
            $stored = (float) $group->first()->invoice_cgst;
            // Use the stored split when it belongs to this tax total.
            $target = abs($stored + (float) $group->first()->invoice_sgst - $total) < 0.005 ? $stored : round($total / 2, 2);

            $running = 0.0;
            $allocated = 0.0;
            $last = $group->count() - 1;
            foreach ($group->values() as $index => $line) {
                $running += (float) $line->tax_amount;
                $upTo = match (true) {
                    $index === $last => $target,
                    $total > 0 => round($target * $running / $total, 2),
                    default => 0.0,
                };
                $out[$line->id] = round($upTo - $allocated, 2);
                $allocated = $upTo;
            }
        }

        return $out;
    }

    public static function nextNumber(int $businessId, string $type, ?Carbon $date = null): string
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
