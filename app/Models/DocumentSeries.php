<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Numbering rule for one document type, e.g. prefix "INV", separator "/",
 * with the financial year and 4-digit padding → "INV/26-27/0014".
 * Including the year also restarts the sequence each year.
 */
class DocumentSeries extends Model
{
    public const DOCUMENTS = [
        'sales' => 'Sales Invoice',
        'purchase' => 'Purchase Invoice',
        'payment_in' => 'Payment In',
        'payment_out' => 'Payment Out',
    ];

    protected $table = 'document_series';

    protected $fillable = [
        'business_id',
        'document',
        'prefix',
        'separator',
        'include_year',
        'padding',
        'start_number',
    ];

    protected $casts = [
        'include_year' => 'boolean',
        'padding' => 'integer',
        'start_number' => 'integer',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * Everything before the running number, e.g. "INV/26-27/".
     */
    public function base(?Carbon $date = null): string
    {
        $sep = $this->separator ?? '';
        $year = $this->include_year ? $this->business->financialYearLabel($date).$sep : '';

        return $this->prefix.$sep.$year;
    }

    public function format(int $number, ?Carbon $date = null): string
    {
        return $this->base($date).str_pad((string) $number, $this->padding, '0', STR_PAD_LEFT);
    }
}
