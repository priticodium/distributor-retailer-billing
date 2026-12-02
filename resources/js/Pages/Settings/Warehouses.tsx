import { router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import { PlusIcon } from '../../Components/Icons';
import { Card, EmptyRow, Field, Th, inputClass } from '../../Components/ui';
import { StatusBadge } from '../Users/Index';
import { FormButtons } from './Branches';
import SettingsLayout, { StateSelect, Toggle } from './SettingsLayout';

interface WarehouseRow {
    id: number;
    name: string;
    code: string | null;
    branch_id: number | null;
    branch: string | null;
    address: string | null;
    city: string | null;
    state_code: string | null;
    state: string | null;
    pincode: string | null;
    contact_person: string | null;
    phone: string | null;
    is_default: boolean;
    is_active: boolean;
}

interface Props {
    warehouses: WarehouseRow[];
    branches: { id: number; name: string }[];
    states: { code: string; name: string }[];
    canEdit: boolean;
}

export default function SettingsWarehouses({ warehouses, branches, states, canEdit }: Props) {
    const [editing, setEditing] = useState<WarehouseRow | 'new' | null>(null);
    const pageErrors = usePage().props.errors as Record<string, string>;

    const toggle = (w: WarehouseRow) => {
        if (confirm(`${w.is_active ? 'Deactivate' : 'Activate'} ${w.name}?`)) {
            router.patch(`/settings/warehouses/${w.id}/toggle`, {}, { preserveScroll: true });
        }
    };

    return (
        <SettingsLayout
            title="Warehouse Management"
            subtitle="Godowns and stock locations"
            canEdit={canEdit}
            actions={
                canEdit && (
                    <button
                        type="button"
                        onClick={() => setEditing('new')}
                        className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                    >
                        <PlusIcon />
                        Add Warehouse
                    </button>
                )
            }
        >
            {pageErrors.is_default && !editing && (
                <div className="mb-4 rounded-lg bg-danger-50 px-4 py-3 text-[13px] text-danger">{pageErrors.is_default}</div>
            )}

            {editing && (
                <div className="mb-4">
                    <WarehouseForm
                        key={editing === 'new' ? 'new' : editing.id}
                        warehouse={editing === 'new' ? null : editing}
                        branches={branches}
                        states={states}
                        onClose={() => setEditing(null)}
                    />
                </div>
            )}

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Warehouse</Th>
                                <Th>Branch</Th>
                                <Th>Location</Th>
                                <Th>Contact</Th>
                                <Th>Status</Th>
                                {canEdit && <Th right>Actions</Th>}
                            </tr>
                        </thead>
                        <tbody>
                            {warehouses.length === 0 && <EmptyRow colSpan={6}>No warehouses yet</EmptyRow>}
                            {warehouses.map((w) => (
                                <tr key={w.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="px-3 py-2.5">
                                        <p className="text-[13px] font-semibold text-ink">
                                            {w.name}
                                            {w.code && <span className="ml-2 text-xs font-normal text-faint">{w.code}</span>}
                                            {w.is_default && (
                                                <span className="ml-2 rounded-full bg-navy-900 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                                                    Default
                                                </span>
                                            )}
                                        </p>
                                    </td>
                                    <td className="px-3 py-2.5 text-[13px] text-ink-soft">{w.branch ?? '—'}</td>
                                    <td className="px-3 py-2.5 text-[13px] text-muted">{[w.city, w.state].filter(Boolean).join(', ') || '—'}</td>
                                    <td className="px-3 py-2.5 text-[13px] text-muted">{[w.contact_person, w.phone].filter(Boolean).join(' · ') || '—'}</td>
                                    <td className="px-3 py-2.5">
                                        <StatusBadge active={w.is_active} />
                                    </td>
                                    {canEdit && (
                                        <td className="px-3 py-2.5 text-right text-[13px]">
                                            <div className="flex justify-end gap-3">
                                                <button type="button" onClick={() => setEditing(w)} className="font-semibold text-gold-700 hover:text-gold-800">
                                                    Edit
                                                </button>
                                                {!w.is_default && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggle(w)}
                                                        className={`font-semibold ${w.is_active ? 'text-danger' : 'text-success'}`}
                                                    >
                                                        {w.is_active ? 'Deactivate' : 'Activate'}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </SettingsLayout>
    );
}

function WarehouseForm({
    warehouse,
    branches,
    states,
    onClose,
}: {
    warehouse: WarehouseRow | null;
    branches: { id: number; name: string }[];
    states: { code: string; name: string }[];
    onClose: () => void;
}) {
    const { data, setData, post, put, processing, errors } = useForm({
        name: warehouse?.name ?? '',
        code: warehouse?.code ?? '',
        branch_id: warehouse?.branch_id ? String(warehouse.branch_id) : branches[0] ? String(branches[0].id) : '',
        address: warehouse?.address ?? '',
        city: warehouse?.city ?? '',
        state_code: warehouse?.state_code ?? '',
        pincode: warehouse?.pincode ?? '',
        contact_person: warehouse?.contact_person ?? '',
        phone: warehouse?.phone ?? '',
        is_default: warehouse?.is_default ?? false,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (warehouse) put(`/settings/warehouses/${warehouse.id}`, opts);
        else post('/settings/warehouses', opts);
    };

    return (
        <Card title={warehouse ? `Edit ${warehouse.name}` : 'New warehouse'}>
            <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-3">
                <Field label="Warehouse name" required error={errors.name}>
                    <input value={data.name} onChange={(e) => setData('name', e.target.value)} autoFocus className={inputClass} />
                </Field>
                <Field label="Code" error={errors.code}>
                    <input value={data.code} onChange={(e) => setData('code', e.target.value.toUpperCase())} className={inputClass} />
                </Field>
                <Field label="Branch" error={errors.branch_id}>
                    <select value={data.branch_id} onChange={(e) => setData('branch_id', e.target.value)} className={inputClass}>
                        <option value="">Not linked</option>
                        {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="Address" error={errors.address} className="md:col-span-3">
                    <input value={data.address} onChange={(e) => setData('address', e.target.value)} className={inputClass} />
                </Field>
                <Field label="City" error={errors.city}>
                    <input value={data.city} onChange={(e) => setData('city', e.target.value)} className={inputClass} />
                </Field>
                <Field label="State" error={errors.state_code}>
                    <StateSelect value={data.state_code} onChange={(v) => setData('state_code', v)} states={states} className={inputClass} />
                </Field>
                <Field label="PIN code" error={errors.pincode}>
                    <input value={data.pincode} onChange={(e) => setData('pincode', e.target.value.replace(/\D/g, ''))} maxLength={6} className={inputClass} />
                </Field>
                <Field label="Contact person" error={errors.contact_person}>
                    <input value={data.contact_person} onChange={(e) => setData('contact_person', e.target.value)} className={inputClass} />
                </Field>
                <Field label="Phone" error={errors.phone}>
                    <input value={data.phone} onChange={(e) => setData('phone', e.target.value)} className={inputClass} />
                </Field>
                <div className="self-end pb-2">
                    <Toggle
                        checked={data.is_default}
                        onChange={(v) => setData('is_default', v)}
                        disabled={warehouse?.is_default}
                        label="Default warehouse"
                    />
                </div>
                <FormButtons processing={processing} onClose={onClose} label={warehouse ? 'Save Warehouse' : 'Add Warehouse'} />
            </form>
        </Card>
    );
}
