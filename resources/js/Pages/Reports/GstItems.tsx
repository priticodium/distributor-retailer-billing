import { StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, ReportTable, amt, qty } from '../../Components/reports';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };

interface Line extends Tax {
    id: number;
    invoice_id: number;
    invoice_no: string;
    date: string;
    party: string | null;
    gstin: string | null;
    pos_name: string;
    name: string;
    hsn: string;
    unit: string;
    qty: number;
    rate: number;
}

interface Props {
    type: 'sales' | 'purchase';
    title: string;
    rows: Line[];
    totals: Tax;
    filters: { from: string; to: string };
    meta: ReportMeta;
}

export default function GstItems({ type, title, rows, totals, filters, meta }: Props) {
    return (
        <ReportPage title={title} url={`/reports/gst-items/${type}`} filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <StatCard label="Taxable Value" value={formatCurrency(totals.taxable)} />
                <StatCard label="GST" value={formatCurrency(totals.tax)} tone="amber" />
                <StatCard label="Value incl. GST" value={formatCurrency(totals.taxable + totals.tax)} tone="green" />
            </div>
            <ReportTable
                rows={rows}
                rowKey={(r) => r.id}
                empty="No invoice lines in this period."
                cols={[
                    { label: 'Invoice', cell: (r) => <a href={`/invoices/${r.invoice_id}`} className="font-medium text-ink hover:underline">{r.invoice_no}</a> },
                    { label: 'Date', cell: (r) => r.date },
                    { label: 'Party', cell: (r) => r.party, className: 'max-w-[160px] truncate' },
                    { label: 'GSTIN', cell: (r) => <span className="font-mono text-[11px]">{r.gstin || '—'}</span> },
                    { label: 'Item', cell: (r) => r.name, className: 'max-w-[180px] truncate text-ink' },
                    { label: 'HSN', cell: (r) => <span className="font-mono">{r.hsn || '—'}</span> },
                    { label: 'Qty', right: true, cell: (r) => `${qty(r.qty)} ${r.unit}` },
                    { label: 'Rate', right: true, cell: (r) => `${r.rate}%` },
                    { label: 'Taxable', right: true, cell: (r) => amt(r.taxable), total: amt(totals.taxable) },
                    { label: 'CGST', right: true, cell: (r) => amt(r.cgst), total: amt(totals.cgst) },
                    { label: 'SGST', right: true, cell: (r) => amt(r.sgst), total: amt(totals.sgst) },
                    { label: 'IGST', right: true, cell: (r) => amt(r.igst), total: amt(totals.igst) },
                    { label: 'Total', right: true, cell: (r) => amt(r.taxable + r.tax), total: amt(totals.taxable + totals.tax), className: 'font-semibold text-ink' },
                ]}
            />
        </ReportPage>
    );
}
