import { router, useForm } from '@inertiajs/react';
import { FormEvent, useEffect } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { Card, PageHeader, inputClass } from '../../Components/ui';

interface Props {
    roles: { id: number; name: string; is_system: boolean }[];
    role: {
        id: number;
        name: string;
        description: string | null;
        is_system: boolean;
        editable: boolean;
        permissions: string[];
    } | null;
    modules: { key: string; label: string; actions: string[] }[];
    actions: { key: string; label: string }[];
}

export default function PermissionsIndex({ roles, role, modules, actions }: Props) {
    const { data, setData, put, processing, isDirty, reset, setDefaults } = useForm({
        permissions: role?.permissions ?? [],
    });

    // A different role was picked: start from its saved permissions.
    useEffect(() => {
        setDefaults({ permissions: role?.permissions ?? [] });
        reset();
    }, [role?.id, role?.permissions.join(',')]);

    const editable = role?.editable ?? false;
    const has = (p: string) => data.permissions.includes(p);

    const toggle = (p: string) =>
        setData('permissions', has(p) ? data.permissions.filter((x) => x !== p) : [...data.permissions, p]);

    const setMany = (names: string[], on: boolean) =>
        setData(
            'permissions',
            on ? Array.from(new Set([...data.permissions, ...names])) : data.permissions.filter((x) => !names.includes(x))
        );

    const moduleNames = (m: { key: string; actions: string[] }) => m.actions.map((a) => `${m.key}.${a}`);
    const columnNames = (action: string) =>
        modules.filter((m) => m.actions.includes(action)).map((m) => `${m.key}.${action}`);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (role) put(`/permissions/${role.id}`, { preserveScroll: true });
    };

    const pick = (id: string) => {
        if (isDirty && !confirm('Discard unsaved permission changes?')) return;
        router.get('/permissions', { role: id }, { preserveScroll: true });
    };

    return (
        <AppLayout title="Permissions" breadcrumb="Permissions">
            <PageHeader title="Permission Management" subtitle="Choose what each role can see and do, module by module" />

            <Card>
                <div className="flex flex-wrap items-center gap-4 border-b border-line px-4 py-3">
                    <label className="flex items-center gap-3">
                        <span className="text-xs font-medium text-ink-soft">Role</span>
                        <select value={role?.id ?? ''} onChange={(e) => pick(e.target.value)} className={`${inputClass} w-64 py-2`}>
                            {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.name}
                                    {r.is_system ? '' : ' (custom)'}
                                </option>
                            ))}
                        </select>
                    </label>
                    {role && (
                        <p className="text-[13px] text-muted">
                            {data.permissions.length} permission{data.permissions.length === 1 ? '' : 's'} granted
                        </p>
                    )}
                    {role && !editable && (
                        <span className="ml-auto rounded-full bg-cream-100 px-3 py-1 text-xs font-medium text-ink-soft">
                            Read only{role.is_system ? ' — built-in roles are managed by the Super Admin' : ''}
                        </span>
                    )}
                </div>

                {role?.description && <p className="border-b border-line-soft px-4 py-2.5 text-[13px] text-muted">{role.description}</p>}

                {role && (
                    <form onSubmit={submit}>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[880px]">
                                <thead>
                                    <tr className="border-b border-line bg-cream-50">
                                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted">Module</th>
                                        {actions.map(({ key: a, label }) => {
                                            const names = columnNames(a);
                                            const all = names.length > 0 && names.every(has);
                                            return (
                                                <th key={a} className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted">
                                                    <div>{label}</div>
                                                    {editable && names.length > 0 && (
                                                        <input
                                                            type="checkbox"
                                                            checked={all}
                                                            onChange={() => setMany(names, !all)}
                                                            aria-label={`Grant ${a} on every module`}
                                                            className="mt-1.5 h-3.5 w-3.5 accent-gold-600"
                                                        />
                                                    )}
                                                </th>
                                            );
                                        })}
                                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-muted">Row</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {modules.map((m) => {
                                        const names = moduleNames(m);
                                        const all = names.every(has);
                                        return (
                                            <tr key={m.key} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                                <td className="px-4 py-3 text-[13px] font-semibold text-ink">{m.label}</td>
                                                {actions.map(({ key: a }) => {
                                                    const name = `${m.key}.${a}`;
                                                    return (
                                                        <td key={a} className="px-2 py-3 text-center">
                                                            {m.actions.includes(a) ? (
                                                                <input
                                                                    type="checkbox"
                                                                    checked={has(name)}
                                                                    disabled={!editable}
                                                                    onChange={() => toggle(name)}
                                                                    aria-label={`${m.label}: ${a}`}
                                                                    className="h-4 w-4 accent-navy-900 disabled:opacity-60"
                                                                />
                                                            ) : (
                                                                <span className="text-faint">—</span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                                <td className="px-4 py-3 text-right">
                                                    {editable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setMany(names, !all)}
                                                            className="text-xs font-semibold text-gold-700 hover:text-gold-800"
                                                        >
                                                            {all ? 'Clear' : 'All'}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {editable && (
                            <div className="flex items-center justify-end gap-3 border-t border-line px-4 py-3">
                                {isDirty && <span className="mr-auto text-[13px] text-warn">Unsaved changes</span>}
                                <button
                                    type="button"
                                    onClick={() => reset()}
                                    disabled={!isDirty}
                                    className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-cream-50 disabled:opacity-50"
                                >
                                    Reset
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing || !isDirty}
                                    className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                                >
                                    {processing ? 'Saving…' : 'Save Permissions'}
                                </button>
                            </div>
                        )}
                    </form>
                )}
            </Card>
        </AppLayout>
    );
}
