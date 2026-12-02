import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, PageHeader, StatCard, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, amt, td, tfoot, th } from '../../Components/reports';

type Buckets = { opening: number; current: number; d1_30: number; d31_60: number; d61_90: number; d90: number; total: number };

interface Row extends Buckets {
    party_id: number;
    party: string | null;
    mobile: string | null;
    invoices: number;
    over_limit: boolean;
}

interface Props {
    type: 'receivable' | 'payable';
    rows: Row[];
    totals: Buckets;
    asOf: string;
    meta: ReportMeta;
}

const COLS: { key: keyof Buckets; label: string }[] = [
    { key: 'opening', label: 'Opening' },
    { key: 'current', label: 'Not Due' },
    { key: 'd1_30', label: '1–30 Days' },
    { key: 'd31_60', label: '31–60 Days' },
    { key: 'd61_90', label: '61–90 Days' },
    { key: 'd90', label: '90+ Days' },
];

export default function OutstandingReport({ type, rows, totals, asOf, meta }: Props) {
    const receivable = type === 'receivable';
    const title = receivable ? 'Receivables (Ageing)' : 'Payables (Ageing)';
    const overdue = totals.d1_30 + totals.d31_60 + totals.d61_90 + totals.d90;

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={`${rows.length} ${receivable ? 'customers' : 'suppliers'} with dues · as of ${asOf}`}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url="/reports/outstanding" filters={{ type }} meta={meta} dates={false}>
                <div className="inline-flex rounded-md border border-line p-0.5">
                    {(['receivable', 'payable'] as const).map((t) => (
                        <Link
                            key={t}
                            href={`/reports/outstanding${t === 'payable' ? '?type=payable' : ''}`}
                            className={`rounded px-3 py-1 text-xs font-semibold transition ${
                                type === t ? 'bg-navy-900 text-white' : 'text-muted hover:text-ink'
                            }`}
                        >
                            {t === 'receivable' ? 'To Collect' : 'To Pay'}
                        </Link>
                    ))}
                </div>
            </ReportToolbar>

            <div className="mb-4 grid gap-3 sm:grid-cols-3 print:hidden">
                <StatCard label={receivable ? 'Total to Collect' : 'Total to Pay'} value={formatCurrency(totals.total)} />
                <StatCard label="Overdue" value={formatCurrency(overdue)} tone="amber" />
                <StatCard label="Over 90 Days" value={formatCurrency(totals.d90)} tone="amber" />
            </div>

            <PrintHeading meta={meta} title={title} period={`As of ${asOf}`} />

            <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
                <table className="w-full">
                    <thead className="bg-cream-50">
                        <tr className="border-b border-line text-left">
                            <th className={th}>Party</th>
                            <th className={`${th} text-right`}>Invoices</th>
                            {COLS.map((c) => (
                                <th key={c.key} className={`${th} text-right`}>
                                    {c.label}
                                </th>
                            ))}
                            <th className={`${th} text-right`}>Total</th>
                            <th className={`${th} print:hidden`} />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 && (
                            <tr>
                                <td colSpan={COLS.length + 4} className="px-4 py-10 text-center text-xs text-faint">
                                    Nothing outstanding. All settled.
                                </td>
                            </tr>
                        )}
                        {rows.map((r) => (
                            <tr key={r.party_id} className="border-b border-line-soft hover:bg-cream-50">
                                <td className={`${td} text-ink`}>
                                    <div className="font-medium">{r.party}</div>
                                    <div className="text-[11px] text-faint">
                                        {r.mobile}
                                        {r.over_limit && <span className="ml-1.5 font-semibold text-danger">Over credit limit</span>}
                                    </div>
                                </td>
                                <td className={`${td} text-right`}>{r.invoices}</td>
                                {COLS.map((c) => (
                                    <td
                                        key={c.key}
                                        className={`${td} text-right ${r[c.key] > 0 && c.key !== 'current' && c.key !== 'opening' ? 'text-danger' : ''}`}
                                    >
                                        {r[c.key] ? amt(r[c.key]) : '—'}
                                    </td>
                                ))}
                                <td className={`${td} text-right font-semibold text-ink`}>{amt(r.total)}</td>
                                <td className={`${td} print:hidden`}>
                                    <Link href={`/reports/ledger?party=${r.party_id}`} className="text-[11px] font-semibold text-gold-700 hover:underline">
                                        Ledger
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    {rows.length > 0 && (
                        <tfoot>
                            <tr className={tfoot}>
                                <td className={`${td} text-ink`}>Total</td>
                                <td className={`${td} text-right text-ink`}>{rows.reduce((s, r) => s + r.invoices, 0)}</td>
                                {COLS.map((c) => (
                                    <td key={c.key} className={`${td} text-right text-ink`}>
                                        {amt(totals[c.key])}
                                    </td>
                                ))}
                                <td className={`${td} text-right text-ink`}>{amt(totals.total)}</td>
                                <td className={`${td} print:hidden`} />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </AppLayout>
    );
}
