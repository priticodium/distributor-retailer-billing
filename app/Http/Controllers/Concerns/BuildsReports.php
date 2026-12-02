<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Party;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Shared plumbing for report controllers: date range, CSV export, totals.
 */
trait BuildsReports
{
    /**
     * Date range from ?from=&to= (Y-m-d). Defaults to the current financial year to date.
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    protected function range(Request $request): array
    {
        $parse = function (mixed $value): ?Carbon {
            if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                return null;
            }
            try {
                return Carbon::createFromFormat('Y-m-d', $value)->startOfDay();
            } catch (\Throwable) {
                return null;
            }
        };

        [$fyStart] = $request->user()->business->financialYear();
        $from = $parse($request->query('from')) ?? Carbon::parse($fyStart)->startOfDay();
        $to = $parse($request->query('to')) ?? now()->startOfDay();

        return $from->gt($to) ? [$to, $from] : [$from, $to];
    }

    /** Inclusive date range that also works when the column holds a time part (sqlite). */
    protected function between(Builder $query, string $column, Carbon $from, Carbon $to): Builder
    {
        return $query->whereDate($column, '>=', $from->toDateString())->whereDate($column, '<=', $to->toDateString());
    }

    /** @return array{from: string, to: string} */
    protected function rangeFilters(Carbon $from, Carbon $to): array
    {
        return ['from' => $from->toDateString(), 'to' => $to->toDateString()];
    }

    /** Things every report page needs: export permission and the FY start month for date presets. */
    protected function meta(Request $request): array
    {
        $business = $request->user()->business;

        return [
            'canExport' => $request->user()->can('reports.export'),
            'fyStartMonth' => (int) ($business->fy_start_month ?: 4),
            'business' => $business->name,
        ];
    }

    protected function wantsCsv(Request $request): bool
    {
        if ($request->query('export') !== 'csv') {
            return false;
        }
        abort_unless($request->user()->can('reports.export'), 403);

        return true;
    }

    /**
     * @param  string[]  $keys
     * @return array<string, float>
     */
    protected function sum(Collection $rows, array $keys): array
    {
        return collect($keys)->mapWithKeys(fn ($k) => [$k => round((float) $rows->sum($k), 2)])->all();
    }

    protected function parties(int $businessId, ?string $role = null): Collection
    {
        return Party::where('business_id', $businessId)
            ->when($role, fn ($q, $r) => $q->whereIn('party_type', [$r, 'both']))
            ->orderBy('party_name')
            ->get(['id', 'party_name']);
    }

    /**
     * @param  string[]  $headers
     * @param  iterable<array<int, mixed>>  $rows
     * @param  array<int, mixed>|null  $footer
     */
    protected function csv(string $name, array $headers, iterable $rows, ?array $footer = null): StreamedResponse
    {
        $format = fn (array $row) => array_map(fn ($v) => is_float($v) ? number_format($v, 2, '.', '') : $v, $row);

        return response()->streamDownload(function () use ($headers, $rows, $footer, $format) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel keeps ₹ and Hindi names
            fputcsv($out, $headers);
            foreach ($rows as $row) {
                fputcsv($out, $format($row));
            }
            if ($footer) {
                fputcsv($out, $format($footer));
            }
            fclose($out);
        }, "{$name}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
