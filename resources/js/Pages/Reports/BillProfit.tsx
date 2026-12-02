import { StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, ReportTable, amt } from '../../Components/reports';

interface Row {
    id: number;
    invoice_no: string;
    date: string;
    party: string | null;
    sale: number;
    cost: number;
    profit: number;
    margin: number;
    missing_cost: number;
}

interface Props {
    rows: Row[];
    totals: { sale: number; cost: number; profit: number; margin: number };
    missing: number;
    filters: { from: string; to: string };
    meta: ReportMeta;
}

export default function BillProfit({ rows, totals, missing, filters, meta }: Props) {
    return (
        <ReportPage title="Bill Wise Profit" url="/reports/bill-profit" filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Sales (excl. GST)" value={formatCurrency(totals.sale)} />
                <StatCard label="Cost" value={formatCurrency(totals.cost)} />
                <StatCard label="Profit" value={formatCurrency(totals.profit)} tone={totals.profit >= 0 ? 'green' : 'amber'} />
                <StatCard label="Margin" value={`${totals.margin}%`} />
            </div>

            {missing > 0 && (
                <p className="mb-3 rounded-md border border-warn/30 bg-warn-50 px-3 py-2 text-xs text-warn print:hidden">
                    {missing} invoice line(s) were typed in by hand, not picked from the product master, so their cost is unknown and counted as 0.
                    Profit on those bills is overstated.
                </p>
            )}

            <ReportTable
                rows={rows}
                rowKey={(r) => r.id}
                empty="No sales invoices in this period."
                cols={[
                    { label: 'Invoice', cell: (r) => <a href={`/invoices/${r.id}`} className="font-medium text-ink hover:underline">{r.invoice_no}</a> },
                    { label: 'Date', cell: (r) => r.date },
                    { label: 'Party', cell: (r) => r.party, className: 'max-w-[220px] truncate' },
                    { label: 'Sale', right: true, cell: (r) => amt(r.sale), total: amt(totals.sale) },
                    {
                        label: 'Cost',
                        right: true,
                        cell: (r) => (
                            <>
                                {amt(r.cost)}
                                {r.missing_cost > 0 && <span className="ml-1 text-warn" title="Some lines have no cost">*</span>}
                            </>
                        ),
                        total: amt(totals.cost),
                    },
                    {
                        label: 'Profit',
                        right: true,
                        cell: (r) => <span className={r.profit < 0 ? 'font-semibold text-danger' : 'font-semibold text-success'}>{amt(r.profit)}</span>,
                        total: amt(totals.profit),
                    },
                    { label: 'Margin', right: true, cell: (r) => `${r.margin}%`, total: `${totals.margin}%` },
                ]}
            />
            <p className="mt-2 text-[11px] text-faint">Cost uses each product’s current purchase price. Bill discount is spread before GST.</p>
        </ReportPage>
    );
}
