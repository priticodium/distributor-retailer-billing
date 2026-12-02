import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Card, Field, inputClass } from '../../Components/ui';
import SettingsLayout, { SaveBar, Toggle } from './SettingsLayout';

interface Series {
    document: string;
    label: string;
    prefix: string;
    separator: string;
    include_year: boolean;
    padding: number;
    start_number: number;
}

interface Props {
    series: Series[];
    yearLabel: string;
    nextNumbers: Record<string, string>;
    settings: {
        default_due_days: number;
        invoice_terms: string | null;
        invoice_footer: string | null;
        signatory_label: string;
        show_bank_on_invoice: boolean;
        invoice_bank_account_id: number | null;
    };
    bankAccounts: { id: number; name: string }[];
    canEdit: boolean;
}

const cell = 'w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-gold-500 disabled:bg-cream-50';

export default function SettingsInvoice({ series, yearLabel, nextNumbers, settings, bankAccounts, canEdit }: Props) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        series: series.map((s) => ({ ...s, separator: s.separator ?? '' })),
        default_due_days: String(settings.default_due_days),
        invoice_terms: settings.invoice_terms ?? '',
        invoice_footer: settings.invoice_footer ?? '',
        signatory_label: settings.signatory_label,
        show_bank_on_invoice: settings.show_bank_on_invoice,
        invoice_bank_account_id: settings.invoice_bank_account_id ? String(settings.invoice_bank_account_id) : '',
    });

    const err = errors as Record<string, string | undefined>;
    const ro = !canEdit;

    const setRow = (i: number, patch: Partial<Series>) =>
        setData('series', data.series.map((s, j) => (j === i ? { ...s, ...patch } : s)));

    const sample = (s: Series) => {
        const sep = s.separator ?? '';
        const year = s.include_year ? yearLabel + sep : '';
        return `${s.prefix.toUpperCase()}${sep}${year}${String(s.start_number || 1).padStart(Number(s.padding) || 0, '0')}`;
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/invoice', { preserveScroll: true });
    };

    return (
        <SettingsLayout title="Invoice Settings" subtitle="Numbering, terms and what prints on your invoices" canEdit={canEdit}>
            <form onSubmit={submit} className="max-w-5xl space-y-4">
                <Card title="Document numbering">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[860px]">
                            <thead>
                                <tr className="border-b border-line bg-cream-50 text-left text-[11px] font-semibold uppercase tracking-wide text-muted">
                                    <th className="px-4 py-3">Document</th>
                                    <th className="px-2 py-3">Prefix</th>
                                    <th className="px-2 py-3">Separator</th>
                                    <th className="px-2 py-3">Year in number</th>
                                    <th className="px-2 py-3">Digits</th>
                                    <th className="px-2 py-3">Start from</th>
                                    <th className="px-4 py-3">Format</th>
                                    <th className="px-4 py-3">Next number</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.series.map((s, i) => (
                                    <tr key={s.document} className="border-b border-line-soft align-top last:border-0">
                                        <td className="px-4 py-3 text-[13px] font-semibold text-ink">{s.label}</td>
                                        <td className="w-28 px-2 py-3">
                                            <input
                                                value={s.prefix}
                                                onChange={(e) => setRow(i, { prefix: e.target.value.toUpperCase() })}
                                                maxLength={20}
                                                disabled={ro}
                                                className={cell}
                                                aria-label={`${s.label} prefix`}
                                            />
                                            {err[`series.${i}.prefix`] && <p className="mt-1 text-xs text-danger">{err[`series.${i}.prefix`]}</p>}
                                        </td>
                                        <td className="w-24 px-2 py-3">
                                            <select
                                                value={s.separator}
                                                onChange={(e) => setRow(i, { separator: e.target.value })}
                                                disabled={ro}
                                                className={cell}
                                                aria-label={`${s.label} separator`}
                                            >
                                                <option value="/">/</option>
                                                <option value="-">-</option>
                                                <option value="_">_</option>
                                                <option value="">none</option>
                                            </select>
                                        </td>
                                        <td className="w-32 px-2 py-3 pt-4">
                                            <label className="flex items-center gap-2 text-xs text-ink-soft">
                                                <input
                                                    type="checkbox"
                                                    checked={s.include_year}
                                                    onChange={(e) => setRow(i, { include_year: e.target.checked })}
                                                    disabled={ro}
                                                    className="h-4 w-4 accent-navy-900"
                                                />
                                                Restart yearly
                                            </label>
                                        </td>
                                        <td className="w-20 px-2 py-3">
                                            <select
                                                value={s.padding}
                                                onChange={(e) => setRow(i, { padding: Number(e.target.value) })}
                                                disabled={ro}
                                                className={cell}
                                                aria-label={`${s.label} digits`}
                                            >
                                                <option value={0}>Any</option>
                                                {[2, 3, 4, 5, 6].map((n) => (
                                                    <option key={n} value={n}>
                                                        {n}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="w-28 px-2 py-3">
                                            <input
                                                type="number"
                                                min={1}
                                                value={s.start_number}
                                                onChange={(e) => setRow(i, { start_number: Number(e.target.value) })}
                                                disabled={ro}
                                                className={cell}
                                                aria-label={`${s.label} start number`}
                                            />
                                            {err[`series.${i}.start_number`] && (
                                                <p className="mt-1 text-xs text-danger">{err[`series.${i}.start_number`]}</p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 pt-4 font-mono text-xs text-ink-soft">{sample(s)}</td>
                                        <td className="px-4 py-3 pt-4 font-mono text-xs font-semibold text-ink">{nextNumbers[s.document]}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="border-t border-line-soft px-4 py-2.5 text-xs text-muted">
                        Numbers are assigned automatically when an invoice or payment is saved, so they never repeat. “Start from” only
                        raises the next number; it never re-uses one already issued. Supplier bill numbers on purchase invoices are typed in
                        by you.
                    </p>
                </Card>

                <Card title="Defaults & print">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Default payment terms (days)" error={err.default_due_days}>
                            <input
                                type="number"
                                min={0}
                                max={365}
                                value={data.default_due_days}
                                onChange={(e) => setData('default_due_days', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            />
                            <p className="mt-1.5 text-xs text-muted">Sets the due date on new invoices. 0 = no due date.</p>
                        </Field>
                        <Field label="Signature label" required error={err.signatory_label}>
                            <input
                                value={data.signatory_label}
                                onChange={(e) => setData('signatory_label', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Terms and conditions" error={err.invoice_terms} className="md:col-span-2">
                            <textarea
                                rows={4}
                                value={data.invoice_terms}
                                onChange={(e) => setData('invoice_terms', e.target.value)}
                                placeholder={'1. Goods once sold will not be taken back.\n2. Interest @18% p.a. on overdue bills.'}
                                disabled={ro}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Invoice footer" error={err.invoice_footer} className="md:col-span-2">
                            <input
                                value={data.invoice_footer}
                                onChange={(e) => setData('invoice_footer', e.target.value)}
                                placeholder="Thank you for your business!"
                                maxLength={500}
                                disabled={ro}
                                className={inputClass}
                            />
                        </Field>
                        <div className="space-y-3 md:col-span-2">
                            <Toggle
                                checked={data.show_bank_on_invoice}
                                onChange={(v) => setData('show_bank_on_invoice', v)}
                                disabled={ro}
                                label="Show bank details on invoices"
                            />
                            {data.show_bank_on_invoice && (
                                <Field label="Bank account to print" error={err.invoice_bank_account_id}>
                                    <select
                                        value={data.invoice_bank_account_id}
                                        onChange={(e) => setData('invoice_bank_account_id', e.target.value)}
                                        disabled={ro}
                                        className={`${inputClass} max-w-md`}
                                    >
                                        <option value="">Select account</option>
                                        {bankAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                    {bankAccounts.length === 0 && (
                                        <p className="mt-1.5 text-xs text-muted">
                                            No bank accounts yet.{' '}
                                            <Link href="/cash-bank" className="font-semibold text-gold-700">
                                                Add one in Cash &amp; Bank
                                            </Link>
                                            .
                                        </p>
                                    )}
                                </Field>
                            )}
                        </div>
                    </div>
                </Card>

                <p className="text-xs text-muted">
                    Changes apply to new invoices. Invoices already issued keep the details they were created with.
                </p>

                <SaveBar processing={processing} isDirty={isDirty} canEdit={canEdit} />
            </form>
        </SettingsLayout>
    );
}
