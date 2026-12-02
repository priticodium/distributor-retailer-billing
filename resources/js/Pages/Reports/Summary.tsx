import { StatCard, formatCurrency } from '../../Components/ui';
import { FilterSelect, ReportMeta, ReportPage, ReportTable, amt, applyFilters } from '../../Components/reports';

interface Row {
    key: string;
    label: string;
    count: number;
    taxable: number;
    tax: number;
    discount: number;
    total: number;
    paid: number;
    due: number;
}

interface Props {
    type: 'sales' | 'purchase';
    title: string;
    rows: Row[];
    totals: Omit<Row, 'key' | 'label'>;
    filters: { from: string; to: string; group: string };
    meta: ReportMeta;
}

export default function Summary({ type, title, rows, totals, filters, meta }: Props) {
    const url = `/reports/summary/${type}`;
    const paidLabel = type === 'sales' ? 'Received' : 'Paid';

    return (
        <ReportPage
            title={title}
            url={url}
            filters={filters}
            meta={meta}
            controls={
                <FilterSelect
                    label="Group by"
                    value={filters.group}
                    onChange={(v) => applyFilters(url, filters, { group: v })}
                    options={[
                        { value: 'day', label: 'Day' },
                        { value: 'month', label: 'Month' },
                    ]}
                />
            }
        >
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={`${totals.count} ${type === 'sales' ? 'invoices' : 'bills'}`} value={formatCurrency(totals.total)} />
                <StatCard label="GST" value={formatCurrency(totals.tax)} />
                <StatCard label={paidLabel} value={formatCurrency(totals.paid)} tone="green" />
                <StatCard label="Due" value={formatCurrency(totals.due)} tone="amber" />
            </div>
            <ReportTable
                rows={rows}
                rowKey={(r) => r.key}
                cols={[
                    { label: filters.group === 'month' ? 'Month' : 'Date', cell: (r) => <span className="font-medium text-ink">{r.label}</span>, total: 'Total' },
                    { label: 'Count', right: true, cell: (r) => r.count, total: totals.count },
                    { label: 'Taxable', right: true, cell: (r) => amt(r.taxable), total: amt(totals.taxable) },
                    { label: 'GST', right: true, cell: (r) => amt(r.tax), total: amt(totals.tax) },
                    { label: 'Discount', right: true, cell: (r) => (r.discount ? amt(r.discount) : '—'), total: amt(totals.discount) },
                    { label: 'Total', right: true, cell: (r) => amt(r.total), total: amt(totals.total), className: 'font-semibold text-ink' },
                    { label: paidLabel, right: true, cell: (r) => amt(r.paid), total: amt(totals.paid) },
                    { label: 'Due', right: true, cell: (r) => <span className={r.due > 0 ? 'text-danger' : ''}>{amt(r.due)}</span>, total: amt(totals.due) },
                ]}
            />
        </ReportPage>
    );
}
