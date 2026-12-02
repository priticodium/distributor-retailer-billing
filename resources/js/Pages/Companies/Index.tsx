import { Link, router, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { PlusIcon } from '../../Components/Icons';
import { useCan } from '../../Components/can';
import { Card, EmptyRow, Field, PageHeader, SearchBox, Th, inputClass } from '../../Components/ui';
import { StatusBadge } from '../Users/Index';

interface CompanyRow {
    id: number;
    name: string;
    code: string;
    is_active: boolean;
    products: number;
}

interface Props {
    companies: CompanyRow[];
    filters: { search: string };
}

export default function CompaniesIndex({ companies, filters }: Props) {
    const can = useCan();
    const canEdit = can('products.edit');
    const [editing, setEditing] = useState<CompanyRow | 'new' | null>(null);

    const toggle = (c: CompanyRow) => {
        const note = c.is_active && c.products > 0 ? ` Its ${c.products} product(s) stay, but it won't be offered for new products.` : '';
        if (confirm(`${c.is_active ? 'Deactivate' : 'Activate'} ${c.name}?${note}`)) {
            router.patch(`/companies/${c.id}/toggle`, {}, { preserveScroll: true });
        }
    };

    return (
        <AppLayout title="Companies" breadcrumb="Companies">
            <PageHeader
                title="Companies"
                subtitle="Manufacturers and brands you stock. Pick them on each product."
                actions={
                    can('products.create') && (
                        <button
                            type="button"
                            onClick={() => setEditing('new')}
                            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800"
                        >
                            <PlusIcon />
                            Add Company
                        </button>
                    )
                }
            />

            {editing && (
                <div className="mb-4">
                    <CompanyForm
                        key={editing === 'new' ? 'new' : editing.id}
                        company={editing === 'new' ? null : editing}
                        onClose={() => setEditing(null)}
                    />
                </div>
            )}

            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
                    <SearchBox url="/companies" initial={filters.search} placeholder="Search name or code" />
                    <span className="ml-auto text-xs text-muted">{companies.length} companies</span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Code</Th>
                                <Th>Company name</Th>
                                <Th right>Products</Th>
                                <Th>Status</Th>
                                {canEdit && <Th right>Actions</Th>}
                            </tr>
                        </thead>
                        <tbody>
                            {companies.length === 0 && (
                                <EmptyRow colSpan={canEdit ? 5 : 4}>
                                    {filters.search ? 'No companies match your search.' : 'No companies yet. Add the brands you stock.'}
                                </EmptyRow>
                            )}
                            {companies.map((c) => (
                                <tr key={c.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-ink">{c.code}</td>
                                    <td className="px-3 py-2.5 text-[13px] font-medium text-ink">{c.name}</td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">
                                        {c.products > 0 ? (
                                            <Link href={`/products?company=${c.id}`} className="font-semibold text-gold-700 hover:text-gold-800">
                                                {c.products}
                                            </Link>
                                        ) : (
                                            <span className="text-faint">0</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <StatusBadge active={c.is_active} />
                                    </td>
                                    {canEdit && (
                                        <td className="px-3 py-2.5 text-right text-[13px]">
                                            <div className="flex justify-end gap-3">
                                                <button type="button" onClick={() => setEditing(c)} className="font-semibold text-gold-700 hover:text-gold-800">
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => toggle(c)}
                                                    className={`font-semibold ${c.is_active ? 'text-danger' : 'text-success'}`}
                                                >
                                                    {c.is_active ? 'Deactivate' : 'Activate'}
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </AppLayout>
    );
}

function CompanyForm({ company, onClose }: { company: CompanyRow | null; onClose: () => void }) {
    const { data, setData, post, put, processing, errors } = useForm({
        name: company?.name ?? '',
        code: company?.code ?? '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (company) put(`/companies/${company.id}`, opts);
        else post('/companies', opts);
    };

    return (
        <Card title={company ? `Edit ${company.name}` : 'New company'}>
            <form onSubmit={submit} className="grid items-start gap-4 p-4 md:grid-cols-[1fr_200px_auto]">
                <Field label="Company name" required error={errors.name}>
                    <input
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="e.g. Hindustan Unilever"
                        autoFocus
                        className={inputClass}
                    />
                </Field>
                <Field label="Company code" required error={errors.code}>
                    <input
                        value={data.code}
                        onChange={(e) => setData('code', e.target.value.toUpperCase().replace(/\s/g, ''))}
                        placeholder="e.g. HUL"
                        maxLength={20}
                        className={`${inputClass} font-mono uppercase`}
                    />
                </Field>
                <div className="flex gap-2 md:pt-[22px]">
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
                        {processing ? 'Saving…' : company ? 'Save Company' : 'Add Company'}
                    </button>
                </div>
            </form>
        </Card>
    );
}
