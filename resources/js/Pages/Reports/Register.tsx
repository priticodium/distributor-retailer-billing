import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, PageHeader, StatCard, filterClass, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, StatusPill, amt, applyFilters, period, td, tfoot, th } from '../../Components/reports';

interface Row {
    id: number;
    invoice_no: string;
    date: string;
    party: string | null;
    gstin: string | null;
    place_of_supply: string | null;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    discount: number;
    total: number;
    paid: number;
    due: number;
    status: string;
}

type Totals = Record<'taxable' | 'cgst' | 'sgst' | 'igst' | 'discount' | 'total' | 'paid' | 'due', number>;

interface Props {
    type: 'sales' | 'purchase';
    title: string;
    rows: Row[];
    totals: Totals;
    filters: { from: string; to: string; party: number | null; status: string | null };
    parties: { id: number; party_name: string }[];
    meta: ReportMeta;
}

export default function RegisterReport({ type, title, rows, totals, filters, parties, meta }: Props) {
    const url = `/reports/register/${type}`;

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={`${rows.length} ${type === 'sales' ? 'invoices' : 'bills'} · ${period(filters)}`}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url={url} filters={filters} meta={meta}>
                <label className="text-xs text-muted">
                    {type === 'sales' ? 'Customer' : 'Supplier'}
                    <select
                        value={filters.party ?? ''}
                        onChange={(e) => applyFilters(url, filters, { party: e.target.value })}
                        className={`${filterClass} mt-1 block max-w-[200px]`}
                    >
                        <option value="">All</option>
                        {parties.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.party_name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="text-xs text-muted">
                    Status
                    <select
                        value={filters.status ?? ''}
                        onChange={(e) => applyFilters(url, filters, { status: e.target.value })}
                        className={`${filterClass} mt-1 block`}
                    >
                        <option value="">All</option>
                        <option value="paid">Paid</option>
                        <option value="partial">Partial</option>
                        <option value="unpaid">Unpaid</option>
                        <option value="overdue">Overdue</option>
                    </select>
                </label>
            </ReportToolbar>

            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
                <StatCard label="Taxable Value" value={formatCurrency(totals.taxable)} />
                <StatCard label="GST" value={formatCurrency(totals.cgst + totals.sgst + totals.igst)} />
                <StatCard label={type === 'sales' ? 'Received' : 'Paid'} value={formatCurrency(totals.paid)} tone="green" />
                <StatCard label="Due" value={formatCurrency(totals.due)} tone="amber" />
            </div>

            <PrintHeading meta={meta} title={title} period={period(filters)} />

            <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
                <table className="w-full">
                    <thead className="bg-cream-50">
                        <tr className="border-b border-line text-left">
                            <th className={th}>Invoice</th>
                            <th className={th}>Date</th>
                            <th className={th}>Party</th>
                            <th className={th}>GSTIN</th>
                            <th className={`${th} text-right`}>Taxable</th>
                            <th className={`${th} text-right`}>CGST</th>
                            <th className={`${th} text-right`}>SGST</th>
                            <th className={`${th} text-right`}>IGST</th>
                            <th className={`${th} text-right`}>Discount</th>
                            <th className={`${th} text-right`}>Total</th>
                            <th className={`${th} text-right`}>Paid</th>
                            <th className={`${th} text-right`}>Due</th>
                            <th className={th}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 && (
                            <tr>
                                <td colSpan={13} className="px-4 py-10 text-center text-xs text-faint">
                                    No invoices in this period.
                                </td>
                            </tr>
                        )}
                        {rows.map((r) => (
                            <tr key={r.id} className="border-b border-line-soft hover:bg-cream-50">
                                <td className={`${td} font-medium text-ink`}>
                                    <Link href={`/invoices/${r.id}`} className="hover:text-gold-700 hover:underline">
                                        {r.invoice_no}
                                    </Link>
                                </td>
                                <td className={td}>{r.date}</td>
                                <td className={`${td} max-w-[220px] truncate`}>{r.party}</td>
                                <td className={`${td} font-mono text-[11px]`}>{r.gstin || '—'}</td>
                                <td className={`${td} text-right`}>{amt(r.taxable)}</td>
                                <td className={`${td} text-right`}>{amt(r.cgst)}</td>
                                <td className={`${td} text-right`}>{amt(r.sgst)}</td>
                                <td className={`${td} text-right`}>{amt(r.igst)}</td>
                                <td className={`${td} text-right`}>{r.discount ? amt(r.discount) : '—'}</td>
                                <td className={`${td} text-right font-semibold text-ink`}>{amt(r.total)}</td>
                                <td className={`${td} text-right`}>{amt(r.paid)}</td>
                                <td className={`${td} text-right ${r.due > 0 ? 'text-danger' : ''}`}>{amt(r.due)}</td>
                                <td className={td}>
                                    <StatusPill status={r.status} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    {rows.length > 0 && (
                        <tfoot>
                            <tr className={tfoot}>
                                <td className={`${td} text-ink`} colSpan={4}>
                                    Total ({rows.length})
                                </td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.taxable)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.cgst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.sgst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.igst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.discount)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.total)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.paid)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.due)}</td>
                                <td className={td} />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </AppLayout>
    );
}
