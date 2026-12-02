<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Company;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Bulk upload of products from a CSV file.
 *
 * All-or-nothing: if any row is invalid nothing is saved and every problem
 * is listed with its row number. Rows whose code already exists are refused,
 * unless "update existing" is ticked, in which case those products get the
 * values from the file (only the columns present in it).
 */
class ProductImportController extends Controller
{
    public const MAX_ROWS = 5000;

    public const COLUMNS = [
        'code', 'name', 'company', 'hsn_code', 'unit', 'price', 'purchase_price', 'tax_percent', 'stock', 'low_stock_level',
    ];

    public function create(): Response
    {
        return Inertia::render('Products/Import', [
            'columns' => self::COLUMNS,
            'maxRows' => self::MAX_ROWS,
            'taxRates' => config('gst.rates'),
        ]);
    }

    public function template(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel keeps special characters
            fputcsv($out, self::COLUMNS);
            fputcsv($out, ['HUL-LUX100', 'Lux Soap 100g', 'HUL', '3401', 'PCS', '40', '32', '18', '240', '50']);
            fputcsv($out, ['ITC-AASH1K', 'Aashirvaad Atta 1kg', 'ITC', '1101', 'PKT', '62', '54', '5', '120', '']);
            fclose($out);
        }, 'products-template.csv', ['Content-Type' => 'text/csv']);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
            'update_existing' => ['boolean'],
        ], [
            'file.required' => 'Please choose a CSV file.',
            'file.mimes' => 'The file must be a .csv file.',
            'file.max' => 'The file must be 5 MB or smaller.',
        ]);

        $business = $request->user()->business;
        $updateExisting = $request->boolean('update_existing');
        abort_if($updateExisting && ! $request->user()->can('products.edit'), 403);

        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($handle);

        if (! $header) {
            fclose($handle);

            return back()->withErrors(['file' => 'The file is empty.']);
        }

        $header = array_map(fn ($h) => strtolower(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $h))), $header);

        $missing = array_diff(['code', 'name', 'price'], $header);
        $unknown = array_diff(array_filter($header), self::COLUMNS);

        if ($missing || $unknown) {
            fclose($handle);

            return back()->withErrors(['file' => trim(
                ($missing ? 'Missing column: '.implode(', ', $missing).'. ' : '')
                .($unknown ? 'Unknown column: '.implode(', ', $unknown).'. ' : '')
                .'Download the template to see the expected columns.'
            )]);
        }

        $existing = Product::forBusiness($business->id)->get()->keyBy(fn (Product $p) => $p->code);
        // Company master lookup: the file may give a company code or its name.
        $companies = [];
        foreach (Company::forBusiness($business->id)->get() as $c) {
            $companies[Str::lower($c->code)] = $c;
            $companies[Str::lower($c->name)] ??= $c;
        }

        $creates = [];
        $updates = [];
        $problems = [];
        $seen = [];
        $line = 1;

        while (($cells = fgetcsv($handle)) !== false) {
            $line++;

            if (count(array_filter($cells, fn ($c) => trim((string) $c) !== '')) === 0) {
                continue;
            }

            if (count($creates) + count($updates) + count($problems) >= self::MAX_ROWS) {
                $problems[] = ['row' => $line, 'messages' => ['Too many rows; the limit is '.number_format(self::MAX_ROWS).'.']];
                break;
            }

            $raw = [];
            foreach ($header as $i => $column) {
                if ($column !== '') {
                    $value = isset($cells[$i]) ? trim((string) $cells[$i]) : '';
                    $raw[$column] = $value === '' ? null : $value;
                }
            }

            $code = isset($raw['code']) ? Str::upper($raw['code']) : null;
            $current = $code !== null ? $existing->get($code) : null;

            if ($current && ! $updateExisting) {
                $problems[] = ['row' => $line, 'messages' => ["Product code {$code} already exists. Tick \"Update existing products\" to change it."]];
                $seen[$code] ??= $line;

                continue;
            }

            if ($code !== null && isset($seen[$code])) {
                $problems[] = ['row' => $line, 'messages' => ["Code {$code} appears more than once in the file (first on row {$seen[$code]})."]];

                continue;
            }
            if ($code !== null) {
                $seen[$code] = $line;
            }

            // Columns left blank keep the product's current value when updating.
            $data = $current
                ? array_merge(
                    $current->only(['name', 'company_id', 'hsn_code', 'unit', 'price', 'purchase_price', 'tax_percent', 'stock', 'low_stock_level']),
                    array_filter($raw, fn ($v) => $v !== null),
                )
                : $raw;

            $data['code'] = $code;
            $data['unit'] = Str::upper($data['unit'] ?? 'PCS');
            $data['tax_percent'] = isset($data['tax_percent']) ? rtrim((string) $data['tax_percent'], '%') : (string) $business->default_tax_rate;
            $data['stock'] ??= 0;
            $data['price'] = isset($data['price']) ? str_replace(',', '', (string) $data['price']) : null;
            if (isset($data['purchase_price'])) {
                $data['purchase_price'] = str_replace(',', '', (string) $data['purchase_price']);
            }

            $companyProblem = null;
            if (array_key_exists('company', $data)) {
                $given = trim(preg_replace('/\s+/', ' ', (string) $data['company']));
                unset($data['company']);
                if ($given !== '') {
                    $match = $companies[Str::lower($given)] ?? null;
                    if (! $match) {
                        $companyProblem = "Company \"{$given}\" is not in your Companies list. Add it there first, or use an existing company code.";
                    } elseif (! $match->is_active && $match->id !== $current?->company_id) {
                        $companyProblem = "Company {$match->name} is inactive.";
                    } else {
                        $data['company_id'] = $match->id;
                    }
                }
            }

            $validator = Validator::make($data, ProductController::rules($business->id, $current?->company_id), ProductController::messages());

            if ($validator->fails() || $companyProblem) {
                $messages = $validator->errors()->all();
                if ($companyProblem) {
                    $messages = [$companyProblem, ...array_filter($messages, fn ($m) => $m !== ProductController::messages()['company_id.required'])];
                }
                $problems[] = ['row' => $line, 'messages' => $messages];

                continue;
            }

            $valid = $validator->validated();
            if ($current) {
                $updates[] = [$current, $valid];
            } else {
                $creates[] = $valid;
            }
        }

        fclose($handle);

        if ($problems) {
            return back()
                ->withErrors(['file' => count($problems).' row(s) have problems. Nothing was imported.'])
                ->with('importProblems', array_slice($problems, 0, 200));
        }

        if (! $creates && ! $updates) {
            return back()->withErrors(['file' => 'No products found in the file.']);
        }

        DB::transaction(function () use ($creates, $updates, $business) {
            foreach ($creates as $row) {
                Product::create([...$row, 'business_id' => $business->id, 'is_active' => true]);
            }
            foreach ($updates as [$product, $row]) {
                $product->update($row);
            }
        });

        $summary = collect([
            $creates ? count($creates).' added' : null,
            $updates ? count($updates).' updated' : null,
        ])->filter()->implode(', ');

        ActivityLog::record('product_imported', "Imported products from CSV ({$summary})");

        return redirect()->route('products.index')->with('success', "Products imported: {$summary}.");
    }
}
