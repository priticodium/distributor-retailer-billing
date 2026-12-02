import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { ButtonLink, PageHeader, StatCard, filterClass, formatCurrency } from '../../Components/ui';
import { PrintHeading, ReportMeta, ReportToolbar, amt, applyFilters, period, td, tfoot, th } from '../../Components/reports';

interface Entry {
    id: number;
    date: string;
    type: string;
    number: string;
    link: string | null;
    debit: number;
    credit: number;
    balance: number;
}

interface Props {
    party: { id: number; party_name: string; mobile: string | null; gstin: string | null; billing_address: string | null } | null;
    opening: number;
    entries: Entry[];
    totals: { debit: number; credit: number; closing: number };
    filters: { from: string; to: string; party: number | null };
    parties: { id: number; party_name: string }[];
    meta: ReportMeta;
}

/** Positive balance = party owes us (Dr); negative = we owe them (Cr). */
function drCr(v: number) {
    return `${amt(Math.abs(v))} ${v >= 0 ? 'Dr' : 'Cr'}`;
}

export default function LedgerReport({ party, opening, entries, totals, filters, parties, meta }: Props) {
    const url = '/reports/ledger';

    return (
        <AppLayout title="Party Ledger" breadcrumb="Party Ledger">
            <PageHeader
                title={party ? `Ledger: ${party.party_name}` : 'Party Ledger'}
                subtitle={party ? period(filters) : 'Choose a party to see its statement'}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />

            <ReportToolbar url={url} filters={filters} meta={{ ...meta, canExport: meta.canExport && !!party }}>
                <label className="text-xs text-muted">
                    Party
                    <select
                        value={filters.party ?? ''}
                        onChange={(e) => applyFilters(url, filters, { party: e.target.value })}
                        className={`${filterClass} mt-1 block min-w-[220px]`}
                    >
                        <option value="">Select a party…</option>
                        {parties.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.party_name}
                            </option>
                        ))}
                    </select>
                </label>
            </ReportToolbar>

            {!party ? (
                <div className="rounded-lg border border-dashed border-line-strong bg-white px-4 py-12 text-center text-xs text-faint">
                    Select a customer or supplier above to see their ledger.
                </div>
            ) : (
                <>
                    <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
                        <StatCard label="Opening Balance" value={drCr(opening)} />
                        <StatCard label="Debit (Billed / Paid out)" value={formatCurrency(totals.debit)} />
                        <StatCard label="Credit (Received / Bought)" value={formatCurrency(totals.credit)} tone="green" />
                        <StatCard label="Closing Balance" value={drCr(totals.closing)} tone="amber" />
                    </div>

                    <PrintHeading meta={meta} title={`Ledger: ${party.party_name}`} period={period(filters)} />

                    <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
                        <table className="w-full">
                            <thead className="bg-cream-50">
                                <tr className="border-b border-line text-left">
                                    <th className={th}>Date</th>
                                    <th className={th}>Particulars</th>
                                    <th className={th}>Voucher No</th>
                                    <th className={`${th} text-right`}>Debit</th>
                                    <th className={`${th} text-right`}>Credit</th>
                                    <th className={`${th} text-right`}>Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-line-soft bg-cream-50/50">
                                    <td className={td}>{new Date(filters.from + 'T00:00:00').toLocaleDateString('en-GB').replace(/\//g, '-')}</td>
                                    <td className={`${td} font-medium text-ink`} colSpan={4}>
                                        Opening Balance
                                    </td>
                                    <td className={`${td} text-right font-semibold text-ink`}>{drCr(opening)}</td>
                                </tr>
                                {entries.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-faint">
                                            No transactions in this period.
                                        </td>
                                    </tr>
                                )}
                                {entries.map((e) => (
                                    <tr key={`${e.type}-${e.id}`} className="border-b border-line-soft hover:bg-cream-50">
                                        <td className={td}>{e.date}</td>
                                        <td className={td}>{e.type}</td>
                                        <td className={`${td} font-medium text-ink`}>
                                            {e.link ? (
                                                <Link href={e.link} className="hover:text-gold-700 hover:underline">
                                                    {e.number}
                                                </Link>
                                            ) : (
                                                e.number
                                            )}
                                        </td>
                                        <td className={`${td} text-right`}>{e.debit ? amt(e.debit) : ''}</td>
                                        <td className={`${td} text-right`}>{e.credit ? amt(e.credit) : ''}</td>
                                        <td className={`${td} text-right text-ink`}>{drCr(e.balance)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className={tfoot}>
                                    <td className={`${td} text-ink`} colSpan={3}>
                                        Closing Balance
                                    </td>
                                    <td className={`${td} text-right text-ink`}>{amt(totals.debit)}</td>
                                    <td className={`${td} text-right text-ink`}>{amt(totals.credit)}</td>
                                    <td className={`${td} text-right text-ink`}>{drCr(totals.closing)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <p className="mt-2 text-[11px] text-faint">Dr = party owes you · Cr = you owe the party</p>
                </>
            )}
        </AppLayout>
    );
}
