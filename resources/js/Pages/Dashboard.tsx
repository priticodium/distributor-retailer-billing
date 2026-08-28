import { Head, Link } from '@inertiajs/react';
import { ReactNode } from 'react';

interface Transaction {
    id: number;
    date: string;
    type: string;
    txn_no: string;
    party_name: string;
    amount: number;
}

interface DashboardStats {
    to_collect: number;
    to_pay: number;
    cash_bank_balance: number;
}

interface DashboardProps {
    stats?: DashboardStats;
    transactions?: Transaction[];
}

export default function Dashboard({
    stats = {
        to_collect: 644468.29,
        to_pay: 322365.71,
        cash_bank_balance: 89810.75,
    },

    transactions = [
        {
            id: 1,
            date: '16 Aug 2026',
            type: 'Payment In',
            txn_no: 'R/PI/26-27/528',
            party_name: 'NAVRANG NOVELTY',
            amount: 815,
        },
        {
            id: 2,
            date: '16 Aug 2026',
            type: 'Sales Invoice',
            txn_no: 'R/SL/26-27/737',
            party_name: 'SHREE SAMARTH KRUPA PLASTIC',
            amount: 4560,
        },
        {
            id: 3,
            date: '16 Aug 2026',
            type: 'Payment In',
            txn_no: 'R/PI/26-27/527',
            party_name: 'SHREE SAMARTH KRUPA PLASTIC',
            amount: 6840,
        },
        {
            id: 4,
            date: '14 Aug 2026',
            type: 'Sales Invoice',
            txn_no: 'R/SL/26-27/736',
            party_name: 'PRARAMBH CHEMIST',
            amount: 1238,
        },
        {
            id: 5,
            date: '14 Aug 2026',
            type: 'Sales Invoice',
            txn_no: 'R/SL/26-27/735',
            party_name: 'PRASIK MEDICAL',
            amount: 400,
        },
    ],
}: DashboardProps) {
    return (
        <>
            <Head title="Dashboard" />

            <div className="flex min-h-screen bg-[#F5F7FA]">

                {/* =========================================================
                    SIDEBAR
                ========================================================== */}

                <aside className="hidden w-[270px] shrink-0 flex-col bg-[#243447] text-white lg:flex">

                    {/* Distributor Profile */}
                    <div className="p-3">
                        <div className="flex items-center justify-between rounded-xl bg-[#2D4054] px-3 py-3">

                            <div className="flex min-w-0 items-center gap-3">

                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D6A84F] text-sm font-semibold text-white">
                                    R
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-white">
                                        R N DISTRIBUTOR
                                    </p>

                                    <p className="mt-1 text-xs text-slate-300">
                                        9819518189
                                    </p>
                                </div>

                            </div>

                            <button
                                type="button"
                                className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                            >
                                <SettingsIcon />
                            </button>

                        </div>
                    </div>

                    {/* Create Sales Invoice */}
                    <div className="px-4 pb-5">

                        <Link
                            href="/invoices/create"
                            className="
                                flex h-11 items-center justify-between
                                rounded-lg
                                bg-[#E3EBEF]
                                px-4
                                text-sm font-semibold
                                text-[#405B68]
                                transition
                                hover:bg-[#D7E3E8]
                            "
                        >

                            <span className="flex items-center gap-2">
                                <PlusIcon />
                                Create Sales Invoice
                            </span>

                            <ChevronDownIcon />

                        </Link>

                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 overflow-y-auto px-3 pb-5">

                        <SidebarSection title="GENERAL">

                            <SidebarItem
                                label="Dashboard"
                                icon={<DashboardIcon />}
                                active
                            />

                            <SidebarItem
                                label="Parties"
                                icon={<PartiesIcon />}
                                hasArrow
                                href="/parties"
                            />

                            <SidebarItem
                                label="Items"
                                icon={<ItemsIcon />}
                                hasArrow
                                href="/items"
                            />

                            <SidebarItem
                                label="Sales"
                                icon={<SalesIcon />}
                                hasArrow
                                href="/sales"
                            />

                            <SidebarItem
                                label="Purchases"
                                icon={<PurchaseIcon />}
                                hasArrow
                                href="/purchases"
                            />

                            <SidebarItem
                                label="Reports"
                                icon={<ReportsIcon />}
                                href="/reports"
                            />

                        </SidebarSection>

                        <SidebarSection title="ACCOUNTING SOLUTIONS">

                            <SidebarItem
                                label="Cash & Bank"
                                icon={<BankIcon />}
                                hasArrow
                                href="/cash-bank"
                            />

                            <SidebarItem
                                label="E-Invoicing"
                                icon={<InvoiceIcon />}
                                href="/e-invoicing"
                            />

                            <SidebarItem
                                label="Automated Bills"
                                icon={<AutomatedBillsIcon />}
                                href="/automated-bills"
                            />

                            <SidebarItem
                                label="Expenses"
                                icon={<ExpenseIcon />}
                                href="/expenses"
                            />

                            <SidebarItem
                                label="Credit Notes"
                                icon={<CreditNoteIcon />}
                                href="/credit-notes"
                            />

                        </SidebarSection>

                    </nav>

                    {/* Sidebar Footer */}
                    <div className="border-t border-white/10 p-4">

                        <SidebarItem
                            label="Settings"
                            icon={<SettingsIcon />}
                            href="/settings"
                        />

                        <div className="mt-5 flex items-center justify-between px-2 text-[10px] text-slate-400">
                            <span>✓ 100% Secure</span>
                            <span>ISO Certified</span>
                        </div>

                    </div>

                </aside>

                {/* =========================================================
                    MAIN
                ========================================================== */}

                <div className="flex min-w-0 flex-1 flex-col">

                    {/* =====================================================
                        HEADER
                    ====================================================== */}

                    <header className="flex h-[66px] shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-5 sm:px-7">

                        <div className="flex items-center gap-3">

                            <button
                                type="button"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 lg:hidden"
                            >
                                <MenuIcon />
                            </button>

                            <div className="rounded-md bg-[#405B68] px-3 py-2 text-sm font-semibold text-white">
                                R N DISTRIBUTOR
                            </div>

                        </div>

                        <div className="flex items-center gap-2 text-slate-500">

                            <HeaderIcon
                                icon={<MonitorIcon />}
                                notification
                            />

                            <HeaderIcon
                                icon={<MegaphoneIcon />}
                            />

                            <HeaderIcon
                                icon={<GiftIcon />}
                            />

                            <HeaderIcon
                                icon={<UsersIcon />}
                            />

                            <HeaderIcon
                                icon={<ChatIcon />}
                                active
                            />

                            <HeaderIcon
                                icon={<KeyboardIcon />}
                            />

                        </div>

                    </header>

                    {/* =====================================================
                        CONTENT
                    ====================================================== */}

                    <main className="flex-1 overflow-auto">

                        <div className="p-5 sm:p-7">

                            <div className="mx-auto max-w-[1500px]">

                                {/* Page Heading */}

                                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                                    <div>

                                        <h1 className="text-lg font-semibold text-[#334155]">
                                            Business Overview
                                        </h1>

                                        <p className="mt-1 text-xs text-[#94A3B8]">
                                            Overview of your business activity
                                        </p>

                                    </div>

                                    <div className="w-fit rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#64748B] shadow-sm">

                                        Last Update:

                                        <span className="ml-1 font-medium text-[#475569]">
                                            16 Aug 2026 | 11:12 PM
                                        </span>

                                        <button
                                            type="button"
                                            className="ml-3 text-[#527D8A] transition hover:text-[#456B77]"
                                        >
                                            ↻
                                        </button>

                                    </div>

                                </div>

                                {/* =================================================
                                    SUMMARY CARDS
                                ================================================== */}

                                <div className="grid gap-4 md:grid-cols-3">

                                    <OverviewCard
                                        title="To Collect"
                                        amount={stats.to_collect}
                                        icon={<ArrowDownIcon />}
                                        type="collect"
                                    />

                                    <OverviewCard
                                        title="To Pay"
                                        amount={stats.to_pay}
                                        icon={<ArrowUpIcon />}
                                        type="pay"
                                    />

                                    <OverviewCard
                                        title="Total Cash + Bank Balance"
                                        amount={stats.cash_bank_balance}
                                        icon={<BankIcon />}
                                        type="balance"
                                    />

                                </div>

                                {/* =================================================
                                    TRANSACTIONS + CHECKLIST
                                ================================================== */}

                                <div className="mt-7 grid gap-5 xl:grid-cols-[1.75fr_.85fr]">

                                    {/* Latest Transactions */}

                                    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                        <SectionHeader title="Latest Transactions" />

                                        <div className="overflow-x-auto">

                                            <table className="w-full min-w-[720px]">

                                                <thead>

                                                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">

                                                        <TableHeader>
                                                            DATE
                                                        </TableHeader>

                                                        <TableHeader>
                                                            TYPE
                                                        </TableHeader>

                                                        <TableHeader>
                                                            TXN NO
                                                        </TableHeader>

                                                        <TableHeader>
                                                            PARTY NAME
                                                        </TableHeader>

                                                        <TableHeader>
                                                            AMOUNT
                                                        </TableHeader>

                                                    </tr>

                                                </thead>

                                                <tbody>

                                                    {transactions.map(
                                                        (transaction) => (
                                                            <tr
                                                                key={transaction.id}
                                                                className="
                                                                    border-b
                                                                    border-[#EEF2F6]
                                                                    last:border-0
                                                                    transition
                                                                    hover:bg-[#F8FAFC]
                                                                "
                                                            >

                                                                <TableCell>
                                                                    {
                                                                        transaction.date
                                                                    }
                                                                </TableCell>

                                                                <TableCell>

                                                                    <span
                                                                        className={
                                                                            transaction.type ===
                                                                            'Payment In'
                                                                                ? 'font-medium text-[#5F9275]'
                                                                                : 'text-[#64748B]'
                                                                        }
                                                                    >
                                                                        {
                                                                            transaction.type
                                                                        }
                                                                    </span>

                                                                </TableCell>

                                                                <TableCell>

                                                                    <span className="font-medium text-[#475569]">
                                                                        {
                                                                            transaction.txn_no
                                                                        }
                                                                    </span>

                                                                </TableCell>

                                                                <TableCell>

                                                                    <span className="block max-w-[210px] font-medium text-[#475569]">
                                                                        {
                                                                            transaction.party_name
                                                                        }
                                                                    </span>

                                                                </TableCell>

                                                                <TableCell>

                                                                    <span className="font-semibold text-[#334155]">
                                                                        {formatCurrency(
                                                                            transaction.amount
                                                                        )}
                                                                    </span>

                                                                </TableCell>

                                                            </tr>
                                                        )
                                                    )}

                                                </tbody>

                                            </table>

                                        </div>

                                        <div className="border-t border-[#EEF2F6] py-3 text-center">

                                            <Link
                                                href="/transactions"
                                                className="
                                                    text-sm font-medium
                                                    text-[#527D8A]
                                                    transition
                                                    hover:text-[#456B77]
                                                "
                                            >
                                                See All Transactions
                                            </Link>

                                        </div>

                                    </section>

                                    {/* Today's Checklist */}

                                    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                        <SectionHeader title="Today's Checklist" />

                                        <div className="flex min-h-[350px] flex-col items-center justify-center px-5 text-center">

                                            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#F1F5F9]">

                                                <div className="text-5xl opacity-70">
                                                    🚧
                                                </div>

                                            </div>

                                            <h3 className="mt-7 text-xl font-medium text-[#475569]">
                                                Coming Soon...
                                            </h3>

                                            <p className="mt-2 max-w-[280px] text-sm leading-6 text-[#94A3B8]">
                                                Smarter daily checklist for
                                                overdue and follow-ups
                                            </p>

                                        </div>

                                    </section>

                                </div>

                                {/* =================================================
                                    SALES REPORT
                                ================================================== */}

                                <section className="mt-7 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                    <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 sm:flex-row sm:items-center">

                                        <div className="flex items-center gap-2">

                                            <span className="text-base font-medium text-[#527D8A]">
                                                Sales Report
                                            </span>

                                            <span className="font-semibold text-[#334155]">
                                                - 10 Aug 2026 to 16 Aug 2026
                                            </span>

                                        </div>

                                        <select
                                            defaultValue="daily"
                                            className="
                                                rounded-lg
                                                border border-[#E2E8F0]
                                                bg-white
                                                px-3 py-2
                                                text-sm text-[#64748B]
                                                outline-none
                                                transition
                                                focus:border-[#527D8A]
                                                focus:ring-2
                                                focus:ring-[#527D8A]/10
                                            "
                                        >

                                            <option value="daily">
                                                Daily
                                            </option>

                                            <option value="weekly">
                                                Weekly
                                            </option>

                                            <option value="monthly">
                                                Monthly
                                            </option>

                                        </select>

                                    </div>

                                    <div className="p-6">

                                        <SalesReportChart />

                                    </div>

                                </section>

                            </div>

                        </div>

                    </main>

                </div>

            </div>
        </>
    );
}

/* =============================================================
   SIDEBAR SECTION
============================================================= */

function SidebarSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="mb-6">

            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                {title}
            </p>

            <div className="space-y-1">
                {children}
            </div>

        </div>
    );
}

/* =============================================================
   SIDEBAR ITEM
============================================================= */

function SidebarItem({
    label,
    icon,
    href = '#',
    active = false,
    hasArrow = false,
}: {
    label: string;
    icon: ReactNode;
    href?: string;
    active?: boolean;
    hasArrow?: boolean;
}) {
    return (
        <Link
            href={href}
            className={`
                group flex items-center justify-between
                rounded-lg px-4 py-3
                text-sm transition-all duration-200
                ${
                    active
                        ? 'bg-[#526D82] font-semibold text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }
            `}
        >

            <span className="flex items-center gap-3">

                <span
                    className={
                        active
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-slate-200'
                    }
                >
                    {icon}
                </span>

                {label}

            </span>

            {hasArrow && (
                <span className="text-slate-400 group-hover:text-slate-200">
                    <ChevronRightIcon />
                </span>
            )}

        </Link>
    );
}

/* =============================================================
   HEADER ICON
============================================================= */

function HeaderIcon({
    icon,
    notification = false,
    active = false,
}: {
    icon: ReactNode;
    notification?: boolean;
    active?: boolean;
}) {
    return (
        <button
            type="button"
            className={`
                relative rounded-lg p-2
                transition
                ${
                    active
                        ? 'bg-[#EEF3F5] text-[#527D8A]'
                        : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#527D8A]'
                }
            `}
        >

            {icon}

            {notification && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#B86B6B] ring-2 ring-white" />
            )}

        </button>
    );
}

/* =============================================================
   OVERVIEW CARD
============================================================= */

function OverviewCard({
    title,
    amount,
    icon,
    type,
}: {
    title: string;
    amount: number;
    icon: ReactNode;
    type: 'collect' | 'pay' | 'balance';
}) {
    const styles = {
        collect: {
            background:
                'bg-gradient-to-br from-[#F2F8F5] via-white to-white',
            iconBg: 'bg-[#E4F0E9]',
            iconColor: 'text-[#5F9275]',
            titleColor: 'text-[#5F9275]',
        },

        pay: {
            background:
                'bg-gradient-to-br from-[#FAF7F0] via-white to-white',
            iconBg: 'bg-[#F3EBDD]',
            iconColor: 'text-[#A17F4E]',
            titleColor: 'text-[#A17F4E]',
        },

        balance: {
            background:
                'bg-gradient-to-br from-[#F1F6F8] via-white to-white',
            iconBg: 'bg-[#E3EBEF]',
            iconColor: 'text-[#527D8A]',
            titleColor: 'text-[#527D8A]',
        },
    };

    const current = styles[type];

    return (
        <div
            className={`
                relative overflow-hidden
                rounded-xl
                border border-[#E2E8F0]
                p-5
                shadow-sm
                transition-all duration-200
                hover:-translate-y-0.5
                hover:shadow-md
                ${current.background}
            `}
        >

            <div className="flex items-center justify-between">

                <div
                    className={`
                        flex items-center gap-2
                        text-sm font-medium
                        ${current.titleColor}
                    `}
                >

                    <span
                        className={`
                            flex h-8 w-8 items-center justify-center
                            rounded-lg
                            ${current.iconBg}
                            ${current.iconColor}
                        `}
                    >
                        {icon}
                    </span>

                    <span>{title}</span>

                </div>

                <button
                    type="button"
                    className="rounded-lg p-1 text-[#CBD5E1] transition hover:bg-slate-100 hover:text-[#64748B]"
                >
                    <ArrowCornerIcon />
                </button>

            </div>

            <p className="mt-4 text-2xl font-semibold tracking-tight text-[#334155]">
                {formatCurrency(amount)}
            </p>

        </div>
    );
}

/* =============================================================
   SECTION HEADER
============================================================= */

function SectionHeader({
    title,
}: {
    title: string;
}) {
    return (
        <div className="border-b border-[#E2E8F0] px-4 py-3.5">

            <h2 className="text-base font-semibold text-[#334155]">
                {title}
            </h2>

        </div>
    );
}

/* =============================================================
   TABLE
============================================================= */

function TableHeader({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <th className="px-4 py-3 text-left text-[11px] font-semibold tracking-wide text-[#64748B]">
            {children}
        </th>
    );
}

function TableCell({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <td className="px-4 py-3.5 text-sm text-[#64748B]">
            {children}
        </td>
    );
}

/* =============================================================
   SALES REPORT CHART
============================================================= */

function SalesReportChart() {
    const values = [35, 48, 42, 68, 82, 62, 91];

    return (
        <div className="relative h-[260px]">

            {/* Y Axis */}
            <div className="absolute bottom-7 left-0 top-2 flex flex-col justify-between text-[10px] text-[#94A3B8]">

                <span>₹ 30,000</span>
                <span>₹ 20,000</span>
                <span>₹ 10,000</span>
                <span>₹ 0</span>

            </div>

            {/* Chart Area */}

            <div className="absolute bottom-7 left-16 right-0 top-2">

                {/* Grid */}

                <div className="absolute inset-0 flex flex-col justify-between">

                    {[1, 2, 3, 4].map((item) => (
                        <div
                            key={item}
                            className="border-t border-dashed border-[#E2E8F0]"
                        />
                    ))}

                    <div className="border-t border-[#CBD5E1]" />

                </div>

                {/* Bars */}

                <div className="relative flex h-full items-end justify-around gap-3 px-4">

                    {values.map((value, index) => (
                        <div
                            key={index}
                            className="group flex h-full flex-1 items-end justify-center"
                        >

                            <div
                                className="
                                    w-8 rounded-t-md
                                    bg-[#8AA9B3]
                                    opacity-60
                                    transition-all duration-200
                                    group-hover:bg-[#527D8A]
                                    group-hover:opacity-90
                                "
                                style={{
                                    height: `${value}%`,
                                }}
                            />

                        </div>
                    ))}

                </div>

            </div>

            {/* X Axis */}

            <div className="absolute bottom-0 left-16 right-0 flex justify-around text-[10px] text-[#94A3B8]">

                <span>10 Aug</span>
                <span>11 Aug</span>
                <span>12 Aug</span>
                <span>13 Aug</span>
                <span>14 Aug</span>
                <span>15 Aug</span>
                <span>16 Aug</span>

            </div>

        </div>
    );
}

/* =============================================================
   HELPERS
============================================================= */

function formatCurrency(value: number) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
}

/* =============================================================
   ICONS
============================================================= */

function DashboardIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
    );
}

function PartiesIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <circle cx="9" cy="8" r="3" />
            <path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6" />
            <path d="M16 5a3 3 0 0 1 0 6" />
            <path d="M18 14c2 .5 3 2.3 3 5" />
        </svg>
    );
}

function ItemsIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
            <path d="m4 7.5 8 4.5 8-4.5" />
            <path d="M12 12v9" />
        </svg>
    );
}

function SalesIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 19V5" />
            <path d="M4 19h17" />
            <path d="m7 15 3-4 3 2 5-6" />
        </svg>
    );
}

function PurchaseIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M3 6h18" />
            <path d="M5 6v13h14V6" />
            <path d="m8 10 4 4 4-4" />
        </svg>
    );
}

function ReportsIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 19V5" />
            <path d="M4 19h17" />
            <path d="M8 16v-4" />
            <path d="M12 16V8" />
            <path d="M16 16v-6" />
        </svg>
    );
}

function BankIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M3 10h18" />
            <path d="m5 10 7-6 7 6" />
            <path d="M5 10v8M9 10v8M15 10v8M19 10v8" />
            <path d="M3 18h18v2H3z" />
        </svg>
    );
}

function InvoiceIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M6 2h9l4 4v16H6z" />
            <path d="M14 2v5h5" />
            <path d="M9 13h6M9 17h6M9 9h2" />
        </svg>
    );
}

function AutomatedBillsIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
        </svg>
    );
}

function ExpenseIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h5" />
        </svg>
    );
}

function CreditNoteIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 5h16v14H4z" />
            <path d="M8 12h8M12 8v8" />
        </svg>
    );
}

function SettingsIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-2.5v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6v-2.5h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L9 5.7l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V4h2.5v.6a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1L19 7.5l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0-1.5 1h.1v2.5h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
    );
}

function PlusIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}

function ChevronDownIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="m6 9 6 6 6-6" />
        </svg>
    );
}

function ChevronRightIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="m9 6 6 6-6 6" />
        </svg>
    );
}

function ArrowDownIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
    );
}

function ArrowUpIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
    );
}

function ArrowCornerIcon() {
    return (
        <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M7 17 17 7" />
            <path d="M7 7h10v10" />
        </svg>
    );
}

function MonitorIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <rect x="3" y="4" width="18" height="14" rx="2" />
            <path d="M8 21h8M12 18v3" />
        </svg>
    );
}

function MegaphoneIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="m4 11 13-5v12L4 14z" />
            <path d="M17 10h3v4h-3" />
            <path d="m7 15 1 5" />
        </svg>
    );
}

function GiftIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <rect x="4" y="9" width="16" height="11" rx="1" />
            <path d="M12 9v11M3 9h18M12 9H8.5a2.5 2.5 0 1 1 2.5-2.5V9ZM12 9h3.5A2.5 2.5 0 1 0 13 6.5V9Z" />
        </svg>
    );
}

function UsersIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <circle cx="9" cy="8" r="3" />
            <circle cx="17" cy="9" r="2.5" />
            <path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6" />
            <path d="M15 15c3 .2 5 2 5 5" />
        </svg>
    );
}

function ChatIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 5h16v11H8l-4 4z" />
            <path d="M8 10h.01M12 10h.01M16 10h.01" />
        </svg>
    );
}

function KeyboardIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <rect x="3" y="6" width="18" height="12" rx="2" />
            <path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M7 14h10" />
        </svg>
    );
}

function MenuIcon() {
    return (
        <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
    );
}