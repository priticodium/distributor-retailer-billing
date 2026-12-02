import { Link, router } from '@inertiajs/react';
import { ReactNode } from 'react';
import AppLayout from '../Layouts/AppLayout';
import { ArrowDownIcon, ArrowUpIcon, BankIcon, InvoiceIcon, PartiesIcon, PurchaseIcon } from '../Components/Icons';
import { useCan } from '../Components/can';
import { formatCurrency } from '../Components/ui';
import { MODE_LABELS } from './Payments/Index';

interface Transaction {
    key: string;
    date: string;
    type: string;
    txn_no: string;
    party_name: string;
    amount: number;
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly';

interface StatusRow {
    key: 'unpaid' | 'partial' | 'overdue' | 'paid';
    label: string;
    count: number;
    amount: number;
}

interface AttentionRow {
    id: number;
    invoice_no: string;
    party_name: string | null;
    due: number;
    status: 'unpaid' | 'partial' | 'overdue';
    due_date: string | null;
    days: number | null;
}

interface Props {
    stats: { to_collect: number; to_pay: number; cash_bank_balance: number };
    cards: {
        awaiting_payment: { count: number; total: number; amount: number };
        bills_to_pay: { count: number; total: number; amount: number };
        collected_this_month: { collected: number; billed: number; month: string };
        customers_with_dues: { count: number; total: number };
    };
    salesStatus: StatusRow[];
    purchaseStatus: StatusRow[];
    paymentModes: { key: string; count: number; amount: number }[];
    attention: AttentionRow[];
    transactions: Transaction[];
    salesReport: { period: ReportPeriod; from: string; to: string; points: { label: string; amount: number }[] };
    lastUpdated: string;
}

const STATUS_STYLE: Record<StatusRow['key'], { text: string; bar: string }> = {
    unpaid: { text: 'text-danger', bar: 'bg-danger' },
    partial: { text: 'text-gold-700', bar: 'bg-gold-500' },
    overdue: { text: 'text-warn', bar: 'bg-warn' },
    paid: { text: 'text-success', bar: 'bg-success' },
};

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

/** ₹1.2L / ₹3.4Cr style for tight spaces. */
const compactInr = (n: number) => {
    const abs = Math.abs(n);
    if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')}Cr`;
    if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2).replace(/\.?0+$/, '')}L`;
    if (abs >= 1e3) return `₹${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
    return `₹${Math.round(n)}`;
};

