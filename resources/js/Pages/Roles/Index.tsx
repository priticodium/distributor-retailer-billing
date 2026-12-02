import { Link, router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { PlusIcon } from '../../Components/Icons';
import { useCan } from '../../Components/can';
import { Card, EmptyRow, Field, PageHeader, Th, inputClass } from '../../Components/ui';

interface RoleRow {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    is_system: boolean;
    is_active: boolean;
    business: string | null;
    users_count: number;
    permissions_count: number;
    editable: boolean;
}

interface Props {
    roles: RoleRow[];
    totalPermissions: number;
}

export default function RolesIndex({ roles, totalPermissions }: Props) {
    const can = useCan();
    const errors = usePage().props.errors as Record<string, string>;
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState<RoleRow | null>(null);

    const remove = (role: RoleRow) => {
        if (confirm(`Delete the role ${role.name}? This cannot be undone.`)) {
            router.delete(`/roles/${role.id}`, { preserveScroll: true });
        }
    };

    return (
        <AppLayout title="Roles" breadcrumb="Roles">
            <PageHeader
                title="Role Management"
                subtitle="Built-in roles cover most teams; add a custom role when you need a different mix"
                actions={
                    can('roles.create') && (
                        <button
                            type="button"
                            onClick={() => {
                                setEditing(null);
                                setCreating(true);
                            }}
                            className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800"
                        >
                            <PlusIcon />
                            Create Role
                        </button>
                    )
                }
            />

            {errors.role && (
                <div className="mb-4 rounded-lg border border-danger/30 bg-danger-50 px-4 py-3 text-[13px] text-danger">{errors.role}</div>
            )}

            {creating && <RoleDialog roles={roles} onClose={() => setCreating(false)} />}
            {editing && <RoleDialog roles={roles} role={editing} onClose={() => setEditing(null)} />}

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Role</Th>
                                <Th>Type</Th>
                                <Th right>Users</Th>
                                <Th right>Permissions</Th>
                                <Th right>Actions</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {roles.length === 0 && <EmptyRow colSpan={5}>No roles</EmptyRow>}

                            {roles.map((role) => (
                                <tr key={role.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="max-w-md px-3 py-2.5">
                                        <p className="text-[13px] font-semibold text-ink">
                                            {role.name}
                                            {!role.is_active && (
                                                <span className="ml-2 rounded-full bg-danger-50 px-2 py-0.5 text-[10px] font-bold uppercase text-danger">
                                                    Disabled
                                                </span>
                                            )}
                                        </p>
                                        {role.description && <p className="mt-0.5 text-xs text-muted">{role.description}</p>}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        {role.is_system ? (
                                            <span className="whitespace-nowrap rounded-full bg-navy-900 px-2.5 py-1 text-xs font-medium text-gold-300">Built-in</span>
                                        ) : (
                                            <span className="whitespace-nowrap rounded-full bg-gold-200 px-2.5 py-1 text-xs font-medium text-gold-800">
                                                Custom{role.business ? ` · ${role.business}` : ''}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[13px] text-ink">{role.users_count}</td>
                                    <td className="px-3 py-2.5 text-right text-[13px] text-muted">
                                        <span className="font-semibold text-ink">{role.permissions_count}</span> / {totalPermissions}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">
                                        <div className="flex justify-end gap-3">
                                            <Link
                                                href={`/permissions?role=${role.id}`}
                                                className="font-semibold text-gold-700 hover:text-gold-800"
                                            >
                                                {role.editable && can('roles.edit') ? 'Permissions' : 'View'}
                                            </Link>
                                            {role.editable && can('roles.edit') && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCreating(false);
                                                        setEditing(role);
                                                    }}
                                                    className="font-semibold text-ink-soft hover:text-ink"
                                                >
                                                    Rename
                                                </button>
                                            )}
                                            {!role.is_system && role.editable && can('roles.delete') && (
                                                <button
                                                    type="button"
                                                    onClick={() => remove(role)}
                                                    className="font-semibold text-danger hover:opacity-80"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </AppLayout>
    );
}

function RoleDialog({ roles, role, onClose }: { roles: RoleRow[]; role?: RoleRow; onClose: () => void }) {
    const { data, setData, post, put, processing, errors } = useForm({
        name: role?.name ?? '',
        description: role?.description ?? '',
        copy_from: '',
        is_active: role?.is_active ?? true,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        if (role) {
            put(`/roles/${role.id}`, options);
        } else {
            post('/roles', options);
        }
    };

    return (
        <Card title={role ? `Edit ${role.name}` : 'New custom role'}>
            <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-2">
                <Field label="Role name" required error={errors.name}>
                    <input
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="e.g. Billing Clerk"
                        autoFocus
                        className={inputClass}
                    />
                </Field>

                {role ? (
                    !role.is_system && (
                        <label className="flex items-center gap-3 self-end pb-2.5">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="h-4 w-4 accent-navy-900"
                            />
                            <span className="text-[13px] text-ink-soft">Active — can be assigned and used</span>
                        </label>
                    )
                ) : (
                    <Field label="Start from" error={errors.copy_from}>
                        <select value={data.copy_from} onChange={(e) => setData('copy_from', e.target.value)} className={inputClass}>
                            <option value="">No permissions (blank)</option>
                            {roles
                                .filter((r) => r.slug !== 'super_admin')
                                .map((r) => (
                                    <option key={r.id} value={r.id}>
                                        Copy of {r.name}
                                    </option>
                                ))}
                        </select>
                    </Field>
                )}

                <Field label="Description" error={errors.description} className="md:col-span-2">
                    <input
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        placeholder="What this role is for"
                        className={inputClass}
                    />
                </Field>

                <div className="flex justify-end gap-3 md:col-span-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-cream-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : role ? 'Save' : 'Create & set permissions'}
                    </button>
                </div>
            </form>
        </Card>
    );
}
