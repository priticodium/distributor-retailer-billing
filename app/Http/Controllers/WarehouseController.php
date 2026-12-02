<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\LogsChanges;
use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Warehouse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class WarehouseController extends Controller
{
    use LogsChanges;

    public function index(Request $request): Response
    {
        $businessId = $request->user()->business_id;

        return Inertia::render('Settings/Warehouses', [
            'warehouses' => Warehouse::with('branch:id,name')
                ->where('business_id', $businessId)
                ->orderByDesc('is_default')
                ->orderBy('name')
                ->get()
                ->map(fn (Warehouse $w) => [
                    ...$w->only(['id', 'name', 'code', 'branch_id', 'address', 'city', 'state_code', 'pincode', 'contact_person', 'phone', 'is_default', 'is_active']),
                    'branch' => $w->branch?->name,
                    'state' => config('gst.states')[$w->state_code] ?? null,
                ]),
            'branches' => Branch::where('business_id', $businessId)->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'states' => collect(config('gst.states'))->map(fn ($n, $c) => ['code' => (string) $c, 'name' => $n])->values(),
            'canEdit' => $request->user()->can('settings.edit'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $request->user()->business_id;
        $data = $this->validated($request, $businessId);

        $warehouse = DB::transaction(function () use ($data, $businessId) {
            $warehouse = Warehouse::create([...$data, 'business_id' => $businessId, 'is_active' => true]);
            $this->applyDefault($warehouse);

            return $warehouse;
        });

        ActivityLog::record('warehouse_created', "Created warehouse {$warehouse->name}", null, $warehouse);

        return back()->with('success', "Warehouse {$warehouse->name} added.");
    }

    public function update(Request $request, Warehouse $warehouse): RedirectResponse
    {
        $this->authorizeWarehouse($request, $warehouse);
        $data = $this->validated($request, $warehouse->business_id, $warehouse);

        if (! $data['is_default'] && $warehouse->is_default) {
            return back()->withErrors(['is_default' => 'Choose another warehouse as default instead.']);
        }

        DB::transaction(function () use ($warehouse, $data) {
            $warehouse->fill($data);
            $this->saveAndLog($warehouse, 'warehouse_updated', "Updated warehouse {$warehouse->name}");
            $this->applyDefault($warehouse);
        });

        return back()->with('success', "Warehouse {$warehouse->name} saved.");
    }

    public function toggle(Request $request, Warehouse $warehouse): RedirectResponse
    {
        $this->authorizeWarehouse($request, $warehouse);

        if ($warehouse->is_active && $warehouse->is_default) {
            return back()->with('error', 'The default warehouse cannot be deactivated. Make another warehouse the default first.');
        }

        $warehouse->is_active = ! $warehouse->is_active;
        $this->saveAndLog($warehouse, 'warehouse_updated', ($warehouse->is_active ? 'Activated' : 'Deactivated')." warehouse {$warehouse->name}");

        return back()->with('success', "Warehouse {$warehouse->name} ".($warehouse->is_active ? 'activated.' : 'deactivated.'));
    }

    private function validated(Request $request, int $businessId, ?Warehouse $warehouse = null): array
    {
        $request->merge(['code' => $request->filled('code') ? Str::upper(trim($request->input('code'))) : null]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('warehouses')->where('business_id', $businessId)->ignore($warehouse?->id)],
            'code' => ['nullable', 'string', 'max:20', 'alpha_dash'],
            'branch_id' => ['nullable', Rule::exists('branches', 'id')->where('business_id', $businessId)],
            'address' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state_code' => ['nullable', Rule::in(array_keys(config('gst.states')))],
            'pincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'is_default' => ['boolean'],
        ], [
            'name.unique' => 'A warehouse with this name already exists.',
            'pincode.regex' => 'Enter a valid 6-digit PIN code.',
            'branch_id.exists' => 'Select one of your branches.',
        ]);

        $data['is_default'] = $request->boolean('is_default');

        return $data;
    }

    private function applyDefault(Warehouse $warehouse): void
    {
        $others = Warehouse::where('business_id', $warehouse->business_id)->whereKeyNot($warehouse->id);

        if ($warehouse->is_default) {
            $others->update(['is_default' => false]);
            if (! $warehouse->is_active) {
                $warehouse->update(['is_active' => true]);
            }
        } elseif (! (clone $others)->where('is_default', true)->exists()) {
            $warehouse->update(['is_default' => true]);
        }
    }

    private function authorizeWarehouse(Request $request, Warehouse $warehouse): void
    {
        abort_unless($warehouse->business_id === $request->user()->business_id, 404);
    }
}
