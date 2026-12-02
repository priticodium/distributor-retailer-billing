import { router } from '@inertiajs/react';
import { ReactNode } from 'react';
import AppLayout from '../Layouts/AppLayout';
import { ButtonLink, PageHeader, filterClass } from './ui';

export interface ReportMeta {
    canExport: boolean;
    fyStartMonth: number;
    business: string;
}

export type Filters = Record<string, string | number | null | undefined>;

/** 1,23,456.78 — plain number for dense report tables. */
export function amt(value: number) {
    return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);
}

export function qty(value: number) {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 }).format(value || 0);
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function presets(fyStartMonth: number): { label: string; from: string; to: string }[] {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const fyStartYear = m + 1 >= fyStartMonth ? y : y - 1;
    const fyStart = new Date(fyStartYear, fyStartMonth - 1, 1);

    return [
        { label: 'This month', from: iso(new Date(y, m, 1)), to: iso(today) },
        { label: 'Last month', from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
        { label: 'This quarter', from: iso(new Date(y, Math.floor(m / 3) * 3, 1)), to: iso(today) },
        { label: 'This FY', from: iso(fyStart), to: iso(today) },
        {
            label: 'Last FY',
            from: iso(new Date(fyStartYear - 1, fyStartMonth - 1, 1)),
            to: iso(new Date(fyStartYear, fyStartMonth - 1, 0)),
        },
    ];
}

function asOfPresets(fyStartMonth: number): { label: string; from: string; to: string }[] {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const fyStartYear = m + 1 >= fyStartMonth ? y : y - 1;
    return [
        { label: 'Today', from: '', to: iso(today) },
        { label: 'End of last month', from: '', to: iso(new Date(y, m, 0)) },
        { label: 'End of last FY', from: '', to: iso(new Date(fyStartYear, fyStartMonth - 1, 0)) },
    ];
}

export function applyFilters(url: string, filters: Filters, changes: Filters) {
    const next: Filters = { ...filters, ...changes };
    const query = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    router.get(url, query as Record<string, string>, { preserveState: true, preserveScroll: true, replace: true });
}

function exportUrl(url: string, filters: Filters) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== '') params.set(k, String(v));
    });
    params.set('export', 'csv');
    return `${url}?${params.toString()}`;
}

/**
 * Filter bar shared by every report: optional date range with quick presets,
 * extra report-specific controls, and the CSV / Print buttons.
 */
