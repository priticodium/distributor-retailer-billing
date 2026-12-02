<?php

namespace App\Models;

use Illuminate\Support\Carbon;

/**
 * Next document number following the business's numbering series
 * (Settings → Invoice Settings).
 */
class DocumentNumber
{
    /**
     * @param  class-string<\Illuminate\Database\Eloquent\Model>  $model
     */
    public static function next(
        string $model,
        string $column,
        int $businessId,
        string $type,
        string $document,
        ?Carbon $date = null,
    ): string {
        $series = Business::findOrFail($businessId)->seriesFor($document);
        $base = $series->base($date);

        // Highest number already used under this base. Works across gaps,
        // padding changes and string-sorting issues ("/9" > "/10").
        $last = $model::query()
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->where($column, 'like', str_replace(['%', '_'], ['\%', '\_'], $base).'%')
            ->pluck($column)
            ->map(fn (string $no) => substr($no, strlen($base)))
            ->filter(fn (string $rest) => ctype_digit($rest))
            ->map(fn (string $rest) => (int) $rest)
            ->max() ?? 0;

        return $series->format(max($last + 1, $series->start_number), $date);
    }
}
