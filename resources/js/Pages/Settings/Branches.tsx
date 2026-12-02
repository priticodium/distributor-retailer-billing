import { router, useForm, usePage } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import { PlusIcon } from '../../Components/Icons';
import { Card, EmptyRow, Field, Th, inputClass } from '../../Components/ui';
import { StatusBadge } from '../Users/Index';
import SettingsLayout, { StateSelect, Toggle } from './SettingsLayout';

interface BranchRow {
    id: number;
    name: string;
    code: string | null;
    gstin: string | null;
    address: string | null;
    city: string | null;
    state_code: string | null;
    state: string | null;
    pincode: string | null;
    phone: string | null;
    email: string | null;
    is_default: boolean;
    is_active: boolean;
    warehouses_count: number;
    invoices_count: number;
}

interface Props {
    branches: BranchRow[];
    states: { code: string; name: string }[];
    canEdit: boolean;
}

export default function SettingsBranches({ branches, states, canEdit }: Props) {
    const [editing, setEditing] = useState<BranchRow | 'new' | null>(null);
    const pageErrors = usePage().props.errors as Record<string, string>;

    const toggle = (b: BranchRow) => {
        if (confirm(`${b.is_active ? 'Deactivate' : 'Activate'} ${b.name}?`)) {
            router.patch(`/settings/branches/${b.id}/toggle`, {}, { preserveScroll: true });
        }
    };

    return (
        <SettingsLayout
            title="Branch Management"
            subtitle="Offices and outlets that issue invoices"
            canEdit={canEdit}
            actions={
                canEdit && (
                    <button
                        type="button"
                        onClick={() => setEditing('new')}
                        className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                    >
                        <PlusIcon />
                        Add Branch
                    </button>
                )
            }
        >
            {pageErrors.is_default && !editing && (
                <div className="mb-4 rounded-lg bg-danger-50 px-4 py-3 text-[13px] text-danger">{pageErrors.is_default}</div>
            )}

            {editing && (
                <div className="mb-4">
                    <BranchForm
                        key={editing === 'new' ? 'new' : editing.id}
                        branch={editing === 'new' ? null : editing}
                        states={states}
                        onClose={() => setEditing(null)}
                    />
                </div>
            )}

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Branch</Th>
                                <Th>GSTIN</Th>
                                <Th>Location</Th>
                                <Th right>Warehouses</Th>
                                <Th right>Invoices</Th>
                                <Th>Status</Th>
                                {canEdit && <Th right>Actions</Th>}
                            </tr>
                        </thead>
                        <tbody>
                            {branches.length === 0 && <EmptyRow colSpan={7}>No branches yet</EmptyRow>}
                            {branches.map((b) => (
                                <tr key={b.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="px-3 py-2.5">
                                        <p className="text-[13px] font-semibold text-ink">
                                            {b.name}
                                            {b.code && <span className="ml-2 text-xs font-normal text-faint">{b.code}</span>}
                                            {b.is_default && (
                                                <span className="ml-2 rounded-full bg-navy-900 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                                                    Default
                                                </span>
                                            )}
                                        </p>
                                        <p className="mt-0.5 text-xs text-muted">{[b.phone, b.email].filter(Boolean).join(' · ')}</p>
                                    </td>
                                    <td className="px-3 py-2.5 font-mono text-xs text-ink-soft">{b.gstin ?? 'Business GSTIN'}</td>
                                    <td className="px-3 py-2.5 text-[13px] text-muted">{[b.city, b.state].filter(Boolean).join(', ') || '—'}</td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">{b.warehouses_count}</td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">{b.invoices_count}</td>
                                    <td className="px-3 py-2.5">
                                        <StatusBadge active={b.is_active} />
                                    </td>
                                    {canEdit && (
                                        <td className="px-3 py-2.5 text-right text-[13px]">
                                            <div className="flex justify-end gap-3">
                                                <button type="button" onClick={() => setEditing(b)} className="font-semibold text-gold-700 hover:text-gold-800">
                                                    Edit
                                                </button>
                                                {!b.is_default && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggle(b)}
                                                        className={`font-semibold ${b.is_active ? 'text-danger' : 'text-success'}`}
                                                    >
                                                        {b.is_active ? 'Deactivate' : 'Activate'}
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

function BranchForm({ branch, states, onClose }: { branch: BranchRow | null; states: { code: string; name: string }[]; onClose: () => void }) {
    const { data, setData, post, put, processing, errors } = useForm({
        name: branch?.name ?? '',
        code: branch?.code ?? '',
        gstin: branch?.gstin ?? '',
        address: branch?.address ?? '',
        city: branch?.city ?? '',
        state_code: branch?.state_code ?? '',
        pincode: branch?.pincode ?? '',
        phone: branch?.phone ?? '',
        email: branch?.email ?? '',
        is_default: branch?.is_default ?? false,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (branch) put(`/settings/branches/${branch.id}`, opts);
        else post('/settings/branches', opts);
    };

    return (
        <Card title={branch ? `Edit ${branch.name}` : 'New branch'}>
            <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-3">
                <Field label="Branch name" required error={errors.name}>
                    <input value={data.name} onChange={(e) => setData('name', e.target.value)} autoFocus className={inputClass} />
                </Field>
                <Field label="Code" error={errors.code}>
                    <input value={data.code} onChange={(e) => setData('code', e.target.value.toUpperCase())} placeholder="e.g. PUNE" className={inputClass} />
                </Field>
                <Field label="GSTIN (if different)" error={errors.gstin}>
                    <input
                        value={data.gstin}
                        onChange={(e) => {
                            const v = e.target.value.toUpperCase();
                            const code = v.slice(0, 2);
                            setData((p) => ({ ...p, gstin: v, state_code: states.some((s) => s.code === code) ? code : p.state_code }));
                        }}
                        maxLength={15}
                        placeholder="For a branch in another state"
                        className={inputClass}
                    />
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
                <Field label="Phone" error={errors.phone}>
                    <input value={data.phone} onChange={(e) => setData('phone', e.target.value)} className={inputClass} />
                </Field>
                <Field label="Email" error={errors.email}>
                    <input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} className={inputClass} />
                </Field>
                <div className="self-end pb-2">
                    <Toggle
                        checked={data.is_default}
                        onChange={(v) => setData('is_default', v)}
                        disabled={branch?.is_default}
                        label="Default branch"
                        hint="Pre-selected on new invoices"
                    />
                    {errors.is_default && <p className="mt-1 text-xs text-danger">{errors.is_default}</p>}
                </div>
                <FormButtons processing={processing} onClose={onClose} label={branch ? 'Save Branch' : 'Add Branch'} />
            </form>
        </Card>
    );
}

export function FormButtons({ processing, onClose, label }: { processing: boolean; onClose: () => void; label: string }) {
    return (
        <div className="flex justify-end gap-3 md:col-span-3">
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
                {processing ? 'Saving…' : label}
            </button>
        </div>
    );
}
