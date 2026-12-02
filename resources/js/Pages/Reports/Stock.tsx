import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, PageHeader, StatCard, filterClass, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, amt, applyFilters, period, qty, td, tfoot, th } from '../../Components/reports';

interface Product {
    id: number;
    code: string;
    name: string;
    unit: string;
    purchased: number;
    sold: number;
    sales_value: number;
    stock: number;
    rate: number;
    value: number;
    status: 'ok' | 'low' | 'out';
    is_active: boolean;
}

interface Group {
    company: string;
    company_code: string | null;
    products: Product[];
    totals: { sales_value: number; value: number };
}

interface Props {
    groups: Group[];
    totals: { sales_value: number; value: number; products: number; low: number; out: number };
    filters: { from: string; to: string; company: number | null };
    companies: { id: number; name: string }[];
    meta: ReportMeta;
}

const STOCK_TONE = { ok: 'text-ink', low: 'text-warn font-semibold', out: 'text-danger font-semibold' };

export default function StockReport({ groups, totals, filters, companies, meta }: Props) {
    const url = '/reports/stock';

    return (
        <AppLayout title="Stock Summary" breadcrumb="Stock Summary">
            <PageHeader
                title="Stock Summary"
                subtitle={`Stock in hand today · movement ${period(filters)}`}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url={url} filters={filters} meta={meta}>
                <label className="text-xs text-muted">
                    Company
                    <select
                        value={filters.company ?? ''}
                        onChange={(e) => applyFilters(url, filters, { company: e.target.value })}
                        className={`${filterClass} mt-1 block`}
                    >
                        <option value="">All companies</option>
                        {companies.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </label>
            </ReportToolbar>

            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
                <StatCard label="Stock Value (at cost)" value={formatCurrency(totals.value)} />
                <StatCard label="Sales in Period" value={formatCurrency(totals.sales_value)} tone="green" />
                <StatCard label="Products" value={String(totals.products)} />
                <StatCard label="Low / Out of Stock" value={`${totals.low} / ${totals.out}`} tone="amber" />
            </div>

            <PrintHeading meta={meta} title="Stock Summary" period={period(filters)} />

            <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
                <table className="w-full">
                    <thead className="bg-cream-50">
                        <tr className="border-b border-line text-left">
                            <th className={th}>Code</th>
                            <th className={th}>Product</th>
                            <th className={`${th} text-right`}>Purchased</th>
                            <th className={`${th} text-right`}>Sold</th>
                            <th className={`${th} text-right`}>Sales Value</th>
                            <th className={`${th} text-right`}>In Stock</th>
                            <th className={`${th} text-right`}>Cost Rate</th>
                            <th className={`${th} text-right`}>Stock Value</th>
                        </tr>
                    </thead>
                    {groups.length === 0 && (
                        <tbody>
                            <tr>
                                <td colSpan={8} className="px-4 py-10 text-center text-xs text-faint">
                                    No products yet. Add them in Products → Product Master.
                                </td>
                            </tr>
                        </tbody>
                    )}
                    {groups.map((g) => (
                        <tbody key={g.company}>
                            <tr className="border-b border-line bg-cream-100/60">
                                <td className={`${td} font-semibold text-ink`} colSpan={4}>
                                    {g.company}
                                    {g.company_code && <span className="ml-1.5 font-mono text-[11px] text-muted">{g.company_code}</span>}
                                    <span className="ml-1.5 text-[11px] font-normal text-faint">({g.products.length})</span>
                                </td>
                                <td className={`${td} text-right font-semibold text-ink`}>{amt(g.totals.sales_value)}</td>
                                <td className={td} colSpan={2} />
                                <td className={`${td} text-right font-semibold text-ink`}>{amt(g.totals.value)}</td>
                            </tr>
                            {g.products.map((p) => (
                                <tr key={p.id} className="border-b border-line-soft hover:bg-cream-50">
                                    <td className={`${td} font-mono text-[11px]`}>{p.code}</td>
                                    <td className={`${td} text-ink`}>
                                        {p.name}
                                        {!p.is_active && <span className="ml-1.5 text-[11px] text-faint">(inactive)</span>}
                                    </td>
                                    <td className={`${td} text-right`}>{p.purchased ? qty(p.purchased) : '—'}</td>
                                    <td className={`${td} text-right`}>{p.sold ? qty(p.sold) : '—'}</td>
                                    <td className={`${td} text-right`}>{p.sales_value ? amt(p.sales_value) : '—'}</td>
                                    <td className={`${td} text-right ${STOCK_TONE[p.status]}`}>
                                        {qty(p.stock)} <span className="text-[11px] font-normal text-faint">{p.unit}</span>
                                    </td>
                                    <td className={`${td} text-right`}>{amt(p.rate)}</td>
                                    <td className={`${td} text-right text-ink`}>{amt(p.value)}</td>
                                </tr>
                            ))}
                        </tbody>
                    ))}
                    {groups.length > 0 && (
                        <tfoot>
                            <tr className={tfoot}>
                                <td className={`${td} text-ink`} colSpan={4}>
                                    Total ({totals.products} products)
                                </td>
                                <td className={`${td} text-right text-ink`}>{amt(totals.sales_value)}</td>
                                <td className={td} colSpan={2} />
                                <td className={`${td} text-right text-ink`}>{amt(totals.value)}</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
            <p className="mt-2 text-[11px] text-faint">
                Stock value uses the purchase price, or the selling price when no purchase price is set. Purchased and sold count only
                invoice lines picked from the product master.
            </p>
        </AppLayout>
    );
}
