import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEvent, ReactNode, useEffect, useState } from 'react';

interface PartyForm {
    party_name: string;
    mobile: string;
    email: string;

    opening_balance: string;
    opening_balance_type: 'to_collect' | 'to_pay';

    gstin: string;
    pan_number: string;

    party_type: 'customer' | 'supplier' | 'both';
    party_category: string;

    billing_address: string;
    shipping_address: string;

    credit_period: string;
    credit_limit: string;
}

export default function CreateParty() {
    const [sameAsBilling, setSameAsBilling] = useState(true);

    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
    } = useForm<PartyForm>({
        party_name: '',
        mobile: '',
        email: '',

        opening_balance: '0',
        opening_balance_type: 'to_collect',

        gstin: '',
        pan_number: '',

        party_type: 'customer',
        party_category: '',

        billing_address: '',
        shipping_address: '',

        credit_period: '30',
        credit_limit: '0',
    });

    useEffect(() => {
    if (sameAsBilling && data.shipping_address !== data.billing_address) {
        setData('shipping_address', data.billing_address);
    }
}, [data.billing_address, sameAsBilling]);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        post('/parties');
    };

    const saveAndNew = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        post('/parties', {
            onSuccess: () => {
                reset();

                setSameAsBilling(true);
            },
        });
    };

    const getGstinDetails = () => {
        const gstin = data.gstin.trim().toUpperCase();

        setData('gstin', gstin);

        if (gstin.length !== 15) {
            return;
        }

        /*
         * GST API integration can be added here later.
         *
         * Example:
         *
         * router.post('/parties/gstin-details', {
         *     gstin
         * });
         */
    };

    return (
        <>
            <Head title="Create Party" />

            <div className="flex min-h-screen bg-[#F5F7FA]">

                {/* =====================================================
                    SIDEBAR
                ====================================================== */}

                <Sidebar />

                {/* =====================================================
                    MAIN
                ====================================================== */}

                <div className="flex min-w-0 flex-1 flex-col">

                    {/* Header */}

                    <header className="flex h-[66px] shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-5 sm:px-7">

                        <div className="flex items-center gap-3">

                            <button
                                type="button"
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
                            >
                                <MenuIcon />
                            </button>

                            <div className="rounded-md bg-[#405B68] px-3 py-2 text-sm font-semibold text-white">
                                R N DISTRIBUTOR
                            </div>

                            <span className="text-slate-400">
                                /
                            </span>

                            <span className="text-sm font-medium text-[#475569]">
                                Create Party
                            </span>

                        </div>

                        <div className="flex items-center gap-3">

                            <button
                                type="button"
                                className="hidden rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm text-[#475569] transition hover:bg-[#F8FAFC] sm:flex"
                            >
                                Party Settings
                                <SettingsIcon />
                            </button>

                            <Link
                                href="/parties"
                                className="hidden rounded-lg border border-[#527D8A] px-5 py-2 text-sm font-semibold text-[#527D8A] transition hover:bg-[#F1F6F8] sm:block"
                            >
                                Cancel
                            </Link>

                            <button
                                form="party-form"
                                type="submit"
                                disabled={processing}
                                className="
                                    rounded-lg
                                    bg-[#527D8A]
                                    px-7 py-2
                                    text-sm font-semibold
                                    text-white
                                    transition
                                    hover:bg-[#456B77]
                                    disabled:cursor-not-allowed
                                    disabled:opacity-60
                                "
                            >
                                {processing ? 'Saving...' : 'Save'}
                            </button>

                        </div>

                    </header>

                    {/* =====================================================
                        FORM CONTENT
                    ====================================================== */}

                    <main className="flex-1 overflow-auto">

                        <form
                            id="party-form"
                            onSubmit={submit}
                            className="mx-auto max-w-[1500px] p-5 sm:p-7"
                        >

                            {/* =================================================
                                GENERAL DETAILS
                            ================================================== */}

                            <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                <SectionTitle title="General Details" />

                                <div className="p-6">

                                    {/* First Row */}

                                    <div className="grid gap-5 lg:grid-cols-4">

                                        <InputField
                                            label="Party Name"
                                            required
                                            value={data.party_name}
                                            onChange={(value) =>
                                                setData(
                                                    'party_name',
                                                    value
                                                )
                                            }
                                            placeholder="Enter name"
                                            error={errors.party_name}
                                        />

                                        <InputField
                                            label="Mobile Number"
                                            value={data.mobile}
                                            onChange={(value) =>
                                                setData(
                                                    'mobile',
                                                    value
                                                )
                                            }
                                            placeholder="Enter mobile number"
                                            error={errors.mobile}
                                        />

                                        <InputField
                                            label="Email"
                                            type="email"
                                            value={data.email}
                                            onChange={(value) =>
                                                setData(
                                                    'email',
                                                    value
                                                )
                                            }
                                            placeholder="Enter email"
                                            error={errors.email}
                                        />

                                        <div>

                                            <label className="mb-2 block text-sm font-medium text-[#527D8A]">
                                                Opening Balance
                                            </label>

                                            <div className="flex">

                                                <div className="flex h-11 items-center rounded-l-lg border border-r-0 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#64748B]">
                                                    ₹
                                                </div>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={
                                                        data.opening_balance
                                                    }
                                                    onChange={(event) =>
                                                        setData(
                                                            'opening_balance',
                                                            event.target.value
                                                        )
                                                    }
                                                    className="
                                                        h-11
                                                        min-w-0
                                                        flex-1
                                                        border
                                                        border-[#E2E8F0]
                                                        bg-white
                                                        px-3
                                                        text-sm
                                                        text-[#334155]
                                                        outline-none
                                                        focus:border-[#527D8A]
                                                        focus:ring-2
                                                        focus:ring-[#527D8A]/10
                                                    "
                                                />

                                                <select
                                                    value={
                                                        data.opening_balance_type
                                                    }
                                                    onChange={(event) =>
                                                        setData(
                                                            'opening_balance_type',
                                                            event.target
                                                                .value as
                                                                | 'to_collect'
                                                                | 'to_pay'
                                                        )
                                                    }
                                                    className="
                                                        h-11
                                                        w-[130px]
                                                        rounded-r-lg
                                                        border
                                                        border-l-0
                                                        border-[#E2E8F0]
                                                        bg-white
                                                        px-3
                                                        text-sm
                                                        text-[#475569]
                                                        outline-none
                                                        focus:border-[#527D8A]
                                                    "
                                                >
                                                    <option value="to_collect">
                                                        To Collect
                                                    </option>

                                                    <option value="to_pay">
                                                        To Pay
                                                    </option>
                                                </select>

                                            </div>

                                            {errors.opening_balance && (
                                                <FieldError>
                                                    {
                                                        errors.opening_balance
                                                    }
                                                </FieldError>
                                            )}

                                        </div>

                                    </div>

                                    {/* GST + PAN */}

                                    <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_.55fr_1fr]">

                                        <div>

                                            <label className="mb-2 block text-sm font-medium text-[#527D8A]">
                                                GSTIN
                                            </label>

                                            <div className="flex gap-3">

                                                <input
                                                    value={data.gstin}
                                                    maxLength={15}
                                                    onChange={(event) =>
                                                        setData(
                                                            'gstin',
                                                            event.target.value.toUpperCase()
                                                        )
                                                    }
                                                    placeholder="ex: 29XXXXX9438X1XX"
                                                    className="
                                                        h-11
                                                        flex-1
                                                        rounded-lg
                                                        border
                                                        border-[#E2E8F0]
                                                        bg-white
                                                        px-3
                                                        text-sm
                                                        uppercase
                                                        text-[#334155]
                                                        outline-none
                                                        focus:border-[#527D8A]
                                                        focus:ring-2
                                                        focus:ring-[#527D8A]/10
                                                    "
                                                />

                                                <button
                                                    type="button"
                                                    onClick={getGstinDetails}
                                                    className="
                                                        h-11
                                                        min-w-[150px]
                                                        rounded-lg
                                                        bg-[#DCE7EB]
                                                        px-5
                                                        text-sm
                                                        font-semibold
                                                        text-[#405B68]
                                                        transition
                                                        hover:bg-[#CFDDE2]
                                                    "
                                                >
                                                    Get Details
                                                </button>

                                            </div>

                                            {errors.gstin && (
                                                <FieldError>
                                                    {errors.gstin}
                                                </FieldError>
                                            )}

                                            <p className="mt-2 text-xs text-[#94A3B8]">
                                                Note: You can auto populate
                                                party details from GSTIN.
                                            </p>

                                        </div>

                                        <div />

                                        <InputField
                                            label="PAN Number"
                                            value={data.pan_number}
                                            maxLength={10}
                                            onChange={(value) =>
                                                setData(
                                                    'pan_number',
                                                    value.toUpperCase()
                                                )
                                            }
                                            placeholder="Enter party PAN Number"
                                            error={errors.pan_number}
                                        />

                                    </div>

                                    <div className="my-7 border-t border-[#E2E8F0]" />

                                    {/* Party Type */}

                                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">

                                        <SelectField
                                            label="Party Type"
                                            required
                                            value={data.party_type}
                                            onChange={(value) =>
                                                setData(
                                                    'party_type',
                                                    value as
                                                        | 'customer'
                                                        | 'supplier'
                                                        | 'both'
                                                )
                                            }
                                        >

                                            <option value="customer">
                                                Customer
                                            </option>

                                            <option value="supplier">
                                                Supplier
                                            </option>

                                            <option value="both">
                                                Customer & Supplier
                                            </option>

                                        </SelectField>

                                        <InputField
                                            label="Party Category"
                                            value={
                                                data.party_category
                                            }
                                            onChange={(value) =>
                                                setData(
                                                    'party_category',
                                                    value
                                                )
                                            }
                                            placeholder="Search Categories"
                                        />

                                    </div>

                                </div>

                            </section>

                            {/* =================================================
                                ADDRESS
                            ================================================== */}

                            <section className="mt-5 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                <SectionTitle title="Address" />

                                <div className="p-6">

                                    <div className="grid gap-6 lg:grid-cols-2">

                                        {/* Billing */}

                                        <div>

                                            <label className="mb-2 block text-sm font-medium text-[#527D8A]">
                                                Billing Address
                                            </label>

                                            <textarea
                                                rows={5}
                                                value={
                                                    data.billing_address
                                                }
                                                onChange={(event) =>
                                                    setData(
                                                        'billing_address',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Enter billing address"
                                                className="
                                                    w-full
                                                    resize-none
                                                    rounded-lg
                                                    border
                                                    border-[#E2E8F0]
                                                    bg-white
                                                    px-3
                                                    py-3
                                                    text-sm
                                                    text-[#334155]
                                                    outline-none
                                                    placeholder:text-[#94A3B8]
                                                    focus:border-[#527D8A]
                                                    focus:ring-2
                                                    focus:ring-[#527D8A]/10
                                                "
                                            />

                                            {errors.billing_address && (
                                                <FieldError>
                                                    {
                                                        errors.billing_address
                                                    }
                                                </FieldError>
                                            )}

                                        </div>

                                        {/* Shipping */}

                                        <div>

                                            <div className="mb-2 flex items-center justify-between">

                                                <label className="block text-sm font-medium text-[#527D8A]">
                                                    Shipping Address
                                                </label>

                                                <label className="flex cursor-pointer items-center gap-2 text-sm text-[#64748B]">

                                                    <input
                                                        type="checkbox"
                                                        checked={
                                                            sameAsBilling
                                                        }
                                                        onChange={(event) =>
                                                            setSameAsBilling(
                                                                event.target
                                                                    .checked
                                                            )
                                                        }
                                                        className="
                                                            h-4
                                                            w-4
                                                            rounded
                                                            border-[#CBD5E1]
                                                            text-[#527D8A]
                                                            focus:ring-[#527D8A]
                                                        "
                                                    />

                                                    Same as Billing address

                                                </label>

                                            </div>

                                            <textarea
                                                rows={5}
                                                disabled={sameAsBilling}
                                                value={
                                                    data.shipping_address
                                                }
                                                onChange={(event) =>
                                                    setData(
                                                        'shipping_address',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Enter shipping address"
                                                className={`
                                                    w-full
                                                    resize-none
                                                    rounded-lg
                                                    border
                                                    border-[#E2E8F0]
                                                    px-3
                                                    py-3
                                                    text-sm
                                                    outline-none
                                                    transition
                                                    ${
                                                        sameAsBilling
                                                            ? 'cursor-not-allowed bg-[#F1F5F9] text-[#94A3B8]'
                                                            : 'bg-white text-[#334155] placeholder:text-[#94A3B8] focus:border-[#527D8A] focus:ring-2 focus:ring-[#527D8A]/10'
                                                    }
                                                `}
                                            />

                                            {errors.shipping_address && (
                                                <FieldError>
                                                    {
                                                        errors.shipping_address
                                                    }
                                                </FieldError>
                                            )}

                                        </div>

                                    </div>

                                </div>

                            </section>

                            {/* =================================================
                                CREDIT DETAILS
                            ================================================== */}

                            <section className="mt-5 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                                <SectionTitle title="Credit Details" />

                                <div className="p-6">

                                    <div className="grid gap-5 md:grid-cols-2 lg:w-[55%]">

                                        {/* Credit Period */}

                                        <div>

                                            <label className="mb-2 block text-sm font-medium text-[#527D8A]">
                                                Credit Period
                                            </label>

                                            <div className="flex">

                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={
                                                        data.credit_period
                                                    }
                                                    onChange={(event) =>
                                                        setData(
                                                            'credit_period',
                                                            event.target.value
                                                        )
                                                    }
                                                    className="
                                                        h-11
                                                        flex-1
                                                        rounded-l-lg
                                                        border
                                                        border-[#E2E8F0]
                                                        bg-white
                                                        px-3
                                                        text-sm
                                                        text-[#334155]
                                                        outline-none
                                                        focus:border-[#527D8A]
                                                        focus:ring-2
                                                        focus:ring-[#527D8A]/10
                                                    "
                                                />

                                                <span className="flex h-11 items-center rounded-r-lg border border-l-0 border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm text-[#64748B]">
                                                    Days
                                                </span>

                                            </div>

                                            {errors.credit_period && (
                                                <FieldError>
                                                    {
                                                        errors.credit_period
                                                    }
                                                </FieldError>
                                            )}

                                        </div>

                                        {/* Credit Limit */}

                                        <div>

                                            <label className="mb-2 block text-sm font-medium text-[#527D8A]">
                                                Credit Limit
                                            </label>

                                            <div className="flex">

                                                <span className="flex h-11 items-center rounded-l-lg border border-r-0 border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#64748B]">
                                                    ₹
                                                </span>

                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={
                                                        data.credit_limit
                                                    }
                                                    onChange={(event) =>
                                                        setData(
                                                            'credit_limit',
                                                            event.target.value
                                                        )
                                                    }
                                                    className="
                                                        h-11
                                                        w-full
                                                        rounded-r-lg
                                                        border
                                                        border-[#E2E8F0]
                                                        bg-white
                                                        px-3
                                                        text-sm
                                                        text-[#334155]
                                                        outline-none
                                                        focus:border-[#527D8A]
                                                        focus:ring-2
                                                        focus:ring-[#527D8A]/10
                                                    "
                                                />

                                            </div>

                                            {errors.credit_limit && (
                                                <FieldError>
                                                    {
                                                        errors.credit_limit
                                                    }
                                                </FieldError>
                                            )}

                                        </div>

                                    </div>

                                </div>

                            </section>

                            {/* Bottom Actions */}

                            <div className="mt-6 flex justify-end gap-3">

                                <Link
                                    href="/parties"
                                    className="
                                        rounded-lg
                                        border border-[#CBD5E1]
                                        bg-white
                                        px-6 py-2.5
                                        text-sm font-semibold
                                        text-[#64748B]
                                        transition
                                        hover:bg-[#F8FAFC]
                                    "
                                >
                                    Cancel
                                </Link>

                                <button
                                    type="button"
                                    onClick={saveAndNew}
                                    disabled={processing}
                                    className="
                                        rounded-lg
                                        border border-[#527D8A]
                                        bg-white
                                        px-6 py-2.5
                                        text-sm font-semibold
                                        text-[#527D8A]
                                        transition
                                        hover:bg-[#F1F6F8]
                                        disabled:opacity-60
                                    "
                                >
                                    Save & New
                                </button>

                                <button
                                    type="submit"
                                    form="party-form"
                                    disabled={processing}
                                    className="
                                        rounded-lg
                                        bg-[#527D8A]
                                        px-8 py-2.5
                                        text-sm font-semibold
                                        text-white
                                        shadow-sm
                                        transition
                                        hover:bg-[#456B77]
                                        disabled:cursor-not-allowed
                                        disabled:opacity-60
                                    "
                                >
                                    {processing
                                        ? 'Saving...'
                                        : 'Save'}
                                </button>

                            </div>

                        </form>

                    </main>

                </div>

            </div>
        </>
    );
}

/* =============================================================
   SIDEBAR
============================================================= */

function Sidebar() {
    return (
        <aside className="hidden w-[270px] shrink-0 flex-col bg-[#243447] text-white lg:flex">

            <div className="p-3">

                <div className="flex items-center justify-between rounded-xl bg-[#2D4054] px-3 py-3">

                    <div className="flex items-center gap-3">

                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D6A84F] text-sm font-semibold">
                            R
                        </div>

                        <div>
                            <p className="text-sm font-semibold">
                                R N DISTRIBUTOR
                            </p>

                            <p className="mt-1 text-xs text-slate-300">
                                9819518189
                            </p>
                        </div>

                    </div>

                    <button
                        type="button"
                        className="rounded-lg p-2 text-slate-300 hover:bg-white/10"
                    >
                        <SettingsIcon />
                    </button>

                </div>

            </div>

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

            <nav className="flex-1 overflow-y-auto px-3">

                <SidebarSection title="GENERAL">

                    <SidebarItem
                        label="Dashboard"
                        icon={<DashboardIcon />}
                        href="/dashboard"
                    />

                    <SidebarItem
                        label="Parties"
                        icon={<PartiesIcon />}
                        active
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

                </SidebarSection>

            </nav>

            <div className="border-t border-white/10 p-4">

                <SidebarItem
                    label="Settings"
                    icon={<SettingsIcon />}
                    href="/settings"
                />

            </div>

        </aside>
    );
}

function SidebarSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="mb-6">

            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {title}
            </p>

            <div className="space-y-1">
                {children}
            </div>

        </div>
    );
}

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
                text-sm transition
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
                            : 'text-slate-400'
                    }
                >
                    {icon}
                </span>

                {label}

            </span>

            {hasArrow && <ChevronRightIcon />}

        </Link>
    );
}

/* =============================================================
   FORM COMPONENTS
============================================================= */

function SectionTitle({
    title,
}: {
    title: string;
}) {
    return (
        <div className="border-b border-[#E2E8F0] bg-[#FBFCFD] px-5 py-4">

            <h2 className="text-base font-medium text-[#334155]">
                {title}
            </h2>

        </div>
    );
}

function InputField({
    label,
    value,
    onChange,
    placeholder,
    error,
    required = false,
    type = 'text',
    maxLength,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    error?: string;
    required?: boolean;
    type?: string;
    maxLength?: number;
}) {
    return (
        <div>

            <label className="mb-2 block text-sm font-medium text-[#527D8A]">

                {label}

                {required && (
                    <span className="ml-1 text-[#B86B6B]">
                        *
                    </span>
                )}

            </label>

            <input
                type={type}
                value={value}
                maxLength={maxLength}
                onChange={(event) =>
                    onChange(event.target.value)
                }
                placeholder={placeholder}
                className="
                    h-11
                    w-full
                    rounded-lg
                    border
                    border-[#E2E8F0]
                    bg-white
                    px-3
                    text-sm
                    text-[#334155]
                    outline-none
                    placeholder:text-[#94A3B8]
                    transition
                    focus:border-[#527D8A]
                    focus:ring-2
                    focus:ring-[#527D8A]/10
                "
            />

            {error && (
                <FieldError>
                    {error}
                </FieldError>
            )}

        </div>
    );
}

function SelectField({
    label,
    value,
    onChange,
    children,
    required = false,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    children: ReactNode;
    required?: boolean;
}) {
    return (
        <div>

            <label className="mb-2 block text-sm font-medium text-[#527D8A]">

                {label}

                {required && (
                    <span className="ml-1 text-[#B86B6B]">
                        *
                    </span>
                )}

            </label>

            <select
                value={value}
                onChange={(event) =>
                    onChange(event.target.value)
                }
                className="
                    h-11
                    w-full
                    rounded-lg
                    border
                    border-[#E2E8F0]
                    bg-white
                    px-3
                    text-sm
                    text-[#475569]
                    outline-none
                    focus:border-[#527D8A]
                    focus:ring-2
                    focus:ring-[#527D8A]/10
                "
            >
                {children}
            </select>

        </div>
    );
}

function FieldError({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <p className="mt-1.5 text-xs font-medium text-[#B86B6B]">
            {children}
        </p>
    );
}

/* =============================================================
   ICONS
============================================================= */

function DashboardIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
    );
}

function PartiesIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="9" cy="8" r="3" />
            <path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6" />
            <path d="M16 5a3 3 0 0 1 0 6" />
        </svg>
    );
}

function ItemsIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
            <path d="m4 7.5 8 4.5 8-4.5" />
            <path d="M12 12v9" />
        </svg>
    );
}

function SalesIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M4 19V5" />
            <path d="M4 19h17" />
            <path d="m7 15 3-4 3 2 5-6" />
        </svg>
    );
}

function PurchaseIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M3 6h18" />
            <path d="M5 6v13h14V6" />
            <path d="m8 10 4 4 4-4" />
        </svg>
    );
}

function ReportsIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M3 10h18" />
            <path d="m5 10 7-6 7 6" />
            <path d="M5 10v8M9 10v8M15 10v8M19 10v8" />
            <path d="M3 18h18v2H3z" />
        </svg>
    );
}

function InvoiceIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M6 2h9l4 4v16H6z" />
            <path d="M14 2v5h5" />
            <path d="M9 13h6M9 17h6M9 9h2" />
        </svg>
    );
}

function AutomatedBillsIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
        </svg>
    );
}

function ExpenseIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h5" />
        </svg>
    );
}

function SettingsIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-2.5v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6v-2.5h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1L9 5.7l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V4h2.5v.6a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1L19 7.5l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0-1.5 1h.1v2.5h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
    );
}

function PlusIcon() {
    return (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}

function ChevronDownIcon() {
    return (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="m6 9 6 6 6-6" />
        </svg>
    );
}

function ChevronRightIcon() {
    return (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="m9 6 6 6-6 6" />
        </svg>
    );
}

function ArrowDownIcon() {
    return (
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
    );
}

function MenuIcon() {
    return (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
    );
}