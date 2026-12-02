import { Link } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { useCan } from '../../Components/can';
import { PageHeader } from '../../Components/ui';

interface Report {
    id: string;
    label: string;
    href: string;
    /** Extra permission beyond reports.view. */
    permission?: string;
}

interface Group {
    title: string;
    icon: ReactNode;
    reports: Report[];
}

const icon = (d: string) => (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
);

const GROUPS: Group[] = [
    {
        title: 'GST',
        icon: icon('M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z'),
        reports: [
            { id: 'gstr1', label: 'GSTR-1 (Sales)', href: '/reports/gstr-1' },
            { id: 'gstr2', label: 'GSTR-2 (Purchase)', href: '/reports/gstr-2' },
            { id: 'gstr3b', label: 'GSTR-3b', href: '/reports/gstr-3b' },
            { id: 'gst-purchase-hsn', label: 'GST Purchase (With HSN)', href: '/reports/gst-items/purchase' },
            { id: 'gst-sales-hsn', label: 'GST Sales (With HSN)', href: '/reports/gst-items/sales' },
            { id: 'hsn-sales', label: 'HSN Wise Sales Summary', href: '/reports/hsn' },
            { id: 'gst-summary', label: 'GST Summary (Output vs Input)', href: '/reports/gst' },
        ],
    },
    {
        title: 'Transaction',
        icon: icon('M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01'),
        reports: [
            { id: 'audit', label: 'Audit Trail', href: '/activity-logs', permission: 'activity_logs.view' },
            { id: 'bill-profit', label: 'Bill Wise Profit', href: '/reports/bill-profit' },
            { id: 'cash-bank', label: 'Cash and Bank Report (All Payments)', href: '/reports/cash-bank' },
            { id: 'daybook', label: 'Daybook', href: '/reports/daybook' },
            { id: 'payments', label: 'Payment Register', href: '/reports/payments' },
            { id: 'purchase-register', label: 'Purchase Register', href: '/reports/register/purchase' },
            { id: 'purchase-summary', label: 'Purchase Summary', href: '/reports/summary/purchase' },
            { id: 'sales-register', label: 'Sales Register', href: '/reports/register/sales' },
            { id: 'sales-summary', label: 'Sales Summary', href: '/reports/summary/sales' },
        ],
    },
    {
        title: 'Accounts',
        icon: icon('M3 6l9-3 9 3M4 10h16M6 10v8m4-8v8m4-8v8m4-8v8M3 21h18'),
        reports: [
            { id: 'balance-sheet', label: 'Balance Sheet', href: '/reports/balance-sheet' },
            { id: 'profit-loss', label: 'Profit And Loss Report', href: '/reports/profit-loss' },
        ],
    },
    {
        title: 'Party',
        icon: icon('M17 20h5v-2a3 3 0 00-5.36-1.86M17 20H7m10 0v-2c0-.66-.13-1.28-.36-1.86M7 20H2v-2a3 3 0 015.36-1.86M7 20v-2c0-.66.13-1.28.36-1.86m0 0a5 5 0 019.28 0M15 7a3 3 0 11-6 0 3 3 0 016 0z'),
        reports: [
            { id: 'receivables', label: 'Receivables (Ageing)', href: '/reports/outstanding' },
            { id: 'payables', label: 'Payables (Ageing)', href: '/reports/outstanding?type=payable' },
            { id: 'ledger', label: 'Party Ledger (Statement)', href: '/reports/ledger' },
        ],
    },
    {
        title: 'Item / Stock',
        icon: icon('M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4'),
        reports: [{ id: 'stock', label: 'Stock Summary', href: '/reports/stock' }],
    },
];

const DEFAULT_FAVOURITES = ['balance-sheet', 'gstr1', 'profit-loss', 'sales-summary'];
const STORAGE_KEY = 'reports.favourites';
const VISIBLE = 5;

function loadFavourites(): string[] {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        return saved ? JSON.parse(saved) : DEFAULT_FAVOURITES;
    } catch {
        return DEFAULT_FAVOURITES;
    }
}

function Star({ on, onClick }: { on: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={(e) => {
                e.preventDefault();
                onClick();
            }}
            title={on ? 'Remove from favourites' : 'Add to favourites'}
            className={`shrink-0 transition ${on ? 'text-gold-500' : 'text-line-strong opacity-0 group-hover:opacity-100 hover:text-gold-500'}`}
        >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6}>
                <path strokeLinejoin="round" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z" />
            </svg>
        </button>
    );
}

function Section({
    title,
    icon,
    reports,
    favourites,
    toggle,
    empty,
}: {
    title: string;
    icon: ReactNode;
    reports: Report[];
    favourites: string[];
    toggle: (id: string) => void;
    empty?: string;
}) {
    const [open, setOpen] = useState(false);
    const shown = open ? reports : reports.slice(0, VISIBLE);

    return (
        <section className="border-b border-line md:border-r [&:nth-child(3n)]:md:border-r-0">
            <div className="flex items-center gap-2 border-b border-line-soft bg-cream-50 px-4 py-2.5 text-xs font-semibold text-ink">
                <span className="text-muted">{icon}</span>
                {title}
            </div>
            <ul className="py-1">
                {reports.length === 0 && <li className="px-4 py-3 text-xs text-faint">{empty}</li>}
                {shown.map((r) => (
                    <li key={r.id}>
                        <Link href={r.href} className="group flex items-center justify-between gap-2 px-4 py-2 text-[13px] text-ink-soft transition hover:bg-cream-50 hover:text-ink">
                            {r.label}
                            <Star on={favourites.includes(r.id)} onClick={() => toggle(r.id)} />
                        </Link>
                    </li>
                ))}
            </ul>
            {reports.length > VISIBLE && (
                <button type="button" onClick={() => setOpen(!open)} className="mb-2 ml-4 inline-flex items-center gap-1 text-xs font-medium text-gold-700 hover:underline">
                    {open ? 'See less' : `See more (${reports.length - VISIBLE})`}
                    <svg className={`h-3 w-3 transition ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
            )}
        </section>
    );
}

export default function ReportsIndex() {
    const can = useCan();
    const [favourites, setFavourites] = useState<string[]>(DEFAULT_FAVOURITES);

    useEffect(() => setFavourites(loadFavourites()), []);

    const toggle = (id: string) => {
        const next = favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id];
        setFavourites(next);
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
            // Storage blocked: favourites just won't be remembered.
        }
    };

    const groups = GROUPS.map((g) => ({ ...g, reports: g.reports.filter((r) => !r.permission || can(r.permission)) }));
    const all = groups.flatMap((g) => g.reports);
    const favouriteReports = favourites.map((id) => all.find((r) => r.id === id)).filter((r): r is Report => !!r);

    return (
        <AppLayout title="Reports" breadcrumb="Reports">
            <PageHeader title="Reports" subtitle="Every report can be filtered by date, printed and exported to CSV. Star the ones you use most." />

            <div className="grid overflow-hidden rounded-lg border border-line bg-white shadow-sm md:grid-cols-3">
                <Section
                    title="Favourites"
                    icon={icon('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z')}
                    reports={favouriteReports}
                    favourites={favourites}
                    toggle={toggle}
                    empty="Star a report to pin it here."
                />
                {groups.map((g) => (
                    <Section key={g.title} title={g.title} icon={g.icon} reports={g.reports} favourites={favourites} toggle={toggle} />
                ))}
            </div>
        </AppLayout>
    );
}
