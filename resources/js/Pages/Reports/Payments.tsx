import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, Card, PageHeader, StatCard, filterClass, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, amt, applyFilters, period, td, tfoot, th } from '../../Components/reports';

interface Row {
    id: number;
    payment_no: string;
    date: string;
    type: 'in' | 'out';
    party: string | null;
    mode: string;
    account: string | null;
    reference: string | null;
    in: number;
    out: number;
}

interface Props {
    rows: Row[];
    byMode: { mode: string; in: number; out: number }[];
    totals: { in: number; out: number; net: number };
    filters: { from: string; to: string; type: string | null; mode: string | null };
    modes: Record<string, string>;
    meta: ReportMeta;
}

export default function PaymentsReport({ rows, byMode, totals, filters, modes, meta }: Props) {
    const url = '/reports/payments';

    return (
        <AppLayout title="Payment Register" breadcrumb="Payment Register">
            <PageHeader
                title="Payment Register"
                subtitle={`${rows.length} payments · ${period(filters)}`}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url={url} filters={filters} meta={meta}>
                <label className="text-xs text-muted">
                    Type
                    <select
                        value={filters.type ?? ''}
                        onChange={(e) => applyFilters(url, filters, { type: e.target.value })}
                        className={`${filterClass} mt-1 block`}
                    >
                        <option value="">In &amp; Out</option>
                        <option value="in">Payment In</option>
                        <option value="out">Payment Out</option>
                    </select>
                </label>
                <label className="text-xs text-muted">
                    Mode
                    <select
                        value={filters.mode ?? ''}
                        onChange={(e) => applyFilters(url, filters, { mode: e.target.value })}
                        className={`${filterClass} mt-1 block`}
                    >
                        <option value="">All modes</option>
                        {Object.entries(modes).map(([k, v]) => (
                            <option key={k} value={k}>
                                {v}
                            </option>
                        ))}
                    </select>
                </label>
            </ReportToolbar>

            <div className="mb-4 grid gap-3 sm:grid-cols-3 print:hidden">
                <StatCard label="Received" value={formatCurrency(totals.in)} tone="green" />
                <StatCard label="Paid" value={formatCurrency(totals.out)} tone="amber" />
                <StatCard label="Net Cash Flow" value={formatCurrency(totals.net)} />
            </div>

            <PrintHeading meta={meta} title="Payment Register" period={period(filters)} />

            <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
                <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
                    <table className="w-full">
                        <thead className="bg-cream-50">
                            <tr className="border-b border-line text-left">
                                <th className={th}>Payment No</th>
                                <th className={th}>Date</th>
                                <th className={th}>Party</th>
                                <th className={th}>Mode</th>
                                <th className={th}>Account / Ref</th>
                                <th className={`${th} text-right`}>Received</th>
                                <th className={`${th} text-right`}>Paid</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-faint">
                                        No payments in this period.
                                    </td>
                                </tr>
                            )}
                            {rows.map((r) => (
                                <tr key={r.id} className="border-b border-line-soft hover:bg-cream-50">
                                    <td className={`${td} font-medium text-ink`}>{r.payment_no}</td>
                                    <td className={td}>{r.date}</td>
                                    <td className={`${td} max-w-[200px] truncate`}>{r.party}</td>
                                    <td className={td}>{r.mode}</td>
                                    <td className={`${td} max-w-[180px] truncate`}>{[r.account, r.reference].filter(Boolean).join(' · ') || '—'}</td>
                                    <td className={`${td} text-right text-success`}>{r.in ? amt(r.in) : ''}</td>
                                    <td className={`${td} text-right text-danger`}>{r.out ? amt(r.out) : ''}</td>
                                </tr>
                            ))}
                        </tbody>
                        {rows.length > 0 && (
                            <tfoot>
                                <tr className={tfoot}>
                                    <td className={`${td} text-ink`} colSpan={5}>
                                        Total ({rows.length})
                                    </td>
                                    <td className={`${td} text-right text-ink`}>{amt(totals.in)}</td>
                                    <td className={`${td} text-right text-ink`}>{amt(totals.out)}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>

                <Card title="By Mode">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-line text-left">
                                <th className={th}>Mode</th>
                                <th className={`${th} text-right`}>In</th>
                                <th className={`${th} text-right`}>Out</th>
                            </tr>
                        </thead>
                        <tbody>
                            {byMode.length === 0 && (
                                <tr>
                                    <td colSpan={3} className="px-3 py-6 text-center text-xs text-faint">
                                        —
                                    </td>
                                </tr>
                            )}
                            {byMode.map((m) => (
                                <tr key={m.mode} className="border-b border-line-soft">
                                    <td className={`${td} text-ink`}>{m.mode}</td>
                                    <td className={`${td} text-right`}>{amt(m.in)}</td>
                                    <td className={`${td} text-right`}>{amt(m.out)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            </div>
        </AppLayout>
    );
}
