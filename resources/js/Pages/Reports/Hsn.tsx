import { StatCard, formatCurrency } from '../../Components/ui';
import { FilterSelect, ReportMeta, ReportPage, ReportTable, applyFilters } from '../../Components/reports';
import { HsnRow, hsnCols } from './Gstr1';

type Tax = { taxable: number; cgst: number; sgst: number; igst: number; tax: number };

interface Props {
    type: 'sales' | 'purchase';
    rows: HsnRow[];
    totals: Tax & { value: number };
    filters: { from: string; to: string; type: string };
    meta: ReportMeta;
}

export default function HsnReport({ type, rows, totals, filters, meta }: Props) {
    const url = '/reports/hsn';
    const title = type === 'sales' ? 'HSN Wise Sales Summary' : 'HSN Wise Purchase Summary';

    return (
        <ReportPage
            title={title}
            url={url}
            filters={filters}
            meta={meta}
            controls={
                <FilterSelect
                    label="For"
                    value={type}
                    onChange={(v) => applyFilters(url, filters, { type: v })}
                    options={[
                        { value: 'sales', label: 'Sales' },
                        { value: 'purchase', label: 'Purchases' },
                    ]}
                />
            }
        >
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <StatCard label="HSN codes" value={String(new Set(rows.map((r) => r.hsn)).size)} />
                <StatCard label="Taxable Value" value={formatCurrency(totals.taxable)} />
                <StatCard label="GST" value={formatCurrency(totals.tax)} tone="amber" />
            </div>
            <ReportTable cols={hsnCols(totals)} rows={rows} rowKey={(r) => `${r.hsn}-${r.rate}-${r.unit}`} />
            <p className="mt-2 text-[11px] text-faint">Lines without an HSN code show as —. Add HSN codes in the product master.</p>
        </ReportPage>
    );
}
