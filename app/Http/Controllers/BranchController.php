<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\LogsChanges;
use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Invoice;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use Inertia\Inertia;
use Inertia\Response;

class BranchController extends Controller
{
    use LogsChanges;

    public function index(Request $request): Response
    {
        $businessId = $request->user()->business_id;

        $branches = Branch::where('business_id', $businessId)
            ->withCount('warehouses')
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get()
            ->map(fn (Branch $b) => [
                ...$b->only(['id', 'name', 'code', 'gstin', 'address', 'city', 'state_code', 'pincode', 'phone', 'email', 'is_default', 'is_active']),
                'state' => config('gst.states')[$b->state_code] ?? null,
                'warehouses_count' => $b->warehouses_count,
                'invoices_count' => Invoice::where('branch_id', $b->id)->count(),
            ]);

        return Inertia::render('Settings/Branches', [
            'branches' => $branches,
            'states' => collect(config('gst.states'))->map(fn ($n, $c) => ['code' => (string) $c, 'name' => $n])->values(),
            'canEdit' => $request->user()->can('settings.edit'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $request->user()->business_id;
        $data = $this->validated($request, $businessId);

        $branch = DB::transaction(function () use ($data, $businessId) {
            $branch = Branch::create([...$data, 'business_id' => $businessId, 'is_active' => true]);
            $this->applyDefault($branch);

            return $branch;
        });

        ActivityLog::record('branch_created', "Created branch {$branch->name}", null, $branch);

        return back()->with('success', "Branch {$branch->name} added.");
    }

    public function update(Request $request, Branch $branch): RedirectResponse
    {
        $this->authorizeBranch($request, $branch);
        $data = $this->validated($request, $branch->business_id, $branch);

        if (! $data['is_default'] && $branch->is_default) {
            return back()->withErrors(['is_default' => 'Choose another branch as default instead.']);
        }

        DB::transaction(function () use ($branch, $data) {
            $branch->fill($data);
            $this->saveAndLog($branch, 'branch_updated', "Updated branch {$branch->name}");
            $this->applyDefault($branch);
        });

        return back()->with('success', "Branch {$branch->name} saved.");
    }

    public function toggle(Request $request, Branch $branch): RedirectResponse
    {
        $this->authorizeBranch($request, $branch);

        if ($branch->is_active && $branch->is_default) {
            return back()->with('error', 'The default branch cannot be deactivated. Make another branch the default first.');
        }

        $branch->is_active = ! $branch->is_active;
        $this->saveAndLog($branch, 'branch_updated', ($branch->is_active ? 'Activated' : 'Deactivated')." branch {$branch->name}");

        return back()->with('success', "Branch {$branch->name} ".($branch->is_active ? 'activated.' : 'deactivated.'));
    }

    private function validated(Request $request, int $businessId, ?Branch $branch = null): array
    {
        $request->merge([
            'gstin' => $request->filled('gstin') ? Str::upper(trim($request->input('gstin'))) : null,
            'code' => $request->filled('code') ? Str::upper(trim($request->input('code'))) : null,
        ]);

        $validator = validator($request->all(), [
            'name' => ['required', 'string', 'max:255', Rule::unique('branches')->where('business_id', $businessId)->ignore($branch?->id)],
            'code' => ['nullable', 'string', 'max:20', 'alpha_dash'],
            'gstin' => ['nullable', 'regex:'.SettingsController::GSTIN_PATTERN],
            'address' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state_code' => ['nullable', Rule::in(array_keys(config('gst.states')))],
            'pincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
            'phone' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_default' => ['boolean'],
        ], [
            'name.unique' => 'A branch with this name already exists.',
            'gstin.regex' => 'Enter a valid 15-character GSTIN.',
            'pincode.regex' => 'Enter a valid 6-digit PIN code.',
        ])->after(function (Validator $v) use ($request) {
            $gstin = $request->input('gstin');
            if ($gstin && $request->filled('state_code') && ! $v->errors()->has('gstin')
                && substr($gstin, 0, 2) !== $request->input('state_code')) {
                $v->errors()->add('gstin', 'The GSTIN does not match the selected state.');
            }
        });

        $data = $validator->validate();
        $data['is_default'] = $request->boolean('is_default');

        return $data;
    }

    /**
     * Exactly one default branch per business.
     */
    private function applyDefault(Branch $branch): void
    {
        $others = Branch::where('business_id', $branch->business_id)->whereKeyNot($branch->id);

        if ($branch->is_default) {
            $others->update(['is_default' => false]);
            if (! $branch->is_active) {
                $branch->update(['is_active' => true]);
            }
        } elseif (! (clone $others)->where('is_default', true)->exists()) {
            $branch->update(['is_default' => true]);
        }
    }

    private function authorizeBranch(Request $request, Branch $branch): void
    {
        abort_unless($branch->business_id === $request->user()->business_id, 404);
    }
}
