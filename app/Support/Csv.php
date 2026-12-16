<?php

namespace App\Support;

/**
 * CSV export helpers.
 */
class Csv
{
    /**
     * Neutralise spreadsheet formulas (CSV injection): a text cell starting
     * with = + - @ tab or carriage return gets a leading ' so Excel shows it
     * as text. Numbers, including negatives like "-12.50", are left as-is.
     */
    public static function escape(mixed $value): mixed
    {
        if (! is_string($value) || $value === '' || is_numeric($value)) {
            return $value;
        }

        return in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true) ? "'".$value : $value;
    }

    /**
     * @param  array<int, mixed>  $row
     * @return array<int, mixed>
     */
    public static function row(array $row): array
    {
        return array_map(self::escape(...), $row);
    }
}
