import { useState } from 'react';
import { StatCard, formatCurrency } from '../../Components/ui';
import { Col, ReportMeta, ReportPage, ReportTable, amt, qty } from '../../Components/reports';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };

export interface InvoiceRateRow extends Tax {
    invoice_id: number;
    invoice_no: string;
    date: string;
    invoice_value: number;
    party: string | null;
    gstin: string | null;
    pos: string | null;
    pos_name: string;
    inter: boolean;
    rate: number;
}

interface B2csRow extends Tax {
    pos: string | null;
    pos_name: string;
    type: string;
    rate: number;
}

export interface HsnRow extends Tax {
    hsn: string;
    description: string;
    unit: string;
    rate: number;
    qty: number;
    value: number;
}

interface Props {
    summary: Record<'b2b' | 'b2cl' | 'b2cs' | 'total', Tax & { count: number }>;
    b2b: InvoiceRateRow[];
    b2cl: InvoiceRateRow[];
    b2cs: B2csRow[];
    hsn: HsnRow[];
    b2clLimit: number;
    business: { gstin: string | null; state: string | null };
    filters: { from: string; to: string };
    meta: ReportMeta;
}

const taxCols = <T extends Tax>(totals?: Tax): Col<T>[] => [
    { label: 'Taxable', right: true, cell: (r) => amt(r.taxable), total: totals && amt(totals.taxable) },
    { label: 'IGST', right: true, cell: (r) => amt(r.igst), total: totals && amt(totals.igst) },
    { label: 'CGST', right: true, cell: (r) => amt(r.cgst), total: totals && amt(totals.cgst) },
    { label: 'SGST', right: true, cell: (r) => amt(r.sgst), total: totals && amt(totals.sgst) },
];

export function invoiceRateCols(totals?: Tax): Col<InvoiceRateRow>[] {
    return [
        { label: 'GSTIN', cell: (r) => <span className="font-mono text-[11px]">{r.gstin || 'Unregistered'}</span> },
        { label: 'Party', cell: (r) => r.party, className: 'max-w-[200px] truncate' },
        { label: 'Invoice', cell: (r) => <a href={`/invoices/${r.invoice_id}`} className="font-medium text-ink hover:underline">{r.invoice_no}</a> },
        { label: 'Date', cell: (r) => r.date },
        { label: 'Value', right: true, cell: (r) => amt(r.invoice_value) },
        { label: 'Place of Supply', cell: (r) => (r.pos ? `${r.pos}-${r.pos_name}` : '—') },
        { label: 'Rate', right: true, cell: (r) => `${r.rate}%` },
        ...taxCols<InvoiceRateRow>(totals),
    ];
}

export function hsnCols(totals?: Tax & { value?: number }): Col<HsnRow>[] {
    return [
        { label: 'HSN', cell: (r) => <span className="font-mono text-ink">{r.hsn}</span> },
        { label: 'Description', cell: (r) => r.description, className: 'max-w-[220px] truncate' },
        { label: 'UQC', cell: (r) => r.unit },
        { label: 'Qty', right: true, cell: (r) => qty(r.qty) },
        { label: 'Total Value', right: true, cell: (r) => amt(r.value), total: totals?.value !== undefined ? amt(totals.value) : undefined },
        { label: 'Rate', right: true, cell: (r) => `${r.rate}%` },
        ...taxCols<HsnRow>(totals),
    ];
}

const TABS = [
    { key: 'b2b', label: 'B2B (registered)' },
    { key: 'b2cl', label: 'B2C Large' },
    { key: 'b2cs', label: 'B2C Small' },
    { key: 'hsn', label: 'HSN Summary' },
] as const;

export default function Gstr1({ summary, b2b, b2cl, b2cs, hsn, b2clLimit, business, filters, meta }: Props) {
    const [tab, setTab] = useState<(typeof TABS)[number]['key']>('b2b');
    const sumOf = (rows: Tax[]): Tax => ({
        taxable: rows.reduce((s, r) => s + r.taxable, 0),
        cgst: rows.reduce((s, r) => s + r.cgst, 0),
        sgst: rows.reduce((s, r) => s + r.sgst, 0),
        igst: rows.reduce((s, r) => s + r.igst, 0),
        tax: rows.reduce((s, r) => s + r.tax, 0),
    });

    return (
        <ReportPage
            title="GSTR-1 (Sales)"
            url="/reports/gstr-1"
            filters={{ ...filters, section: tab }}
            meta={meta}
            subtitle={`Outward supplies${business.gstin ? ` · GSTIN ${business.gstin}` : ''}`}
        >
            {!business.gstin && (
                <p className="mb-3 rounded-md border border-warn/30 bg-warn-50 px-3 py-2 text-xs text-warn print:hidden">
                    Your business GSTIN is not set. Add it in Setup → Business so the return shows it.
                </p>
            )}

            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={`B2B · ${summary.b2b.count} invoices`} value={formatCurrency(summary.b2b.taxable)} />
                <StatCard label={`B2C Large · ${summary.b2cl.count} invoices`} value={formatCurrency(summary.b2cl.taxable)} />
                <StatCard label="B2C Small" value={formatCurrency(summary.b2cs.taxable)} />
                <StatCard label={`Total GST · ${summary.total.count} invoices`} value={formatCurrency(summary.total.tax)} tone="amber" />
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5 print:hidden">
                {TABS.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        onClick={() => setTab(t.key)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                            tab === t.key ? 'bg-navy-900 text-white' : 'border border-line bg-white text-muted hover:text-ink'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
                <span className="ml-auto self-center text-[11px] text-faint">CSV exports the open tab</span>
            </div>

            {tab === 'b2b' && <ReportTable cols={invoiceRateCols(sumOf(b2b))} rows={b2b} rowKey={(r) => `${r.invoice_id}-${r.rate}`} empty="No sales to registered (GSTIN) parties in this period." />}
            {tab === 'b2cl' && (
                <>
                    <p className="mb-2 text-[11px] text-faint">
                        Inter-state invoices above ₹{b2clLimit.toLocaleString('en-IN')} to parties without a GSTIN.
                    </p>
                    <ReportTable cols={invoiceRateCols(sumOf(b2cl))} rows={b2cl} rowKey={(r) => `${r.invoice_id}-${r.rate}`} empty="No B2C large invoices in this period." />
                </>
            )}
            {tab === 'b2cs' && (
                <ReportTable
                    cols={[
                        { label: 'Type', cell: (r: B2csRow) => r.type },
                        { label: 'Place of Supply', cell: (r: B2csRow) => (r.pos ? `${r.pos}-${r.pos_name}` : '—') },
                        { label: 'Rate', right: true, cell: (r: B2csRow) => `${r.rate}%` },
                        ...taxCols<B2csRow>(sumOf(b2cs)),
                    ]}
                    rows={b2cs}
                    rowKey={(r) => `${r.pos}-${r.rate}`}
                    empty="No B2C small sales in this period."
                />
            )}
            {tab === 'hsn' && <ReportTable cols={hsnCols(sumOf(hsn))} rows={hsn} rowKey={(r) => `${r.hsn}-${r.rate}-${r.unit}`} />}

            <p className="mt-2 text-[11px] text-faint">
                Working report to help prepare GSTR-1. Check it against your books before filing on the GST portal.
            </p>
        </ReportPage>
    );
}
