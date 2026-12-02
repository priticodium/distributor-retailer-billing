import { StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, ReportTable } from '../../Components/reports';
import { InvoiceRateRow, invoiceRateCols } from './Gstr1';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };

interface Props {
    rows: InvoiceRateRow[];
    summary: Record<'registered' | 'unregistered' | 'total', Tax & { count: number }>;
    filters: { from: string; to: string };
    meta: ReportMeta;
}

export default function Gstr2({ rows, summary, filters, meta }: Props) {
    return (
        <ReportPage title="GSTR-2 (Purchase)" url="/reports/gstr-2" filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={`From registered · ${summary.registered.count} bills`} value={formatCurrency(summary.registered.taxable)} />
                <StatCard label={`From unregistered · ${summary.unregistered.count} bills`} value={formatCurrency(summary.unregistered.taxable)} />
                <StatCard label="Input Tax Credit (registered)" value={formatCurrency(summary.registered.tax)} tone="green" />
                <StatCard label="Total GST on purchases" value={formatCurrency(summary.total.tax)} tone="amber" />
            </div>
            <ReportTable cols={invoiceRateCols(summary.total)} rows={rows} rowKey={(r) => `${r.invoice_id}-${r.rate}`} empty="No purchase bills in this period." />
            <p className="mt-2 text-[11px] text-faint">
                Input credit can be claimed only on bills from registered suppliers that appear in your GSTR-2B. Match before claiming.
            </p>
        </ReportPage>
    );
}
