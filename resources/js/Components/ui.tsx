import { Link, router } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

export function formatCurrency(value: number) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value || 0);
}

export function PageHeader({
    title,
    subtitle,
    actions,
}: {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
}) {
    return (
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h1 className="font-serif text-xl text-ink">{title}</h1>
                {subtitle && <p className="mt-0.5 text-xs text-faint">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function ButtonLink({
    href,
    children,
    variant = 'primary',
}: {
    href: string;
    children: ReactNode;
    variant?: 'primary' | 'secondary';
}) {
    return (
        <Link
            href={href}
            className={
                variant === 'primary'
                    ? 'inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800'
                    : 'inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50'
            }
        >
            {children}
        </Link>
    );
}

export function Card({
    title,
    children,
    actions,
}: {
    title?: string;
    children: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            {title && (
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <h2 className="text-sm font-semibold text-ink">{title}</h2>
                    {actions}
                </div>
            )}
            {children}
        </section>
    );
}

export function StatCard({
    label,
    value,
    tone = 'neutral',
}: {
    label: string;
    value: string;
    tone?: 'neutral' | 'green' | 'amber';
}) {
    const color = {
        neutral: 'text-gold-700',
        green: 'text-success',
        amber: 'text-warn',
    }[tone];

    return (
        <div className="rounded-lg border border-line bg-white px-4 py-3 shadow-sm">
            <p className={`text-[13px] font-medium ${color}`}>{label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-ink">{value}</p>
        </div>
    );
}

export function Th({ children, right = false }: { children: ReactNode; right?: boolean }) {
    return (
        <th
            className={`px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted ${
                right ? 'text-right' : 'text-left'
            }`}
        >
            {children}
        </th>
    );
}

export function Td({
    children,
    right = false,
    strong = false,
}: {
    children: ReactNode;
    right?: boolean;
    strong?: boolean;
}) {
    return (
        <td
            className={`px-3 py-2.5 text-[13px] ${right ? 'text-right' : ''} ${
                strong ? 'font-semibold text-ink' : 'text-muted'
            }`}
        >
            {children}
        </td>
    );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
    return (
        <tr>
            <td colSpan={colSpan} className="px-4 py-10 text-center text-[13px] text-faint">
                {children}
            </td>
        </tr>
    );
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
}

export function Pagination({ page }: { page: Paginated<unknown> }) {
    if (page.last_page <= 1) return null;

    const btn =
        'rounded-md border border-line px-2.5 py-1 text-xs text-ink-soft transition hover:bg-cream-50';

    return (
        <div className="flex items-center justify-between border-t border-line-soft px-4 py-2.5 text-xs text-muted">
            <span>
                {page.from}–{page.to} of {page.total}
            </span>
            <div className="flex gap-2">
                {page.prev_page_url ? (
                    <Link href={page.prev_page_url} preserveScroll className={btn}>
                        Previous
                    </Link>
                ) : (
                    <span className={`${btn} opacity-40`}>Previous</span>
                )}
                {page.next_page_url ? (
                    <Link href={page.next_page_url} preserveScroll className={btn}>
                        Next
                    </Link>
                ) : (
                    <span className={`${btn} opacity-40`}>Next</span>
                )}
            </div>
        </div>
    );
}

/** Search box that updates the URL's ?search= after typing stops. */
export function SearchBox({
    url,
    initial,
    placeholder,
    params = {},
}: {
    url: string;
    initial: string;
    placeholder: string;
    // Other active filters to keep while searching.
    params?: Record<string, unknown>;
}) {
    const [value, setValue] = useState(initial);

    useEffect(() => {
        if (value === initial) return;

        const timer = setTimeout(() => {
            router.get(url, { ...params, search: value || undefined }, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        }, 350);

        return () => clearTimeout(timer);
    }, [value]);

    return (
        <input
            type="search"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            className="w-full max-w-xs rounded-md border border-line bg-white px-2.5 py-1 text-xs text-ink outline-none transition focus:border-gold-500 focus:ring-2 focus:ring-gold-500/10"
        />
    );
}

export const inputClass =
    'w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none transition placeholder:text-line-strong focus:border-gold-500 focus:ring-2 focus:ring-gold-500/10 disabled:bg-cream-50';

export function Field({
    label,
    required = false,
    error,
    children,
    className = '',
}: {
    label: string;
    required?: boolean;
    error?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <label className={`block ${className}`}>
            <span className="text-xs font-medium text-ink-soft">
                {label}
                {required && <span className="ml-0.5 text-danger">*</span>}
            </span>
            <div className="mt-1">{children}</div>
            {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
        </label>
    );
}

// Compact control for filter bars (no full width).
export const filterClass =
    'rounded-md border border-line bg-white px-2.5 py-1 text-xs text-ink outline-none transition focus:border-gold-500 focus:ring-2 focus:ring-gold-500/10';
