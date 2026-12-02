import { useForm, usePage } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { UploadIcon } from '../../Components/Icons';
import { ButtonLink, Card, PageHeader } from '../../Components/ui';
import type { SharedProps } from '../../types';

interface Props {
    columns: string[];
    maxRows: number;
}

const COLUMN_HELP: Record<string, string> = {
    party_name: 'Required. Must be unique.',
    mobile: 'Up to 20 characters.',
    email: 'Valid email address.',
    party_type: 'customer, supplier or both. Default: customer.',
    party_category: 'Any text, e.g. Retail.',
    gstin: '15-character GSTIN.',
    pan_number: '10-character PAN.',
    opening_balance: 'Number, 0 or more.',
    opening_balance_type: 'to_collect or to_pay. Default: to_collect.',
    billing_address: 'Any text.',
    shipping_address: 'Any text.',
    credit_period: 'Days, whole number.',
    credit_limit: 'Number, 0 or more.',
};

export default function PartyImport({ columns, maxRows }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const problems = flash?.importProblems ?? [];

    const { data, setData, post, processing, errors, progress } = useForm<{ file: File | null }>({
        file: null,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/parties/import', { forceFormData: true, preserveScroll: true });
    };

    return (
        <AppLayout title="Bulk Upload Parties" breadcrumb="Bulk Upload Parties">
            <PageHeader
                title="Bulk Upload Parties"
                subtitle={`Add up to ${maxRows.toLocaleString('en-IN')} parties at once from a CSV file`}
                actions={
                    <ButtonLink href="/parties" variant="secondary">
                        Back to Parties
                    </ButtonLink>
                }
            />

            <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">

                <Card title="1. Download the template">
                    <div className="p-4 text-[13px] text-muted">
                        <p>
                            Open it in Excel or Google Sheets, replace the two sample rows with your parties, and save
                            it as <b>CSV</b>.
                        </p>
                        <a
                            href="/parties/import/template"
                            className="mt-4 inline-flex items-center gap-2 rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Download CSV template
                        </a>

                        <table className="mt-5 w-full text-left text-xs">
                            <tbody>
                                {columns.map((col) => (
                                    <tr key={col} className="border-t border-line-soft">
                                        <td className="py-2 pr-3 font-mono text-ink">{col}</td>
                                        <td className="py-2 text-muted">{COLUMN_HELP[col]}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card title="2. Upload your file">
                    <form onSubmit={submit} className="p-4">
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line-strong bg-cream-50 px-4 py-10 text-center transition hover:border-gold-500">
                            <span className="text-gold-700">
                                <UploadIcon />
                            </span>
                            <span className="mt-3 text-[13px] font-medium text-ink">
                                {data.file ? data.file.name : 'Choose a .csv file'}
                            </span>
                            <span className="mt-1 text-xs text-faint">Max 5 MB</span>
                            <input
                                type="file"
                                accept=".csv,text/csv"
                                className="sr-only"
                                onChange={(e) => setData('file', e.target.files?.[0] ?? null)}
                            />
                        </label>

                        {errors.file && <p className="mt-3 text-[13px] font-medium text-danger">{errors.file}</p>}

                        {progress && (
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                                <div className="h-full bg-navy-900" style={{ width: `${progress.percentage}%` }} />
                            </div>
                        )}

                        <p className="mt-4 text-xs text-faint">
                            If any row has a problem, nothing is imported and every problem is listed below, so you can
                            fix the file and upload it again.
                        </p>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="submit"
                                disabled={!data.file || processing}
                                className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-50"
                            >
                                {processing ? 'Uploading…' : 'Upload & Import'}
                            </button>
                        </div>
                    </form>
                </Card>

            </div>

            {problems.length > 0 && (
                <div className="mt-5">
                    <Card title={`Problems found (${problems.length})`}>
                        <div className="max-h-[420px] overflow-y-auto">
                            <table className="w-full text-[13px]">
                                <thead className="sticky top-0 bg-cream-50">
                                    <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-muted">
                                        <th className="w-24 px-4 py-2.5">Row</th>
                                        <th className="px-4 py-2.5">Problem</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {problems.map((p) => (
                                        <tr key={p.row} className="border-b border-line-soft align-top">
                                            <td className="px-4 py-2.5 font-semibold text-ink">{p.row}</td>
                                            <td className="px-4 py-2.5 text-danger">
                                                {p.messages.map((m, i) => (
                                                    <div key={i}>{m}</div>
                                                ))}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}
        </AppLayout>
    );
}
