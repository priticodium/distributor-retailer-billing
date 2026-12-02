import { Head, Link, router, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import type { SharedProps } from '../types';
import { useCan } from '../Components/can';
import {
    ArrowDownIcon,
    BankIcon,
    ChevronDownIcon,
    ChevronRightIcon,
    CloseIcon,
    DashboardIcon,
    LogoutIcon,
    MenuIcon,
    ItemsIcon,
    PartiesIcon,
    PlusIcon,
    ReportsIcon,
    SalesIcon,
    SettingsIcon,
    UsersIcon,
} from '../Components/Icons';

interface NavItem {
    label: string;
    href: string;
    icon?: ReactNode;
    /** Hidden unless the user has this permission (server enforces it too). */
    permission: string;
    /** Path prefix that also marks this item active. */
    match?: string;
}

interface NavGroup {
    label: string;
    icon: ReactNode;
    children: NavItem[];
}

type NavEntry = NavItem | NavGroup;

const NAV: NavEntry[] = [
    { label: 'Dashboard', href: '/dashboard', icon: <DashboardIcon />, permission: 'dashboard.view' },
    { label: 'Parties', href: '/parties', icon: <PartiesIcon />, permission: 'parties.view' },
    {
        label: 'Products',
        icon: <ItemsIcon />,
        children: [
            { label: 'Companies', href: '/companies', permission: 'products.view' },
            { label: 'Product Master', href: '/products', permission: 'products.view' },
        ],
    },
    {
        label: 'Billing',
        icon: <SalesIcon />,
        children: [
            { label: 'Sales Invoices', href: '/sales', permission: 'sales.view' },
            { label: 'Purchase Invoices', href: '/purchases', permission: 'purchases.view' },
        ],
    },
    {
        label: 'Payments',
        icon: <ArrowDownIcon />,
        children: [
            { label: 'Payment In', href: '/payments-in', permission: 'payments.view' },
            { label: 'Payment Out', href: '/payments-out', permission: 'payments.view' },
        ],
    },
    { label: 'Cash & Bank', href: '/cash-bank', icon: <BankIcon />, permission: 'cash_bank.view' },
    { label: 'Reports', href: '/reports', icon: <ReportsIcon />, permission: 'reports.view' },
    {
        label: 'Administration',
        icon: <UsersIcon />,
        children: [
            { label: 'Users', href: '/users', permission: 'users.view' },
            { label: 'Roles', href: '/roles', permission: 'roles.view' },
            { label: 'Permissions', href: '/permissions', permission: 'roles.view' },
            { label: 'Activity Logs', href: '/activity-logs', permission: 'activity_logs.view' },
        ],
    },
    { label: 'Setup', href: '/settings/business', match: '/settings', icon: <SettingsIcon />, permission: 'settings.view' },
];

const isGroup = (entry: NavEntry): entry is NavGroup => 'children' in entry;

const isActive = (path: string, item: NavItem) =>
    path === item.href || path.startsWith((item.match ?? item.href) + '/');

const CREATE_MENU = [
    { label: 'Sales Invoice', href: '/invoices/create?type=sales', permission: 'sales.create' },
    { label: 'Purchase Invoice', href: '/invoices/create?type=purchase', permission: 'purchases.create' },
    { label: 'Payment In', href: '/payments/create?type=in', permission: 'payments.create' },
    { label: 'Payment Out', href: '/payments/create?type=out', permission: 'payments.create' },
    { label: 'Party', href: '/parties/create', permission: 'parties.create' },
    { label: 'User', href: '/users/create', permission: 'users.create' },
];

export default function AppLayout({
    title,
    breadcrumb,
    children,
}: {
    title: string;
    breadcrumb?: string;
    children: ReactNode;
}) {
    const { business, flash } = usePage<SharedProps>().props;
    const can = useCan();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

    useEffect(() => {
        const text = flash?.success ?? flash?.error ?? null;
        setToast(text ? { text, ok: !!flash?.success } : null);

        if (!text) return;

        const timer = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(timer);
    }, [flash?.success, flash?.error]);

    const businessName = business?.name ?? '';

    return (
        <>
            <Head title={title} />

            <div className="flex min-h-screen bg-paper">

                {/* Mobile backdrop */}
                {sidebarOpen && (
                    <div
                        className="fixed inset-0 z-30 bg-black/40 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}

                <aside
                    className={`
                        fixed inset-y-0 left-0 z-40 flex w-[236px] shrink-0 flex-col print:hidden
                        border-r border-line bg-white transition-transform duration-200
                        lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
                        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                    `}
                >
                    {/* Business */}
                    <div className="p-3">
                        <div className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
                            {business?.logo_url ? (
                                <img src={business.logo_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-contain" />
                            ) : (
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400">
                                    {businessName.trim().charAt(0).toUpperCase() || '?'}
                                </span>
                            )}
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-semibold leading-tight text-ink">{businessName}</span>
                                <span className="block truncate text-[11px] text-muted">{business?.email ?? business?.phone ?? ''}</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(false)}
                                className="rounded p-1 text-muted hover:bg-cream-100 lg:hidden"
                                aria-label="Close menu"
                            >
                                <CloseIcon />
                            </button>
                        </div>
                    </div>

                    <div className="px-3 pb-3">
                        <CreateMenu items={CREATE_MENU.filter((item) => can(item.permission))} />
                    </div>

                    <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3" aria-label="Main">
                        {NAV.map((entry) =>
                            isGroup(entry) ? (
                                <SidebarGroup key={entry.label} group={entry} items={entry.children.filter((c) => can(c.permission))} />
                            ) : (
                                can(entry.permission) && <SidebarLink key={entry.href} item={entry} />
                            )
                        )}
                    </nav>

                    <div className="border-t border-line p-2">
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13px] text-ink-soft transition hover:bg-cream-100 hover:text-ink"
                        >
                            <span className="text-muted">
                                <LogoutIcon />
                            </span>
                            Log out
                        </button>
                    </div>
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">

                    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-white px-4 sm:px-5 print:hidden">

                        <div className="flex min-w-0 items-center gap-3">

                            <button
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-lg p-2 text-muted transition hover:bg-cream-100 lg:hidden"
                                aria-label="Open menu"
                            >
                                <MenuIcon />
                            </button>

                            <div className="truncate rounded-md bg-navy-900 px-2.5 py-1.5 text-[13px] font-semibold text-cream-50">
                                {businessName}
                            </div>

                            {breadcrumb && (
                                <>
                                    <span className="text-faint">/</span>
                                    <span className="truncate text-sm font-medium text-ink-soft">
                                        {breadcrumb}
                                    </span>
                                </>
                            )}

                        </div>

                        <UserMenu />

                    </header>

                    <main className="flex-1">
                        <div className="p-4 sm:p-5 print:p-0">
                            <div className="mx-auto max-w-[1500px]">
                                {children}
                            </div>
                        </div>
                    </main>

                </div>

            </div>

            {toast && (
                <div
                    role="status"
                    className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${
                        toast.ok ? 'bg-success' : 'bg-danger'
                    }`}
                >
                    <span>{toast.ok ? '✓' : '!'}</span>
                    <span>{toast.text}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        className="ml-2 text-white/70 hover:text-white"
                        aria-label="Dismiss"
                    >
                        ×
                    </button>
                </div>
            )}
        </>
    );
}

function CreateMenu({ items }: { items: { label: string; href: string }[] }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const close = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);

    if (items.length === 0) return null;

    const [primary, ...rest] = items;

    return (
        <div ref={ref} className="relative">

            <div className="flex h-8 overflow-hidden rounded-md bg-gold-400 text-xs font-semibold text-navy-900 shadow-sm">

                <Link
                    href={primary.href}
                    className="flex min-w-0 flex-1 items-center gap-2 truncate px-3 transition hover:bg-gold-300"
                >
                    <PlusIcon />
                    Create {primary.label}
                </Link>

                {rest.length > 0 && (
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    className="border-l border-navy-900/20 px-3 transition hover:bg-gold-300"
                    aria-label="More create options"
                    aria-expanded={open}
                >
                    <ChevronDownIcon />
                </button>
                )}

            </div>

            {open && rest.length > 0 && (
                <div className="absolute left-0 right-0 top-10 z-50 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-xl">
                    {rest.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setOpen(false)}
                            className="block px-4 py-2.5 text-sm text-ink transition hover:bg-cream-100"
                        >
                            {item.label}
                        </Link>
                    ))}
                </div>
            )}

        </div>
    );
}

function SidebarLink({ item, nested = false }: { item: NavItem; nested?: boolean }) {
    const path = usePage().url.split('?')[0];
    const active = isActive(path, item);

    return (
        <Link
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`group flex items-center gap-3 rounded-md text-[13.5px] transition ${
                nested ? 'py-1.5 pl-10 pr-3' : 'px-3 py-2'
            } ${
                active
                    ? 'bg-cream-100 font-semibold text-navy-900 shadow-[inset_3px_0_0_var(--color-gold-500)]'
                    : 'text-ink-soft hover:bg-cream-50 hover:text-ink'
            }`}
        >
            {item.icon && (
                <span className={active ? 'text-gold-700' : 'text-muted group-hover:text-ink-soft'}>{item.icon}</span>
            )}
            {item.label}
        </Link>
    );
}

function SidebarGroup({ group, items }: { group: NavGroup; items: NavItem[] }) {
    const path = usePage().url.split('?')[0];
    const containsActive = items.some((item) => isActive(path, item));
    const [open, setOpen] = useState(containsActive);

    useEffect(() => {
        if (containsActive) setOpen(true);
    }, [containsActive]);

    if (items.length === 0) return null;

    return (
        <div>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className={`group flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13.5px] transition hover:bg-cream-50 ${
                    containsActive ? 'font-semibold text-navy-900' : 'text-ink-soft hover:text-ink'
                }`}
            >
                <span className={containsActive ? 'text-gold-700' : 'text-muted group-hover:text-ink-soft'}>{group.icon}</span>
                <span className="flex-1 text-left">{group.label}</span>
                <span className={`text-faint transition-transform ${open ? 'rotate-90' : ''}`}>
                    <ChevronRightIcon />
                </span>
            </button>
            {open && (
                <div className="mt-0.5 space-y-0.5">
                    {items.map((item) => (
                        <SidebarLink key={item.href} item={item} nested />
                    ))}
                </div>
            )}
        </div>
    );
}

function UserMenu() {
    const { auth } = usePage<SharedProps>().props;
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const user = auth.user;

    useEffect(() => {
        const close = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);

    if (!user) return null;

    const initials = user.name
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .join('')
        .slice(0, 2)
        .toUpperCase();

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-cream-100"
                aria-expanded={open}
            >
                <span className="hidden text-right sm:block">
                    <span className="block text-sm font-semibold leading-tight text-ink">{user.name}</span>
                    <span className="block text-xs text-muted">{user.role ?? 'No role'}</span>
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400">
                    {initials}
                </span>
            </button>

            {open && (
                <div className="absolute right-0 top-12 z-50 w-72 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
                    <div className="border-b border-line-soft px-4 py-3">
                        <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                        <p className="mt-2 text-xs text-faint">
                            Last login:{' '}
                            <span className="text-ink-soft">
                                {user.previous_login_at ?? 'This is your first login'}
                            </span>
                            {user.previous_login_ip && <span> · {user.previous_login_ip}</span>}
                        </p>
                    </div>
                    <Link
                        href="/profile"
                        onClick={() => setOpen(false)}
                        className="block px-4 py-2.5 text-sm text-ink transition hover:bg-cream-100"
                    >
                        My Profile
                    </Link>
                    <button
                        type="button"
                        onClick={() => router.post('/logout')}
                        className="block w-full px-4 py-2.5 text-left text-sm text-danger transition hover:bg-danger-50"
                    >
                        Log out
                    </button>
                </div>
            )}
        </div>
    );
}
