import { ReportMeta, ReportPage, amt, td, tfoot } from '../../Components/reports';

interface Line {
    label: string;
    group: string;
    amount: number;
}

interface Props {
    assets: Line[];
    liabilities: Line[];
    total: number;
    filters: { to: string };
    meta: ReportMeta;
}

function Side({ title, lines, total }: { title: string; lines: Line[]; total: number }) {
    const groups = lines.reduce<Record<string, Line[]>>((acc, l) => {
        (acc[l.group] ??= []).push(l);
        return acc;
    }, {});

    return (
        <div className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            <div className="border-b border-line bg-cream-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</div>
            <table className="w-full">
                <tbody>
                    {Object.entries(groups).map(([group, items]) => (
                        <FragmentGroup key={group} group={group} items={items} />
                    ))}
                </tbody>
                <tfoot>
                    <tr className={tfoot}>
                        <td className={`${td} text-ink`}>Total</td>
                        <td className={`${td} text-right text-sm text-ink`}>{amt(total)}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}

function FragmentGroup({ group, items }: { group: string; items: Line[] }) {
    const sum = items.reduce((s, l) => s + l.amount, 0);
    return (
        <>
            <tr className="border-b border-line-soft">
                <td className={`${td} font-semibold text-ink`}>{group}</td>
                <td className={`${td} text-right font-semibold text-ink`}>{amt(sum)}</td>
            </tr>
            {items.length > 1 || items[0].label !== group
                ? items.map((l) => (
                      <tr key={l.label} className="border-b border-line-soft">
                          <td className={`${td} pl-7`}>{l.label}</td>
                          <td className={`${td} text-right ${l.amount < 0 ? 'text-danger' : ''}`}>{amt(l.amount)}</td>
                      </tr>
                  ))
                : null}
        </>
    );
}

export default function BalanceSheet({ assets, liabilities, total, filters, meta }: Props) {
    return (
        <ReportPage title="Balance Sheet" url="/reports/balance-sheet" filters={filters} meta={meta} dates="asOf">
            <div className="grid gap-4 lg:grid-cols-2">
                <Side title="Capital & Liabilities" lines={liabilities} total={total} />
                <Side title="Assets" lines={assets} total={total} />
            </div>
            <p className="mt-2 text-[11px] text-faint">
                Built from cash and bank balances, party balances, stock at purchase price and GST on invoices. Capital is the balancing figure,
                since fixed assets, loans, expenses and GST paid to the government are not recorded in the app yet.
            </p>
        </ReportPage>
    );
}