export function ReportToolbar({
    url,
    filters,
    meta,
    dates = true,
    children,
}: {
    url: string;
    filters: Filters;
    meta: ReportMeta;
    /** true: from/to range; 'asOf': a single closing date; false: none. */
    dates?: boolean | 'asOf';
    children?: ReactNode;
}) {
    const asOf = dates === 'asOf';
    const list = asOf ? asOfPresets(meta.fyStartMonth) : presets(meta.fyStartMonth);
    const active = list.find((p) => (asOf || p.from === filters.from) && p.to === filters.to)?.label;

    return (
        <div className="mb-4 rounded-lg border border-line bg-white p-3 shadow-sm print:hidden">
            <div className="flex flex-wrap items-end gap-2">
                {asOf && (
                    <label className="text-xs text-muted">
                        As of
                        <input
                            type="date"
                            value={String(filters.to ?? '')}
                            onChange={(e) => e.target.value && applyFilters(url, filters, { to: e.target.value })}
                            className={`${filterClass} mt-1 block`}
                        />
                    </label>
                )}
                {dates === true && (
                    <>
                        <label className="text-xs text-muted">
                            From
                            <input
                                type="date"
                                value={String(filters.from ?? '')}
                                max={String(filters.to ?? '')}
                                onChange={(e) => e.target.value && applyFilters(url, filters, { from: e.target.value })}
                                className={`${filterClass} mt-1 block`}
                            />
                        </label>
                        <label className="text-xs text-muted">
                            To
                            <input
                                type="date"
                                value={String(filters.to ?? '')}
                                min={String(filters.from ?? '')}
                                onChange={(e) => e.target.value && applyFilters(url, filters, { to: e.target.value })}
                                className={`${filterClass} mt-1 block`}
                            />
                        </label>
                    </>
                )}
                {children}
                <div className="ml-auto flex gap-2">
                    {meta.canExport && (
                        <a
                            href={exportUrl(url, filters)}
                            className="inline-flex items-center rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Export CSV
                        </a>
                    )}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                    >
                        Print
                    </button>
                </div>
            </div>
            {dates && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {list.map((p) => (
                        <button
                            key={p.label}
                            type="button"
                            onClick={() => applyFilters(url, filters, asOf ? { to: p.to } : { from: p.from, to: p.to })}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                                active === p.label
                                    ? 'border-navy-900 bg-navy-900 text-white'
                                    : 'border-line text-muted hover:border-line-strong hover:text-ink'
                            }`}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/** Heading shown only when printing, so the paper copy says what it is. */
export function PrintHeading({ meta, title, period }: { meta: ReportMeta; title: string; period?: string }) {
    return (
        <div className="mb-3 hidden text-center print:block">
            <div className="text-base font-semibold text-ink">{meta.business}</div>
            <div className="text-sm text-ink">{title}</div>
            {period && <div className="text-xs text-muted">{period}</div>}
        </div>
    );
}

export function period(filters: Filters) {
    const fmt = (v: unknown) => (v ? new Date(String(v) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
    return `${fmt(filters.from)} to ${fmt(filters.to)}`;
}

const STATUS: Record<string, string> = {
    paid: 'bg-success-50 text-success',
    partial: 'bg-warn-50 text-warn',
    unpaid: 'bg-cream-100 text-ink-soft',
    overdue: 'bg-danger-50 text-danger',
};

export function StatusPill({ status }: { status: string }) {
    return (
        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS[status] ?? STATUS.unpaid}`}>
            {status}
        </span>
    );
}

/** Table cell classes kept tight for wide reports. */
export const th = 'px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted whitespace-nowrap';
export const td = 'px-3 py-2 text-xs text-ink-soft whitespace-nowrap';
export const tfoot = 'border-t-2 border-line bg-cream-50 font-semibold text-ink';

export interface Col<T> {
    label: string;
    right?: boolean;
    cell: (row: T) => ReactNode;
    /** Footer cell; the first column shows "Total" when no footer is given. */
    total?: ReactNode;
    className?: string;
}

/** Plain report table with optional totals footer. */
export function ReportTable<T>({
    cols,
    rows,
    rowKey,
    empty = 'Nothing in this period.',
    footer = true,
}: {
    cols: Col<T>[];
    rows: T[];
    rowKey: (row: T, i: number) => string | number;
    empty?: string;
    footer?: boolean;
}) {
    const hasTotals = footer && rows.length > 0 && cols.some((c) => c.total !== undefined);

    return (
        <div className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full">
                <thead className="bg-cream-50">
                    <tr className="border-b border-line text-left">
                        {cols.map((c) => (
                            <th key={c.label} className={`${th} ${c.right ? 'text-right' : ''}`}>
                                {c.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <tr>
                            <td colSpan={cols.length} className="px-4 py-10 text-center text-xs text-faint">
                                {empty}
                            </td>
                        </tr>
                    )}
                    {rows.map((r, i) => (
                        <tr key={rowKey(r, i)} className="border-b border-line-soft hover:bg-cream-50">
                            {cols.map((c) => (
                                <td key={c.label} className={`${td} ${c.right ? 'text-right' : ''} ${c.className ?? ''}`}>
                                    {c.cell(r)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {hasTotals && (
                    <tfoot>
                        <tr className={tfoot}>
                            {cols.map((c, i) => (
                                <td key={c.label} className={`${td} text-ink ${c.right ? 'text-right' : ''}`}>
                                    {c.total ?? (i === 0 ? `Total (${rows.length})` : '')}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}

/** Page frame every report shares: header, filters, print heading. */
export function ReportPage({
    title,
    subtitle,
    url,
    filters,
    meta,
    dates = true,
    controls,
    printPeriod,
    children,
}: {
    title: string;
    subtitle?: string;
    url: string;
    filters: Filters;
    meta: ReportMeta;
    dates?: boolean | 'asOf';
    controls?: ReactNode;
    printPeriod?: string;
    children: ReactNode;
}) {
    const when = printPeriod ?? (dates === 'asOf' ? `As of ${fmtDate(filters.to)}` : dates ? period(filters) : undefined);

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={subtitle ?? when}
                actions={<ButtonLink href="/reports" variant="secondary">All Reports</ButtonLink>}
            />
            <ReportToolbar url={url} filters={filters} meta={meta} dates={dates}>
                {controls}
            </ReportToolbar>
            <PrintHeading meta={meta} title={title} period={when} />
            {children}
        </AppLayout>
    );
}

export function fmtDate(v: unknown) {
    return v ? new Date(String(v) + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
}

/** Labelled select for report filter bars. */
export function FilterSelect({
    label,
    value,
    onChange,
    options,
    all,
}: {
    label: string;
    value: string | number | null | undefined;
    onChange: (v: string) => void;
    options: { value: string | number; label: string }[];
    all?: string;
}) {
    return (
        <label className="text-xs text-muted">
            {label}
            <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={`${filterClass} mt-1 block max-w-[220px]`}>
                {all !== undefined && <option value="">{all}</option>}
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </label>
    );
}
