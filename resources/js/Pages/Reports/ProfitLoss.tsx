import { StatCard, formatCurrency } from '../../Components/ui';
import { ReportMeta, ReportPage, amt, td } from '../../Components/reports';

interface Props {
    data: {
        sales: number;
        sales_count: number;
        purchases: number;
        purchase_count: number;
        opening_stock: number;
        closing_stock: number;
        gross_profit: number;
        discount_allowed: number;
        discount_received: number;
        net_profit: number;
    };
    filters: { from: string; to: string };
    meta: ReportMeta;
}

function Line({ label, amount, sign = '', strong = false, hint }: { label: string; amount: number; sign?: '+' | '−' | ''; strong?: boolean; hint?: string }) {
    return (
        <tr className={`border-b border-line-soft ${strong ? 'bg-cream-50' : ''}`}>
            <td className={`${td} ${strong ? 'font-semibold text-ink' : ''}`}>
                {sign && <span className="mr-1.5 inline-block w-3 text-faint">{sign}</span>}
                {label}
                {hint && <span className="ml-1.5 text-[11px] text-faint">{hint}</span>}
            </td>
            <td className={`${td} text-right ${strong ? 'text-sm font-semibold ' + (amount < 0 ? 'text-danger' : 'text-ink') : 'text-ink'}`}>{amt(amount)}</td>
        </tr>
    );
}

export default function ProfitLoss({ data: d, filters, meta }: Props) {
    const margin = d.sales > 0 ? ((d.net_profit * 100) / d.sales).toFixed(1) : '0.0';

    return (
        <ReportPage title="Profit And Loss Report" url="/reports/profit-loss" filters={filters} meta={meta}>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Sales (excl. GST)" value={formatCurrency(d.sales)} />
                <StatCard label="Gross Profit" value={formatCurrency(d.gross_profit)} tone="green" />
                <StatCard label={d.net_profit >= 0 ? 'Net Profit' : 'Net Loss'} value={formatCurrency(Math.abs(d.net_profit))} tone={d.net_profit >= 0 ? 'green' : 'amber'} />
                <StatCard label="Net Margin" value={`${margin}%`} />
            </div>

            <div className="max-w-2xl overflow-hidden rounded-lg border border-line bg-white shadow-sm">
                <table className="w-full">
                    <tbody>
                        <Line label="Sales" amount={d.sales} hint={`${d.sales_count} invoices, excl. GST`} />
                        <Line label="Opening Stock" amount={d.opening_stock} sign="−" />
                        <Line label="Purchases" amount={d.purchases} sign="−" hint={`${d.purchase_count} bills, excl. GST`} />
                        <Line label="Closing Stock" amount={d.closing_stock} sign="+" />
                        <Line label="Gross Profit" amount={d.gross_profit} strong />
                        <Line label="Discount allowed on sales bills" amount={d.discount_allowed} sign="−" />
                        <Line label="Discount received on purchase bills" amount={d.discount_received} sign="+" />
                        <Line label={d.net_profit >= 0 ? 'Net Profit' : 'Net Loss'} amount={d.net_profit} strong />
                    </tbody>
                </table>
            </div>
            <p className="mt-2 max-w-2xl text-[11px] text-faint">
                Stock is valued at purchase price. Opening and closing stock are worked back from today’s stock using invoice lines picked
                from the product master. Expenses are not tracked in the app yet, so this is profit before expenses.
            </p>
        </ReportPage>
    );
}
