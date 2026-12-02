<?php

namespace App\Http\Controllers;

use App\Models\Party;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Bulk upload of parties from a CSV file.
 *
 * All-or-nothing: if any row is invalid nothing is saved and every
 * problem is listed with its row number, so the file can be fixed and
 * uploaded again without creating duplicates.
 */
class PartyImportController extends Controller
{
    public const MAX_ROWS = 2000;

    /** CSV header => party field. */
    public const COLUMNS = [
        'party_name' => 'party_name',
        'mobile' => 'mobile',
        'email' => 'email',
        'party_type' => 'party_type',
        'party_category' => 'party_category',
        'gstin' => 'gstin',
        'pan_number' => 'pan_number',
        'opening_balance' => 'opening_balance',
        'opening_balance_type' => 'opening_balance_type',
        'billing_address' => 'billing_address',
        'shipping_address' => 'shipping_address',
        'credit_period' => 'credit_period',
        'credit_limit' => 'credit_limit',
    ];

    public function create(): Response
    {
        return Inertia::render('Parties/Import', [
            'columns' => array_keys(self::COLUMNS),
            'maxRows' => self::MAX_ROWS,
        ]);
    }

    public function template(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows ₹ etc. correctly
            fputcsv($out, array_keys(self::COLUMNS));
            fputcsv($out, [
                'Sharma Traders', '9876543210', 'sharma@example.com', 'customer', 'Retail',
                '27ABCDE1234F1Z5', 'ABCDE1234F', '2500', 'to_collect',
                'Shop 4, MG Road, Pune', '', '30', '50000',
            ]);
            fputcsv($out, [
                'Mehta Supplies', '9123456780', '', 'supplier', 'Wholesale',
                '', '', '1200', 'to_pay',
                'Plot 12, MIDC, Nashik', '', '15', '0',
            ]);
            fclose($out);
        }, 'parties-template.csv', ['Content-Type' => 'text/csv']);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ], [
            'file.required' => 'Please choose a CSV file.',
            'file.mimes' => 'The file must be a .csv file.',
            'file.max' => 'The file must be 5 MB or smaller.',
        ]);

        $handle = fopen($request->file('file')->getRealPath(), 'r');

        $header = fgetcsv($handle);

        if (! $header) {
            fclose($handle);

            return back()->withErrors(['file' => 'The file is empty.']);
        }

        $header = array_map(
            fn ($h) => strtolower(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $h))),
            $header
        );

        $missing = array_diff(['party_name'], $header);
        $unknown = array_diff(array_filter($header), array_keys(self::COLUMNS));

        if ($missing || $unknown) {
            fclose($handle);

            return back()->withErrors(['file' => trim(
                ($missing ? 'Missing column: '.implode(', ', $missing).'. ' : '')
                .($unknown ? 'Unknown column: '.implode(', ', $unknown).'. ' : '')
                .'Download the template to see the expected columns.'
            )]);
        }

        $rows = [];
        $problems = [];
        $line = 1;

        $existing = Party::where('business_id', Auth::user()->business_id)
            ->pluck('party_name')
            ->map(fn ($n) => mb_strtolower(trim($n)))
            ->flip();
        $seen = [];

        while (($cells = fgetcsv($handle)) !== false) {
            $line++;

            if (count(array_filter($cells, fn ($c) => trim((string) $c) !== '')) === 0) {
                continue; // blank line
            }

            if (count($rows) + count($problems) >= self::MAX_ROWS) {
                $problems[] = ['row' => $line, 'messages' => ['Too many rows; the limit is '.self::MAX_ROWS.'.']];
                break;
            }

            $data = [];
            foreach ($header as $i => $column) {
                if ($column === '') {
                    continue;
                }
                $value = isset($cells[$i]) ? trim((string) $cells[$i]) : '';
                $data[$column] = $value === '' ? null : $value;
            }

            // Friendly defaults so a minimal file (just names) works.
            $data['party_type'] = strtolower($data['party_type'] ?? 'customer');
            $data['opening_balance_type'] = strtolower($data['opening_balance_type'] ?? 'to_collect');

            $validator = Validator::make($data, PartyController::rules(), PartyController::messages());

            $messages = $validator->errors()->all();

            $key = mb_strtolower((string) ($data['party_name'] ?? ''));
            if ($key !== '' && isset($existing[$key])) {
                $messages[] = "A party named \"{$data['party_name']}\" already exists.";
            } elseif ($key !== '' && isset($seen[$key])) {
                $messages[] = "\"{$data['party_name']}\" appears more than once in the file (first on row {$seen[$key]}).";
            }
            if ($key !== '') {
                $seen[$key] ??= $line;
            }

            if ($messages) {
                $problems[] = ['row' => $line, 'messages' => $messages];
            } else {
                $rows[] = PartyController::prepare($validator->validated());
            }
        }

        fclose($handle);

        if ($problems) {
            return back()
                ->withErrors(['file' => count($problems).' row(s) have problems. Nothing was imported.'])
                ->with('importProblems', array_slice($problems, 0, 200));
        }

        if (! $rows) {
            return back()->withErrors(['file' => 'No parties found in the file.']);
        }

        DB::transaction(function () use ($rows) {
            foreach ($rows as $row) {
                Party::create($row);
            }
        });

        return redirect()
            ->route('parties.index')
            ->with('success', count($rows).' parties imported.');
    }
}