export default function Dashboard({
    stats,
    cards,
    salesStatus,
    purchaseStatus,
    paymentModes,
    attention,
    transactions,
    salesReport,
    lastUpdated,
}: Props) {
    const can = useCan();

    const changePeriod = (period: string) =>
        router.get('/dashboard', { period }, { preserveState: true, preserveScroll: true, only: ['salesReport'] });

    const { awaiting_payment: awaiting, bills_to_pay: bills, collected_this_month: month, customers_with_dues: dues } = cards;
    const modeTotal = paymentModes.reduce((s, m) => s + m.count, 0);

    return (
        <AppLayout title="Dashboard">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h1 className="font-serif text-xl text-ink">Dashboard</h1>
                <div className="flex items-center gap-2 rounded-md border border-line bg-white px-2.5 py-1.5 text-xs text-muted">
                    Updated <span className="font-medium text-ink-soft">{lastUpdated}</span>
                    <button
                        type="button"
                        onClick={() => router.reload()}
                        title="Refresh"
                        aria-label="Refresh dashboard"
                        className="text-gold-700 hover:text-gold-800"
                    >
                        ↻
                    </button>
                </div>
            </div>

            {/* Headline cards */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                    icon={<InvoiceIcon />}
                    label="Invoices Awaiting Payment"
                    value={`${awaiting.count} / ${awaiting.total}`}
                    percent={pct(awaiting.count, awaiting.total)}
                    bar="bg-danger"
                    hint={`${formatCurrency(awaiting.amount)} outstanding`}
                    href="/sales"
                />
                <MetricCard
                    icon={<PurchaseIcon />}
                    label="Bills To Pay"
                    value={`${bills.count} / ${bills.total}`}
                    percent={pct(bills.count, bills.total)}
                    bar="bg-warn"
                    hint={`${formatCurrency(bills.amount)} payable`}
                    href="/purchases"
                />
                <MetricCard
                    icon={<ArrowDownIcon />}
                    label={`Collected in ${month.month}`}
                    value={`${compactInr(month.collected)} / ${compactInr(month.billed)}`}
                    percent={Math.min(100, pct(month.collected, month.billed))}
                    bar="bg-success"
                    hint="Received vs billed this month"
                    href="/payments-in"
                />
                <MetricCard
                    icon={<PartiesIcon />}
                    label="Customers With Dues"
                    value={`${dues.count} / ${dues.total}`}
                    percent={pct(dues.count, dues.total)}
                    bar="bg-navy-700"
                    hint={`${formatCurrency(stats.to_collect)} to collect`}
                    href="/parties"
                />
            </div>

            {/* Overview + needs attention */}
            <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <section className="rounded-lg border border-line bg-white shadow-sm">
                    <div className="grid divide-y divide-line-soft md:grid-cols-3 md:divide-x md:divide-y-0">
                        <StatusColumn title="Sales Invoices" icon={<InvoiceIcon />} rows={salesStatus} href="/sales" />
                        <StatusColumn title="Purchase Bills" icon={<PurchaseIcon />} rows={purchaseStatus} href="/purchases" />
                        <div className="p-4">
                            <ColumnTitle icon={<ArrowDownIcon />} title="Payments Received" href="/payments-in" />
                            <div className="space-y-3.5">
                                {paymentModes.map((m) => (
                                    <ProgressRow
                                        key={m.key}
                                        label={`${m.count} ${MODE_LABELS[m.key] ?? m.key}`}
                                        sub={m.amount > 0 ? formatCurrency(m.amount) : undefined}
                                        percent={pct(m.count, modeTotal)}
                                        text="text-ink-soft"
                                        bar="bg-navy-700"
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-3 border-t border-line-soft p-4 sm:grid-cols-3">
                        <BalanceBox label="To Collect" amount={stats.to_collect} tone="text-success" icon={<ArrowDownIcon />} />
                        <BalanceBox label="To Pay" amount={stats.to_pay} tone="text-warn" icon={<ArrowUpIcon />} />
                        <BalanceBox label="Cash + Bank" amount={stats.cash_bank_balance} tone="text-navy-900" icon={<BankIcon />} />
                    </div>
                </section>

                <section className="flex flex-col rounded-lg border border-line bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <h2 className="text-sm font-semibold text-ink">Needs Attention</h2>
                        <div className="flex items-center gap-3 text-xs">
                            <Link href="/sales" className="font-medium text-gold-700 hover:text-gold-800">
                                View all
                            </Link>
                            {can('payments.create') && (
                                <Link href="/payments/create?type=in" className="border-l border-line pl-3 font-medium text-gold-700 hover:text-gold-800">
                                    Record payment
                                </Link>
                            )}
                        </div>
                    </div>

                    {attention.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success-50 text-lg text-success">✓</span>
                            <p className="mt-3 text-sm font-medium text-ink">All caught up</p>
                            <p className="mt-1 text-xs text-muted">No unpaid sales invoices right now.</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-line-soft">
                            {attention.map((row) => (
                                <li key={row.id}>
                                    <Link href={`/invoices/${row.id}`} className="flex items-start gap-3 px-4 py-2.5 transition hover:bg-cream-50">
                                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STATUS_STYLE[row.status].bar}`} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[13px] font-medium text-ink">
                                                {row.party_name ?? '—'}
                                            </span>
                                            <span className="block text-[11px] text-muted">
                                                {row.invoice_no} · {dueText(row)}
                                            </span>
                                        </span>
                                        <span className={`shrink-0 text-[13px] font-semibold ${STATUS_STYLE[row.status].text}`}>
                                            {formatCurrency(row.due)}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            {/* Sales report + latest transactions */}
            <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <section className="rounded-lg border border-line bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                        <h2 className="text-sm font-semibold text-ink">
                            Sales Report
                            <span className="ml-2 text-xs font-normal text-muted">
                                {salesReport.from} – {salesReport.to}
                            </span>
                        </h2>
                        <select
                            value={salesReport.period}
                            onChange={(e) => changePeriod(e.target.value)}
                            aria-label="Report period"
                            className="rounded-md border border-line bg-white px-2 py-1 text-xs text-ink-soft outline-none focus:border-gold-500"
                        >
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                        </select>
                    </div>
                    <div className="p-4">
                        <SalesReportChart points={salesReport.points} />
                    </div>
                </section>

                <section className="rounded-lg border border-line bg-white shadow-sm">
                    <div className="border-b border-line px-4 py-3">
                        <h2 className="text-sm font-semibold text-ink">Latest Transactions</h2>
                    </div>
                    {transactions.length === 0 ? (
                        <p className="px-4 py-10 text-center text-sm text-faint">No transactions yet</p>
                    ) : (
                        <ul className="divide-y divide-line-soft">
                            {transactions.map((t) => (
                                <li key={t.key} className="flex items-center justify-between gap-3 px-4 py-2.5">
                                    <span className="min-w-0">
                                        <span className="block truncate text-[13px] font-medium text-ink">{t.party_name ?? '—'}</span>
                                        <span className="block text-[11px] text-muted">
                                            {t.type} · {t.txn_no} · {t.date}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-[13px] font-semibold text-ink">{formatCurrency(t.amount)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}

function dueText(row: AttentionRow) {
    if (row.days === null) return 'no due date';
    if (row.days > 0) return `${row.days} day${row.days === 1 ? '' : 's'} overdue`;
    if (row.days === 0) return 'due today';
    return `due in ${-row.days} day${row.days === -1 ? '' : 's'}`;
}

function MetricCard({
    icon,
    label,
    value,
    percent,
    bar,
    hint,
    href,
}: {
    icon: ReactNode;
    label: string;
    value: string;
    percent: number;
    bar: string;
    hint: string;
    href: string;
}) {
    return (
        <Link href={href} className="block rounded-lg border border-line bg-white px-4 py-3.5 shadow-sm transition hover:border-line-strong hover:shadow">
            <div className="flex items-center gap-2.5">
                <span className="text-muted">{icon}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{label}</span>
                <span className="shrink-0 text-[13px] font-semibold text-ink">{value}</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cream-100">
                <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, percent)}%` }} />
            </div>
            <p className="mt-2 truncate text-[11px] text-muted">{hint}</p>
        </Link>
    );
}

function ColumnTitle({ icon, title, href }: { icon: ReactNode; title: string; href: string }) {
    return (
        <Link href={href} className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink hover:text-gold-800">
            <span className="text-muted">{icon}</span>
            {title}
        </Link>
    );
}

function StatusColumn({ title, icon, rows, href }: { title: string; icon: ReactNode; rows: StatusRow[]; href: string }) {
    const total = rows.reduce((s, r) => s + r.count, 0);

    return (
        <div className="p-4">
            <ColumnTitle icon={icon} title={title} href={href} />
            <div className="space-y-3.5">
                {rows.map((r) => (
                    <ProgressRow
                        key={r.key}
                        label={`${r.count} ${r.label}`}
                        sub={r.amount > 0 ? formatCurrency(r.amount) : undefined}
                        percent={pct(r.count, total)}
                        text={r.count > 0 ? STATUS_STYLE[r.key].text : 'text-ink-soft'}
                        bar={STATUS_STYLE[r.key].bar}
                    />
                ))}
            </div>
        </div>
    );
}

function ProgressRow({ label, sub, percent, text, bar }: { label: string; sub?: string; percent: number; text: string; bar: string }) {
    return (
        <div>
            <div className="flex items-baseline justify-between gap-2">
                <span className={`text-[13px] ${text}`}>{label}</span>
                <span className="text-[11px] text-muted">{percent.toFixed(2)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-100">
                <div className={`h-full rounded-full ${bar}`} style={{ width: `${percent}%` }} />
            </div>
            {sub && <p className="mt-0.5 text-[11px] text-faint">{sub}</p>}
        </div>
    );
}

function BalanceBox({ label, amount, tone, icon }: { label: string; amount: number; tone: string; icon: ReactNode }) {
    return (
        <div className="flex items-center gap-3 rounded-md border border-line-soft bg-cream-50 px-3 py-2.5">
            <span className={tone}>{icon}</span>
            <span className="min-w-0">
                <span className="block text-[11px] text-muted">{label}</span>
                <span className={`block truncate text-sm font-semibold ${tone}`}>{formatCurrency(amount)}</span>
            </span>
        </div>
    );
}

function SalesReportChart({ points }: { points: { label: string; amount: number }[] }) {
    const max = Math.max(0, ...points.map((p) => p.amount));
    const hasSales = max > 0;

    // Round the top of the axis up to a tidy number (e.g. 27,400 -> 30,000).
    const step = hasSales ? Math.pow(10, Math.floor(Math.log10(max))) : 10000;
    const top = hasSales ? Math.ceil(max / step) * step : 30000;
    const ticks = [top, (top * 2) / 3, top / 3, 0];

    return (
        <div className="relative h-[220px]">
            <div className="absolute bottom-6 left-0 top-1 flex flex-col justify-between text-[10px] text-faint">
                {ticks.map((tick) => (
                    <span key={tick}>{compactInr(tick)}</span>
                ))}
            </div>

            <div className="absolute bottom-6 left-12 right-0 top-1">
                <div className="absolute inset-0 flex flex-col justify-between">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="border-t border-dashed border-line" />
                    ))}
                    <div className="border-t border-line-strong" />
                </div>

                {!hasSales && (
                    <div className="absolute inset-0 flex items-center justify-center text-sm text-faint">No sales in this period</div>
                )}

                <div className="relative flex h-full items-end justify-around gap-2 px-2">
                    {points.map((point) => (
                        <div
                            key={point.label}
                            title={`${point.label}: ${formatCurrency(point.amount)}`}
                            className="group flex h-full flex-1 items-end justify-center"
                        >
                            <div
                                className="w-7 rounded-t bg-gold-400 opacity-70 transition group-hover:bg-gold-500 group-hover:opacity-100"
                                style={{ height: `${(point.amount / top) * 100}%` }}
                            />
                        </div>
                    ))}
                </div>
            </div>

            <div className="absolute bottom-0 left-12 right-0 flex justify-around text-[10px] text-faint">
                {points.map((point) => (
                    <span key={point.label}>{point.label}</span>
                ))}
            </div>
        </div>
    );
}
