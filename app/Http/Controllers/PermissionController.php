<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Permission Management: the module × action matrix for one role.
 */
class PermissionController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();

        $roles = Role::availableTo($actor)
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get();

        $role = $roles->firstWhere('id', $request->integer('role')) ?? $roles->first();

        return Inertia::render('Permissions/Index', [
            'roles' => $roles->map(fn (Role $r) => [
                'id' => $r->id,
                'name' => $r->name,
                'is_system' => $r->is_system,
            ]),
            'role' => $role ? [
                'id' => $role->id,
                'name' => $role->name,
                'description' => $role->description,
                'is_system' => $role->is_system,
                'editable' => $role->isEditableBy($actor) && $actor->can('roles.edit'),
                'permissions' => $role->slug === Role::SUPER_ADMIN
                    ? Permission::catalogue()
                    : $role->permissions()->pluck('name'),
            ] : null,
            'modules' => collect(config('permissions.modules'))
                ->map(fn ($m, $key) => ['key' => $key, 'label' => $m['label'], 'actions' => $m['actions']])
                ->values(),
            'actions' => collect(config('permissions.actions'))
                ->map(fn ($label, $key) => ['key' => $key, 'label' => $label])
                ->values(),
        ]);
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $actor = $request->user();
        abort_unless(Role::availableTo($actor)->whereKey($role->id)->exists(), 404);
        abort_unless($role->isEditableBy($actor), 403, 'Built-in roles can only be changed by a Super Admin.');

        $validated = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', Rule::in(Permission::catalogue())],
        ]);

        $before = $role->permissions()->pluck('name')->all();
        $after = array_values(array_unique($validated['permissions']));

        // A role editor may only add permissions they hold themselves.
        $notHeld = $actor->ungrantablePermissions(array_diff($after, $before));

        if ($notHeld) {
            throw ValidationException::withMessages([
                'permissions' => 'You cannot grant permissions you do not have: '.implode(', ', $notHeld).'.',
            ]);
        }

        $role->permissions()->sync(Permission::whereIn('name', $after)->pluck('id'));

        $added = array_values(array_diff($after, $before));
        $removed = array_values(array_diff($before, $after));

        if ($added || $removed) {
            ActivityLog::record(
                'permissions_updated',
                "Changed permissions of {$role->name} (+".count($added).' / −'.count($removed).')',
                $actor,
                $role,
                ['added' => $added, 'removed' => $removed],
            );
        }

        return back()->with('success', "Permissions for {$role->name} saved.");
    }
}
