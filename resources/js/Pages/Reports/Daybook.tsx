import { Link } from '@inertiajs/react';
import { StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, ReportTable, amt } from '../../Components/reports';

interface Row {
    key: string;
    date: string;
    type: string;
    number: string;
    party: string | null;
    link: string | null;
    amount: number;
    in: number;
    out: number;
}

interface Props {
    rows: Row[];
    totals: { sales: number; purchases: number; in: number; out: number };
    filters: { from: string; to: string };
    meta: ReportMeta;
}

const TONE: Record<string, string> = { Sale: 'text-gold-700', Purchase: 'text-navy-900' };

export default function Daybook({ rows, totals, filters, meta }: Props) {
    return (
        <ReportPage title="Daybook" url="/reports/daybook" filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Sales" value={formatCurrency(totals.sales)} />
                <StatCard label="Purchases" value={formatCurrency(totals.purchases)} />
                <StatCard label="Money In" value={formatCurrency(totals.in)} tone="green" />
                <StatCard label="Money Out" value={formatCurrency(totals.out)} tone="amber" />
            </div>
            <ReportTable
                rows={rows}
                rowKey={(r) => r.key}
                empty="No transactions on this day."
                cols={[
                    { label: 'Date', cell: (r) => r.date },
                    { label: 'Type', cell: (r) => <span className={`font-medium ${TONE[r.type] ?? ''}`}>{r.type}</span> },
                    {
                        label: 'Number',
                        cell: (r) =>
                            r.link ? (
                                <Link href={r.link} className="font-medium text-ink hover:underline">
                                    {r.number}
                                </Link>
                            ) : (
                                <span className="font-medium text-ink">{r.number}</span>
                            ),
                    },
                    { label: 'Party', cell: (r) => r.party, className: 'max-w-[220px] truncate' },
                    { label: 'Amount', right: true, cell: (r) => amt(r.amount) },
                    { label: 'Money In', right: true, cell: (r) => (r.in ? <span className="text-success">{amt(r.in)}</span> : ''), total: amt(totals.in) },
                    { label: 'Money Out', right: true, cell: (r) => (r.out ? <span className="text-danger">{amt(r.out)}</span> : ''), total: amt(totals.out) },
                ]}
            />
        </ReportPage>
    );
}
