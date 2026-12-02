import { Card, StatCard, formatCurrency } from '../../Components/ui';
import { FilterSelect, ReportMeta, ReportPage, ReportTable, amt, applyFilters, td, tfoot, th } from '../../Components/reports';

interface Account {
    id: number;
    name: string;
    type: 'cash' | 'bank';
    opening: number;
    in: number;
    out: number;
    closing: number;
}

interface Row {
    id: number;
    date: string;
    number: string;
    party: string | null;
    account: string | null;
    mode: string;
    in: number;
    out: number;
    balance: number | null;
}

interface Props {
    accounts: Account[];
    rows: Row[];
    totals: { opening: number; in: number; out: number; closing: number };
    filters: { from: string; to: string; account: number | null };
    meta: ReportMeta;
}

export default function CashBank({ accounts, rows, totals, filters, meta }: Props) {
    const url = '/reports/cash-bank';
    const one = filters.account !== null;
    const shown = one ? accounts.filter((a) => a.id === filters.account) : accounts;

    return (
        <ReportPage
            title="Cash and Bank Report (All Payments)"
            url={url}
            filters={filters}
            meta={meta}
            controls={
                <FilterSelect
                    label="Account"
                    value={filters.account}
                    all="All accounts"
                    onChange={(v) => applyFilters(url, filters, { account: v })}
                    options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                />
            }
        >
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Opening Balance" value={formatCurrency(totals.opening)} />
                <StatCard label="Money In" value={formatCurrency(totals.in)} tone="green" />
                <StatCard label="Money Out" value={formatCurrency(totals.out)} tone="amber" />
                <StatCard label="Closing Balance" value={formatCurrency(totals.closing)} />
            </div>

            <div className="mb-4">
                <Card title="Accounts">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-cream-50">
                                <tr className="border-b border-line text-left">
                                    <th className={th}>Account</th>
                                    <th className={`${th} text-right`}>Opening</th>
                                    <th className={`${th} text-right`}>In</th>
                                    <th className={`${th} text-right`}>Out</th>
                                    <th className={`${th} text-right`}>Closing</th>
                                </tr>
                            </thead>
                            <tbody>
                                {shown.map((a) => (
                                    <tr key={a.id} className="border-b border-line-soft">
                                        <td className={`${td} font-medium text-ink`}>
                                            {a.name}
                                            <span className="ml-1.5 text-[11px] font-normal capitalize text-faint">{a.type}</span>
                                        </td>
                                        <td className={`${td} text-right`}>{amt(a.opening)}</td>
                                        <td className={`${td} text-right text-success`}>{amt(a.in)}</td>
                                        <td className={`${td} text-right text-danger`}>{amt(a.out)}</td>
                                        <td className={`${td} text-right font-semibold text-ink`}>{amt(a.closing)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            {shown.length > 1 && (
                                <tfoot>
                                    <tr className={tfoot}>
                                        <td className={`${td} text-ink`}>Total</td>
                                        <td className={`${td} text-right text-ink`}>{amt(totals.opening)}</td>
                                        <td className={`${td} text-right text-ink`}>{amt(totals.in)}</td>
                                        <td className={`${td} text-right text-ink`}>{amt(totals.out)}</td>
                                        <td className={`${td} text-right text-ink`}>{amt(totals.closing)}</td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </Card>
            </div>

            <ReportTable
                rows={rows}
                rowKey={(r) => r.id}
                empty="No payments in this period."
                cols={[
                    { label: 'Date', cell: (r) => r.date },
                    { label: 'Payment No', cell: (r) => <span className="font-medium text-ink">{r.number}</span> },
                    { label: 'Party', cell: (r) => r.party, className: 'max-w-[200px] truncate' },
                    ...(one ? [] : [{ label: 'Account', cell: (r: Row) => r.account }]),
                    { label: 'Mode', cell: (r) => r.mode },
                    { label: 'Money In', right: true, cell: (r) => (r.in ? <span className="text-success">{amt(r.in)}</span> : ''), total: amt(totals.in) },
                    { label: 'Money Out', right: true, cell: (r) => (r.out ? <span className="text-danger">{amt(r.out)}</span> : ''), total: amt(totals.out) },
                    ...(one ? [{ label: 'Balance', right: true, cell: (r: Row) => amt(r.balance ?? 0), total: amt(totals.closing), className: 'text-ink' }] : []),
                ]}
            />
            {!one && <p className="mt-2 text-[11px] text-faint">Pick one account to see a running balance.</p>}
        </ReportPage>
    );
}
