<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Next document number following the business's numbering series
 * (Settings → Invoice Settings).
 */
class DocumentNumber
{
    /**
     * @param  class-string<Model>  $model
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
        // "_" and "%" in the prefix are literal. The ESCAPE clause is explicit
        // because sqlite has no default escape character (MySQL uses "\").
        $query = $model::query();
        $like = $query->getQuery()->getGrammar()->wrap($column)." LIKE ? ESCAPE '!'";

        $last = $query
            ->where('business_id', $businessId)
            ->where('type', $type)
            ->whereRaw($like, [str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $base).'%'])
            ->pluck($column)
            ->map(fn (string $no) => substr($no, strlen($base)))
            ->filter(fn (string $rest) => ctype_digit($rest))
            ->map(fn (string $rest) => (int) $rest)
            ->max() ?? 0;

        return $series->format(max($last + 1, $series->start_number), $date);
    }
}
