import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, Card, PageHeader, StatCard, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, amt, period, qty, td, tfoot, th } from '../../Components/reports';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };
type RateRow = Tax & { rate: number };
type HsnRow = Tax & { hsn: string; description: string; unit: string; rate: number; qty: number };

interface Props {
    outward: RateRow[];
    inward: RateRow[];
    outTotals: Tax;
    inTotals: Tax;
    hsn: HsnRow[];
    filters: { from: string; to: string };
    meta: ReportMeta;
}

function RateTable({ title, rows, totals }: { title: string; rows: RateRow[]; totals: Tax }) {
    return (
        <Card title={title}>
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead className="bg-cream-50">
                        <tr className="border-b border-line text-left">
                            <th className={th}>GST Rate</th>
                            <th className={`${th} text-right`}>Taxable</th>
                            <th className={`${th} text-right`}>CGST</th>
                            <th className={`${th} text-right`}>SGST</th>
                            <th className={`${th} text-right`}>IGST</th>
                            <th className={`${th} text-right`}>Total Tax</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-xs text-faint">
                                    Nothing in this period.
                                </td>
                            </tr>
                        )}
                        {rows.map((r) => (
                            <tr key={r.rate} className="border-b border-line-soft">
                                <td className={`${td} font-medium text-ink`}>{r.rate}%</td>
                                <td className={`${td} text-right`}>{amt(r.taxable)}</td>
                                <td className={`${td} text-right`}>{amt(r.cgst)}</td>
                                <td className={`${td} text-right`}>{amt(r.sgst)}</td>
                                <td className={`${td} text-right`}>{amt(r.igst)}</td>
                                <td className={`${td} text-right font-semibold text-ink`}>{amt(r.tax)}</td>
                            </tr>
                        ))}
                    </tbody>
                    {rows.length > 0 && (
                        <tfoot>
                            <tr className={tfoot}>
                                <td className={`${td} text-ink`}>Total</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.taxable)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.cgst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.sgst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.igst)}</td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.tax)}</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </Card>
    );
}

export default function GstReport({ outward, inward, outTotals, inTotals, hsn, filters, meta }: Props) {
    const net = {
        cgst: outTotals.cgst - inTotals.cgst,
        sgst: outTotals.sgst - inTotals.sgst,
        igst: outTotals.igst - inTotals.igst,
        tax: outTotals.tax - inTotals.tax,
    };

    return (
        <AppLayout title="GST Summary" breadcrumb="GST Summary">
            <PageHeader
                title="GST Summary"
                subtitle={`Output vs input tax · ${period(filters)}`}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url="/reports/gst" filters={filters} meta={meta} />

            <PrintHeading meta={meta} title="GST Summary" period={period(filters)} />

            <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <StatCard label="Output GST (Sales)" value={formatCurrency(outTotals.tax)} />
                <StatCard label="Input GST (Purchases)" value={formatCurrency(inTotals.tax)} tone="green" />
                <StatCard
                    label={net.tax >= 0 ? 'Net GST Payable' : 'Net Input Credit'}
                    value={formatCurrency(Math.abs(net.tax))}
                    tone={net.tax >= 0 ? 'amber' : 'green'}
                />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
                <RateTable title="Outward Supplies (Sales)" rows={outward} totals={outTotals} />
                <RateTable title="Inward Supplies (Purchases)" rows={inward} totals={inTotals} />
            </div>

            <div className="mt-4">
                <Card title="Net GST">
                    <div className="grid grid-cols-2 gap-3 p-4 text-xs sm:grid-cols-4">
                        {(['cgst', 'sgst', 'igst', 'tax'] as const).map((k) => (
                            <div key={k}>
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{k === 'tax' ? 'Total' : k}</div>
                                <div className={`mt-0.5 text-sm font-semibold ${net[k] >= 0 ? 'text-ink' : 'text-success'}`}>
                                    {amt(Math.abs(net[k]))} {net[k] >= 0 ? 'payable' : 'credit'}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            <div className="mt-4">
                <Card title={`HSN Summary of Sales (${hsn.length})`}>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-cream-50">
                                <tr className="border-b border-line text-left">
                                    <th className={th}>HSN</th>
                                    <th className={th}>Description</th>
                                    <th className={th}>Unit</th>
                                    <th className={`${th} text-right`}>Qty</th>
                                    <th className={`${th} text-right`}>Rate</th>
                                    <th className={`${th} text-right`}>Taxable</th>
                                    <th className={`${th} text-right`}>CGST</th>
                                    <th className={`${th} text-right`}>SGST</th>
                                    <th className={`${th} text-right`}>IGST</th>
                                    <th className={`${th} text-right`}>Total Tax</th>
                                </tr>
                            </thead>
                            <tbody>
                                {hsn.length === 0 && (
                                    <tr>
                                        <td colSpan={10} className="px-4 py-8 text-center text-xs text-faint">
                                            No sales in this period.
                                        </td>
                                    </tr>
                                )}
                                {hsn.map((r) => (
                                    <tr key={`${r.hsn}-${r.rate}`} className="border-b border-line-soft">
                                        <td className={`${td} font-mono text-ink`}>{r.hsn}</td>
                                        <td className={`${td} max-w-[240px] truncate`}>{r.description}</td>
                                        <td className={td}>{r.unit}</td>
                                        <td className={`${td} text-right`}>{qty(r.qty)}</td>
                                        <td className={`${td} text-right`}>{r.rate}%</td>
                                        <td className={`${td} text-right`}>{amt(r.taxable)}</td>
                                        <td className={`${td} text-right`}>{amt(r.cgst)}</td>
                                        <td className={`${td} text-right`}>{amt(r.sgst)}</td>
                                        <td className={`${td} text-right`}>{amt(r.igst)}</td>
                                        <td className={`${td} text-right font-semibold text-ink`}>{amt(r.tax)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </AppLayout>
    );
}
