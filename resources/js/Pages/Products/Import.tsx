import { useForm, usePage } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { UploadIcon } from '../../Components/Icons';
import { useCan } from '../../Components/can';
import { ButtonLink, Card, PageHeader } from '../../Components/ui';
import type { SharedProps } from '../../types';

interface Props {
    columns: string[];
    maxRows: number;
    taxRates: number[];
}

export default function ProductImport({ columns, maxRows, taxRates }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const problems = flash?.importProblems ?? [];
    const can = useCan();

    const help: Record<string, string> = {
        code: 'Required. Unique product code, e.g. HUL-LUX100.',
        name: 'Required. Product name.',
        company: 'Required for new products. Company code or name from your Companies list, e.g. HUL.',
        hsn_code: '4 to 8 digits.',
        unit: 'PCS, BOX, KG… Default: PCS.',
        price: 'Required. Selling price per unit.',
        purchase_price: 'Optional. Buying price per unit.',
        tax_percent: `GST rate: ${taxRates.join(', ')}. Default: your business default.`,
        stock: 'Stock in hand. Default: 0.',
        low_stock_level: 'Optional. Alert when stock falls to this.',
    };

    const { data, setData, post, processing, errors, progress } = useForm<{ file: File | null; update_existing: boolean }>({
        file: null,
        update_existing: false,
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/products/import', { forceFormData: true, preserveScroll: true });
    };

    return (
        <AppLayout title="Bulk Upload Products" breadcrumb="Bulk Upload Products">
            <PageHeader
                title="Bulk Upload Products"
                subtitle={`Add or update up to ${maxRows.toLocaleString('en-IN')} products at once from a CSV file`}
                actions={
                    <ButtonLink href="/products" variant="secondary">
                        Back to Products
                    </ButtonLink>
                }
            />

            <div className="grid gap-4 xl:grid-cols-2">
                <Card title="1. Download the template">
                    <div className="p-4 text-[13px] text-muted">
                        <p>
                            Open it in Excel or Google Sheets, replace the two sample rows with your products, and save it as <b>CSV</b>. Only{' '}
                            <span className="font-mono text-ink">code</span>, <span className="font-mono text-ink">name</span>,{' '}
                            <span className="font-mono text-ink">price</span> are required, plus <span className="font-mono text-ink">company</span> for new products. Add your companies in <b>Products → Companies</b> first.
                        </p>
                        <a
                            href="/products/import/template"
                            className="mt-4 inline-flex items-center gap-2 rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Download CSV template
                        </a>

                        <table className="mt-5 w-full text-left text-xs">
                            <tbody>
                                {columns.map((col) => (
                                    <tr key={col} className="border-t border-line-soft">
                                        <td className="py-2 pr-3 font-mono text-ink">{col}</td>
                                        <td className="py-2 text-muted">{help[col]}</td>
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
                            <span className="mt-3 text-[13px] font-medium text-ink">{data.file ? data.file.name : 'Choose a .csv file'}</span>
                            <span className="mt-1 text-xs text-faint">Max 5 MB</span>
                            <input
                                type="file"
                                accept=".csv,text/csv"
                                className="sr-only"
                                onChange={(e) => setData('file', e.target.files?.[0] ?? null)}
                            />
                        </label>

                        {can('products.edit') && (
                            <label className="mt-4 flex cursor-pointer items-start gap-2 text-[13px] text-ink-soft">
                                <input
                                    type="checkbox"
                                    checked={data.update_existing}
                                    onChange={(e) => setData('update_existing', e.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-navy-900"
                                />
                                <span>
                                    <span className="font-medium text-ink">Update existing products</span>
                                    <span className="block text-xs text-muted">
                                        Rows whose code already exists update that product (price, stock, etc.). Blank cells keep the current
                                        value. Without this, existing codes are reported as problems.
                                    </span>
                                </span>
                            </label>
                        )}

                        {errors.file && <p className="mt-3 text-[13px] font-medium text-danger">{errors.file}</p>}

                        {progress && (
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                                <div className="h-full bg-navy-900" style={{ width: `${progress.percentage}%` }} />
                            </div>
                        )}

                        <p className="mt-4 text-xs text-faint">
                            If any row has a problem, nothing is imported and every problem is listed below, so you can fix the file and
                            upload it again.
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
                <div className="mt-4">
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
