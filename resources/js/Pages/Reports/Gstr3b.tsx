import { Card, StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, amt, td, th } from '../../Components/reports';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };

interface Props {
    outward: Tax;
    nil: number;
    itc: Tax;
    inwardNil: number;
    unregInter: { pos: string; pos_name: string; taxable: number; igst: number }[];
    net: { igst: number; cgst: number; sgst: number; tax: number };
    filters: { from: string; to: string };
    meta: ReportMeta;
}

function Row({ label, taxable, igst, cgst, sgst, strong = false }: { label: string; taxable?: number | null; igst?: number | null; cgst?: number | null; sgst?: number | null; strong?: boolean }) {
    const cell = (v?: number | null) => (v === undefined || v === null ? '' : amt(v));
    return (
        <tr className={`border-b border-line-soft ${strong ? 'bg-cream-50 font-semibold' : ''}`}>
            <td className={`${td} ${strong ? 'text-ink' : ''}`}>{label}</td>
            <td className={`${td} text-right`}>{cell(taxable)}</td>
            <td className={`${td} text-right`}>{cell(igst)}</td>
            <td className={`${td} text-right`}>{cell(cgst)}</td>
            <td className={`${td} text-right`}>{cell(sgst)}</td>
        </tr>
    );
}

export default function Gstr3b({ outward, nil, itc, inwardNil, unregInter, net, filters, meta }: Props) {
    const head = (
        <thead className="bg-cream-50">
            <tr className="border-b border-line text-left">
                <th className={th}>Nature of supply</th>
                <th className={`${th} text-right`}>Taxable Value</th>
                <th className={`${th} text-right`}>IGST</th>
                <th className={`${th} text-right`}>CGST</th>
                <th className={`${th} text-right`}>SGST</th>
            </tr>
        </thead>
    );

    return (
        <ReportPage title="GSTR-3B" url="/reports/gstr-3b" filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <StatCard label="Output Tax" value={formatCurrency(outward.tax)} />
                <StatCard label="Input Tax Credit" value={formatCurrency(itc.tax)} tone="green" />
                <StatCard label={net.tax >= 0 ? 'Net Tax Payable' : 'Excess Credit'} value={formatCurrency(Math.abs(net.tax))} tone="amber" />
            </div>

            <div className="space-y-4">
                <Card title="3.1 Outward supplies">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            {head}
                            <tbody>
                                <Row label="(a) Outward taxable supplies (other than zero / nil rated)" taxable={outward.taxable} igst={outward.igst} cgst={outward.cgst} sgst={outward.sgst} />
                                <Row label="(c) Other outward supplies (nil rated, exempted)" taxable={nil} />
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card title="3.2 Inter-state supplies to unregistered persons">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-cream-50">
                                <tr className="border-b border-line text-left">
                                    <th className={th}>Place of Supply</th>
                                    <th className={`${th} text-right`}>Taxable Value</th>
                                    <th className={`${th} text-right`}>IGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                {unregInter.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="px-4 py-6 text-center text-xs text-faint">
                                            None in this period.
                                        </td>
                                    </tr>
                                )}
                                {unregInter.map((r) => (
                                    <tr key={r.pos} className="border-b border-line-soft">
                                        <td className={td}>{`${r.pos}-${r.pos_name}`}</td>
                                        <td className={`${td} text-right`}>{amt(r.taxable)}</td>
                                        <td className={`${td} text-right`}>{amt(r.igst)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card title="4 Eligible ITC and 5 Exempt inward supplies">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            {head}
                            <tbody>
                                <Row label="4(A)(5) All other ITC (purchases)" igst={itc.igst} cgst={itc.cgst} sgst={itc.sgst} />
                                <Row label="5 Nil rated / exempt inward supplies" taxable={inwardNil} />
                                <Row label="Net tax payable (output − ITC)" igst={net.igst} cgst={net.cgst} sgst={net.sgst} strong />
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            <p className="mt-2 text-[11px] text-faint">
                Net figures are worked head by head; the GST portal sets off IGST credit across heads, so the final cash payable can differ.
                Reverse charge, imports and ITC reversals are not tracked yet.
            </p>
        </ReportPage>
    );
}
