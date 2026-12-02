<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\LogsChanges;
use App\Models\ActivityLog;
use App\Models\Company;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Company master: the manufacturers / brands a business buys from.
 * Each has a name and a short code, both unique within the business,
 * and is picked from a dropdown on the product master.
 */
class CompanyController extends Controller
{
    use LogsChanges;

    public function index(Request $request): Response
    {
        $businessId = $request->user()->business_id;
        $search = trim((string) $request->query('search', ''));

        $companies = Company::forBusiness($businessId)
            ->withCount('products')
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%")))
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (Company $c) => [...$c->only(['id', 'name', 'code', 'is_active']), 'products' => $c->products_count]);

        return Inertia::render('Companies/Index', [
            'companies' => $companies,
            'filters' => ['search' => $search],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $request->user()->business_id;
        $data = $this->validated($request, $businessId);

        $company = Company::create([...$data, 'business_id' => $businessId, 'is_active' => true]);

        ActivityLog::record('company_created', "Created company {$company->code} - {$company->name}", null, $company);

        return back()->with('success', "Company {$company->name} added.");
    }

    public function update(Request $request, Company $company): RedirectResponse
    {
        $this->authorizeCompany($request, $company);

        $company->fill($this->validated($request, $company->business_id, $company));
        $this->saveAndLog($company, 'company_updated', "Updated company {$company->code} - {$company->name}");

        return back()->with('success', "Company {$company->name} saved.");
    }

    public function toggle(Request $request, Company $company): RedirectResponse
    {
        $this->authorizeCompany($request, $company);

        $company->is_active = ! $company->is_active;
        $this->saveAndLog($company, 'company_updated', ($company->is_active ? 'Activated' : 'Deactivated')." company {$company->code} - {$company->name}");

        return back()->with('success', "Company {$company->name} ".($company->is_active ? 'activated.' : 'deactivated.'));
    }

    /**
     * @return array{name: string, code: string}
     */
    private function validated(Request $request, int $businessId, ?Company $company = null): array
    {
        $request->merge([
            'name' => $request->filled('name') ? trim(preg_replace('/\s+/', ' ', $request->input('name'))) : null,
            'code' => $request->filled('code') ? Str::upper(trim($request->input('code'))) : null,
        ]);

        return $request->validate([
            'name' => [
                'required', 'string', 'max:120',
                // Case-insensitive, so "hul" and "HUL" can't both exist.
                function (string $attribute, mixed $value, \Closure $fail) use ($businessId, $company) {
                    $taken = Company::forBusiness($businessId)
                        ->whereRaw('LOWER(name) = ?', [Str::lower($value)])
                        ->when($company, fn ($q) => $q->whereKeyNot($company->id))
                        ->exists();
                    if ($taken) {
                        $fail('A company with this name already exists.');
                    }
                },
            ],
            'code' => [
                'required', 'string', 'max:20', 'regex:/^[A-Z0-9][A-Z0-9\-_]*$/',
                Rule::unique('companies')->where('business_id', $businessId)->ignore($company?->id),
            ],
        ], [
            'name.unique' => 'A company with this name already exists.',
            'code.unique' => 'Another company already uses this code.',
            'code.regex' => 'Use letters, numbers, - and _ only.',
        ]);
    }

    private function authorizeCompany(Request $request, Company $company): void
    {
        abort_unless($company->business_id === $request->user()->business_id, 404);
    }
}
