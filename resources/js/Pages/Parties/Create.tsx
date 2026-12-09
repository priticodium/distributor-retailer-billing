import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { UploadIcon } from '../../Components/Icons';
import { ButtonLink, PageHeader } from '../../Components/ui';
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

interface GstinResult {
    ok: boolean;
    message?: string;
    details?: {
        gstin: string;
        pan: string;
        state_code: string;
        state: string | null;
        legal_name: string | null;
        trade_name: string | null;
        address: string | null;
        pincode: string | null;
        status: string | null;
        source: 'gst' | 'gstin';
        sample?: boolean;
    };
}

type LookupTone = 'loading' | 'success' | 'info' | 'error';

const LOOKUP_TONES: Record<LookupTone, string> = {
    loading: 'text-muted',
    success: 'font-medium text-success',
    info: 'text-gold-800',
    error: 'font-medium text-danger',
};

export default function CreateParty() {
    const [sameAsBilling, setSameAsBilling] = useState(true);
    const [lookup, setLookup] = useState<{ tone: LookupTone; message: string } | null>(null);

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

        post('/parties?and_new=1', {
            onSuccess: () => {
                reset();

                setSameAsBilling(true);
            },
        });
    };

    const getGstinDetails = async () => {
        const gstin = data.gstin.trim().toUpperCase();
        setData('gstin', gstin);

        if (gstin.length !== 15) {
            setLookup({ tone: 'error', message: 'Enter the full 15-character GSTIN first.' });
            return;
        }

        setLookup({ tone: 'loading', message: 'Fetching details…' });

        try {
            const response = await fetch(`/parties/gstin/${encodeURIComponent(gstin)}`, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            const result: GstinResult = await response.json().catch(() => ({ ok: false }));

            if (!result.ok || !result.details) {
                setLookup({ tone: 'error', message: result.message ?? 'Could not fetch details for this GSTIN.' });
                return;
            }

            const d = result.details;
            const name = d.trade_name || d.legal_name;
            const address = [d.address, d.state, d.pincode].filter(Boolean).join(', ');

            // Never overwrite what the user already typed. PAN is part of the
            // GSTIN itself, so it is always taken from the lookup.
            const fillName = !!name && data.party_name.trim() === '';
            const fillAddress = !!d.address && data.billing_address.trim() === '';
            const kept = [name && !fillName && 'name', d.address && !fillAddress && 'address'].filter(Boolean);

            setData((prev) => ({
                ...prev,
                gstin,
                party_name: fillName ? (name as string) : prev.party_name,
                pan_number: d.pan || prev.pan_number,
                billing_address: fillAddress ? address : prev.billing_address,
            }));

            const found = [fillName && 'name', fillAddress && 'address', 'PAN', d.state && 'state'].filter(Boolean).join(', ');
            const keptNote = kept.length ? ` Kept the ${kept.join(' and ')} you entered.` : '';
            setLookup({
                tone: d.source === 'gst' && !d.sample ? 'success' : 'info',
                message:
                    (result.message ??
                        `Filled ${found}.${d.status ? ` GST status: ${d.status}.` : ''}${d.state && !d.address ? ` State: ${d.state}.` : ''}`) +
                    keptNote,
            });
        } catch {
            setLookup({ tone: 'error', message: 'Could not reach the server. Please try again.' });
        }
    };

    return (
        <AppLayout title="Create Party" breadcrumb="Create Party">

            <PageHeader
                title="Create Party"
                subtitle="Add a customer or supplier"
                actions={
                    <>
                        <ButtonLink href="/parties/import" variant="secondary">
                            <UploadIcon />
                            Bulk Upload
                        </ButtonLink>
                        <ButtonLink href="/parties" variant="secondary">
                            Cancel
                        </ButtonLink>
                        <button
                            form="party-form"
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {processing ? 'Saving...' : 'Save'}
                        </button>
                    </>
                }
            />

        <form
            id="party-form"
            onSubmit={submit}
            className=""
        >

            {/* =================================================
                GENERAL DETAILS
            ================================================== */}

            <section className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">

                <SectionTitle title="General Details" />

                <div className="p-6">

                    {/* First Row */}

                    <div className="grid gap-4 lg:grid-cols-4">

                        <InputField
                            label="Party Name"
                            required
                            size="sm"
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

                            <label className="mb-1 block text-xs font-medium text-gold-700">
                                Opening Balance
                            </label>

                            <div className="flex">

                                <div className="flex h-8 items-center rounded-l-lg border border-r-0 border-line bg-cream-50 px-3 text-xs text-muted">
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
                                        h-8
                                        min-w-0
                                        flex-1
                                        border
                                        border-line
                                        bg-white
                                        px-2.5
                                        text-xs
                                        text-ink
                                        outline-none
                                        focus:border-gold-500
                                        focus:ring-2
                                        focus:ring-gold-500/10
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
                                        h-8
                                        w-[130px]
                                        rounded-r-lg
                                        border
                                        border-l-0
                                        border-line
                                        bg-white
                                        px-2.5
                                        text-xs
                                        text-ink-soft
                                        outline-none
                                        focus:border-gold-500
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

                    <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_.55fr_1fr]">

                        <div>

                            <label className="mb-1 block text-xs font-medium text-gold-700">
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
                                        h-8
                                        flex-1
                                        rounded-lg
                                        border
                                        border-line
                                        bg-white
                                        px-2.5
                                        text-xs
                                        uppercase
                                        text-ink
                                        outline-none
                                        focus:border-gold-500
                                        focus:ring-2
                                        focus:ring-gold-500/10
                                    "
                                />

                                <button
                                    type="button"
                                    onClick={getGstinDetails}
                                    disabled={lookup?.tone === 'loading'}
                                    className="
                                        h-8
                                        min-w-[110px]
                                        rounded-md
                                        bg-cream-200
                                        px-3
                                        text-xs
                                        font-semibold
                                        text-navy-900
                                        transition
                                        hover:bg-gold-300
                                        disabled:cursor-wait
                                        disabled:opacity-60
                                    "
                                >
                                    {lookup?.tone === 'loading' ? 'Fetching…' : 'Get Details'}
                                </button>

                            </div>

                            {errors.gstin && (
                                <FieldError>
                                    {errors.gstin}
                                </FieldError>
                            )}

                            {lookup ? (
                                <p className={`mt-2 text-xs ${LOOKUP_TONES[lookup.tone]}`}>{lookup.message}</p>
                            ) : (
                                <p className="mt-2 text-xs text-faint">
                                    Note: You can auto populate
                                    party details from GSTIN.
                                </p>
                            )}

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

                    <div className="my-7 border-t border-line" />

                    {/* Party Type */}

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">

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

            <section className="mt-5 overflow-hidden rounded-lg border border-line bg-white shadow-sm">

                <SectionTitle title="Address" />

                <div className="p-6">

                    <div className="grid gap-4 lg:grid-cols-2">

                        {/* Billing */}

                        <div>

                            <label className="mb-1 block text-xs font-medium text-gold-700">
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
                                    border-line
                                    bg-white
                                    px-2.5
                                    py-3
                                    text-xs
                                    text-ink
                                    outline-none
                                    placeholder:text-faint
                                    focus:border-gold-500
                                    focus:ring-2
                                    focus:ring-gold-500/10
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

                                <label className="block text-xs font-medium text-gold-700">
                                    Shipping Address
                                </label>

                                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted">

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
                                            border-line-strong
                                            text-gold-700
                                            focus:ring-gold-500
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
                                    border-line
                                    px-2.5
                                    py-3
                                    text-xs
                                    outline-none
                                    transition
                                    ${
                                        sameAsBilling
                                            ? 'cursor-not-allowed bg-cream-100 text-faint'
                                            : 'bg-white text-ink placeholder:text-faint focus:border-gold-500 focus:ring-2 focus:ring-gold-500/10'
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

            <section className="mt-5 overflow-hidden rounded-lg border border-line bg-white shadow-sm">

                <SectionTitle title="Credit Details" />

                <div className="p-6">

                    <div className="grid gap-4 md:grid-cols-2 lg:w-[55%]">

                        {/* Credit Period */}

                        <div>

                            <label className="mb-1 block text-xs font-medium text-gold-700">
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
                                        h-8
                                        flex-1
                                        rounded-l-lg
                                        border
                                        border-line
                                        bg-white
                                        px-2.5
                                        text-xs
                                        text-ink
                                        outline-none
                                        focus:border-gold-500
                                        focus:ring-2
                                        focus:ring-gold-500/10
                                    "
                                />

                                <span className="flex h-8 items-center rounded-r-lg border border-l-0 border-line bg-cream-50 px-4 text-xs text-muted">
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

                            <label className="mb-1 block text-xs font-medium text-gold-700">
                                Credit Limit
                            </label>

                            <div className="flex">

                                <span className="flex h-8 items-center rounded-l-lg border border-r-0 border-line bg-cream-50 px-3 text-xs text-muted">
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
                                        h-8
                                        w-full
                                        rounded-r-lg
                                        border
                                        border-line
                                        bg-white
                                        px-2.5
                                        text-xs
                                        text-ink
                                        outline-none
                                        focus:border-gold-500
                                        focus:ring-2
                                        focus:ring-gold-500/10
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
                        rounded-md
                        border border-line-strong
                        bg-white
                        px-3 py-1.5
                        text-xs font-semibold
                        text-muted
                        transition
                        hover:bg-cream-50
                    "
                >
                    Cancel
                </Link>

                <button
                    type="button"
                    onClick={saveAndNew}
                    disabled={processing}
                    className="
                        rounded-md
                        border border-gold-500
                        bg-white
                        px-3 py-1.5
                        text-xs font-semibold
                        text-gold-700
                        transition
                        hover:bg-cream-50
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
                        rounded-md
                        bg-navy-900
                        px-4 py-1.5
                        text-xs font-semibold
                        text-white
                        shadow-sm
                        transition
                        hover:bg-navy-800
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

        </AppLayout>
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
        <div className="border-b border-line bg-cream-50 px-4 py-3">

            <h2 className="text-[13px] font-medium text-ink">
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

            <label className="mb-1 block text-xs font-medium text-gold-700">

                {label}

                {required && (
                    <span className="ml-1 text-danger">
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
                    h-8
                    w-full
                    rounded-lg
                    border
                    border-line
                    bg-white
                    px-2.5
                    text-xs
                    text-ink
                    outline-none
                    placeholder:text-faint
                    transition
                    focus:border-gold-500
                    focus:ring-2
                    focus:ring-gold-500/10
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

            <label className="mb-1 block text-xs font-medium text-gold-700">

                {label}

                {required && (
                    <span className="ml-1 text-danger">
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
                    h-8
                    w-full
                    rounded-lg
                    border
                    border-line
                    bg-white
                    px-2.5
                    text-xs
                    text-ink-soft
                    outline-none
                    focus:border-gold-500
                    focus:ring-2
                    focus:ring-gold-500/10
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
        <p className="mt-1.5 text-xs font-medium text-danger">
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