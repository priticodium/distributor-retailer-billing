import { Link, useForm } from '@inertiajs/react';
import { FormEvent, useMemo } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { CloseIcon, PlusIcon } from '../../Components/Icons';
import { DiscountType, calculateInvoice } from '../../Components/invoiceMath';
import { Card, Field, PageHeader, formatCurrency, inputClass } from '../../Components/ui';

interface PartyOption {
    id: number;
    party_name: string;
    mobile: string | null;
    gstin: string | null;
    credit_period: number;
}

interface Item {
    product_id: string;
    item_name: string;
    hsn_code: string;
    quantity: string;
    unit: string;
    rate: string;
    discount_percent: string;
    tax_percent: string;
}

interface ProductOption {
    id: number;
    code: string;
    name: string;
    company: string | null;
    hsn_code: string | null;
    unit: string;
    price: number;
    purchase_price: number | null;
    tax_percent: number;
    stock: number;
}

interface Props {
    type: 'sales' | 'purchase';
    products: ProductOption[];
    parties: PartyOption[];
    nextNumber: string;
    today: string;
    taxRates: number[];
    branches: { id: number; name: string; state_code: string | null; is_default: boolean }[];
    warehouses: { id: number; name: string; branch_id: number | null; is_default: boolean }[];
    states: { code: string; name: string }[];
    settings: {
        business_state: string | null;
        price_mode: 'exclusive' | 'inclusive';
        charges_gst: boolean;
        gst_note: string | null;
        default_tax_rate: number;
        default_due_days: number;
        terms: string | null;
        footer: string | null;
        books_start_date: string | null;
        lock_date: string | null;
    };
}

const addDays = (date: string, days: number) => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
};

export default function InvoiceCreate({ type, products, parties, nextNumber, today, taxRates, branches, warehouses, states, settings }: Props) {
    const isSales = type === 'sales';
    const title = isSales ? 'Create Sales Invoice' : 'Create Purchase Invoice';

    const blankItem = (): Item => ({
        product_id: '',
        item_name: '',
        hsn_code: '',
        quantity: '1',
        unit: 'PCS',
        rate: '',
        discount_percent: '',
        tax_percent: settings.charges_gst ? String(settings.default_tax_rate) : '0',
    });

    const defaultBranch = branches.find((b) => b.is_default) ?? branches[0];
    const warehouseFor = (branchId: string) =>
        warehouses.find((w) => String(w.branch_id) === branchId && w.is_default) ??
        warehouses.find((w) => String(w.branch_id) === branchId) ??
        warehouses.find((w) => w.is_default);

    const { data, setData, post, processing, errors } = useForm({
        type,
        party_id: '',
        invoice_no: '',
        invoice_date: today,
        due_date: settings.default_due_days > 0 ? addDays(today, settings.default_due_days) : '',
        branch_id: defaultBranch ? String(defaultBranch.id) : '',
        warehouse_id: defaultBranch ? String(warehouseFor(String(defaultBranch.id))?.id ?? '') : '',
        place_of_supply: '',
        discount: '',
        discount_type: 'amount' as DiscountType,
        notes: '',
        items: [blankItem()],
    });

    const err = errors as Record<string, string | undefined>;

    const branch = branches.find((b) => String(b.id) === data.branch_id);
    const ourState = branch?.state_code || settings.business_state;
    const supplyState = data.place_of_supply || ourState;
    const interState = !!(ourState && supplyState && supplyState !== ourState);
    const inclusive = settings.price_mode === 'inclusive';

    const totals = useMemo(
        () => calculateInvoice(data.items, settings.price_mode, interState, data.discount, data.discount_type),
        [data.items, data.discount, data.discount_type, settings.price_mode, interState]
    );

    const productLabel = (p: ProductOption) => `${p.code} - ${p.name}`;
    const productById = (id: string) => products.find((p) => String(p.id) === id);

    // Typing in the item box: picking a product fills its details; free text unlinks it.
    const setItemName = (index: number, value: string) => {
        const typed = value.trim().toUpperCase();
        const product = products.find((p) => productLabel(p).toUpperCase() === typed || p.code.toUpperCase() === typed);

        setData(
            'items',
            data.items.map((item, i) => {
                if (i !== index) return item;
                if (!product) return { ...item, item_name: value, product_id: '' };
                const rate = isSales ? product.price : product.purchase_price ?? product.price;
                return {
                    ...item,
                    product_id: String(product.id),
                    item_name: product.name,
                    hsn_code: product.hsn_code ?? '',
                    unit: product.unit,
                    rate: String(rate),
                    tax_percent: settings.charges_gst ? String(product.tax_percent) : item.tax_percent,
                };
            })
        );
    };

    // Quantity of each product already on this invoice, for the stock check.
    const qtyByProduct = data.items.reduce<Record<string, number>>((acc, item) => {
        if (item.product_id) acc[item.product_id] = (acc[item.product_id] ?? 0) + (parseFloat(item.quantity) || 0);
        return acc;
    }, {});

    const setItem = (index: number, field: keyof Item, value: string) =>
        setData(
            'items',
            data.items.map((item, i) => (i === index ? { ...item, [field]: value } : item))
        );

    const selectParty = (id: string) => {
        setData((prev) => {
            const party = parties.find((p) => String(p.id) === id);
            const due =
                party && party.credit_period > 0 ? addDays(prev.invoice_date, party.credit_period) : prev.due_date;
            // A GSTIN starts with the party's state code.
            const gstState = party?.gstin?.slice(0, 2);
            const place = gstState && states.some((s) => s.code === gstState) ? gstState : '';
            return { ...prev, party_id: id, due_date: due, place_of_supply: place };
        });
    };

    const selectBranch = (id: string) =>
        setData((prev) => ({ ...prev, branch_id: id, warehouse_id: String(warehouseFor(id)?.id ?? '') }));

    const minDate = (() => {
        const dates = [settings.books_start_date, settings.lock_date ? addDays(settings.lock_date, 1) : null].filter(Boolean) as string[];
        return dates.sort().pop();
    })();

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/invoices', { preserveScroll: true });
    };

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={isSales ? 'Bill a customer for goods or services' : 'Record a bill received from a supplier'}
            />

            <form onSubmit={submit} className="space-y-4">
                {settings.gst_note && (
                    <div className="rounded-lg border border-gold-400/40 bg-gold-200/40 px-4 py-3 text-[13px] text-gold-800">
                        {settings.gst_note}
                    </div>
                )}

                <Card title="Invoice Details">
                    <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
                        <Field label={isSales ? 'Customer' : 'Supplier'} required error={err.party_id} className="md:col-span-2">
                            <select value={data.party_id} onChange={(e) => selectParty(e.target.value)} className={inputClass}>
                                <option value="">Select party</option>
                                {parties.map((party) => (
                                    <option key={party.id} value={party.id}>
                                        {party.party_name}
                                        {party.mobile ? ` · ${party.mobile}` : ''}
                                    </option>
                                ))}
                            </select>
                            {parties.length === 0 && (
                                <p className="mt-1.5 text-xs text-faint">
                                    No {isSales ? 'customers' : 'suppliers'} yet.{' '}
                                    <Link href="/parties/create" className="font-medium text-gold-700">
                                        Create a party
                                    </Link>
                                </p>
                            )}
                        </Field>

                        {isSales ? (
                            <Field label="Invoice No">
                                <input value={nextNumber} readOnly disabled className={inputClass} />
                                <p className="mt-1 text-xs text-faint">Assigned when saved.</p>
                            </Field>
                        ) : (
                            <Field label="Supplier Bill No" required error={err.invoice_no}>
                                <input
                                    value={data.invoice_no}
                                    onChange={(e) => setData('invoice_no', e.target.value)}
                                    placeholder={nextNumber}
                                    className={inputClass}
                                />
                            </Field>
                        )}

                        <Field label="Invoice Date" required error={err.invoice_date}>
                            <input
                                type="date"
                                value={data.invoice_date}
                                min={minDate}
                                onChange={(e) => setData('invoice_date', e.target.value)}
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Branch" required error={err.branch_id}>
                            <select value={data.branch_id} onChange={(e) => selectBranch(e.target.value)} className={inputClass}>
                                {branches.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Warehouse" error={err.warehouse_id}>
                            <select value={data.warehouse_id} onChange={(e) => setData('warehouse_id', e.target.value)} className={inputClass}>
                                <option value="">None</option>
                                {warehouses.map((w) => (
                                    <option key={w.id} value={w.id}>
                                        {w.name}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label={isSales ? 'Place of Supply' : 'Supplier State'} error={err.place_of_supply}>
                            <select value={data.place_of_supply} onChange={(e) => setData('place_of_supply', e.target.value)} className={inputClass}>
                                <option value="">
                                    {ourState ? `Same state (${states.find((s) => s.code === ourState)?.name ?? ourState})` : 'Same state'}
                                </option>
                                {states.map((s) => (
                                    <option key={s.code} value={s.code}>
                                        {s.code} - {s.name}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1 text-xs text-faint">{interState ? 'Inter-state: IGST applies' : 'Intra-state: CGST + SGST'}</p>
                        </Field>

                        <Field label="Due Date" error={err.due_date}>
                            <input
                                type="date"
                                value={data.due_date}
                                min={data.invoice_date}
                                onChange={(e) => setData('due_date', e.target.value)}
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Card>

                <Card
                    title="Items"
                    actions={
                        <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-medium text-ink-soft">
                            Rates are {inclusive ? 'inclusive of' : 'exclusive of'} GST
                        </span>
                    }
                >
                    {err.items && <p className="px-4 pt-4 text-[13px] font-medium text-danger">{err.items}</p>}

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[960px]">
                            <thead>
                                <tr className="border-b border-line bg-cream-50 text-left text-[11px] font-semibold uppercase tracking-wide text-muted">
                                    <th className="w-10 px-3 py-3">#</th>
                                    <th className="px-3 py-3">Item</th>
                                    <th className="w-24 px-3 py-3">HSN</th>
                                    <th className="w-24 px-3 py-3">Qty</th>
                                    <th className="w-20 px-3 py-3">Unit</th>
                                    <th className="w-32 px-3 py-3">Rate (₹)</th>
                                    <th className="w-24 px-3 py-3">Disc %</th>
                                    <th className="w-24 px-3 py-3">GST</th>
                                    <th className="sticky right-10 z-10 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] w-32 bg-cream-50 px-3 py-3 text-right">Amount</th>
                                    <th className="sticky right-0 z-10 w-10 bg-cream-50 px-3 py-3" />
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map((item, i) => (
                                    <tr key={i} className="border-b border-line-soft align-top">
                                        <td className="px-3 py-3 pt-4 text-[13px] text-faint">{i + 1}</td>
                                        <td className="px-3 py-3">
                                            <input
                                                value={item.item_name}
                                                onChange={(e) => setItemName(i, e.target.value)}
                                                placeholder={products.length ? 'Type product code or name' : 'Item name'}
                                                list="invoice-products"
                                                className={inputClass}
                                            />
                                            <ProductHint
                                                product={productById(item.product_id)}
                                                needed={item.product_id ? qtyByProduct[item.product_id] : 0}
                                                isSales={isSales}
                                            />
                                            <RowError message={err[`items.${i}.item_name`]} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <input value={item.hsn_code} onChange={(e) => setItem(i, 'hsn_code', e.target.value)} className={inputClass} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.001"
                                                value={item.quantity}
                                                onChange={(e) => setItem(i, 'quantity', e.target.value)}
                                                className={inputClass}
                                            />
                                            <RowError message={err[`items.${i}.quantity`]} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <input value={item.unit} onChange={(e) => setItem(i, 'unit', e.target.value)} className={inputClass} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={item.rate}
                                                onChange={(e) => setItem(i, 'rate', e.target.value)}
                                                placeholder="0.00"
                                                className={inputClass}
                                            />
                                            <RowError message={err[`items.${i}.rate`]} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="0.01"
                                                value={item.discount_percent}
                                                onChange={(e) => setItem(i, 'discount_percent', e.target.value)}
                                                placeholder="0"
                                                className={inputClass}
                                                aria-label={`Item ${i + 1} discount percent`}
                                            />
                                            <RowError message={err[`items.${i}.discount_percent`]} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <select
                                                value={item.tax_percent}
                                                onChange={(e) => setItem(i, 'tax_percent', e.target.value)}
                                                disabled={!settings.charges_gst}
                                                className={inputClass}
                                            >
                                                {taxRates.map((rate) => (
                                                    <option key={rate} value={rate}>
                                                        {rate}%
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="sticky right-10 z-10 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] bg-white px-3 py-3 pt-4 text-right text-[13px] font-semibold text-ink">
                                            {formatCurrency(totals.lines[i].amount + totals.lines[i].tax)}
                                            {totals.lines[i].discount > 0 && (
                                                <span className="block text-[11px] font-normal text-success">
                                                    − {formatCurrency(totals.lines[i].discount)} off
                                                </span>
                                            )}
                                        </td>
                                        <td className="sticky right-0 z-10 bg-white px-3 py-3 pt-4">
                                            {data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setData('items', data.items.filter((_, j) => j !== i))}
                                                    className="rounded-lg p-1 text-faint transition hover:bg-danger-50 hover:text-danger"
                                                    aria-label="Remove item"
                                                >
                                                    <CloseIcon />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <datalist id="invoice-products">
                            {products.map((p) => (
                                <option key={p.id} value={productLabel(p)}>
                                    {[p.company, `Stock ${p.stock} ${p.unit}`].filter(Boolean).join(' · ')}
                                </option>
                            ))}
                        </datalist>
                    </div>

                    <div className="px-4 py-2.5">
                        <button
                            type="button"
                            onClick={() => setData('items', [...data.items, blankItem()])}
                            className="inline-flex items-center gap-2 rounded-lg border border-dashed border-faint px-4 py-2 text-[13px] font-medium text-gold-700 transition hover:bg-cream-100"
                        >
                            <PlusIcon />
                            Add Item
                        </button>
                    </div>
                </Card>

                <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
                    <div className="space-y-4">
                        <Card title="Notes">
                            <div className="p-4">
                                <textarea
                                    rows={3}
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                    placeholder="Delivery details, reference, etc."
                                    className={inputClass}
                                />
                            </div>
                        </Card>

                        {isSales && (settings.terms || settings.footer) && (
                            <Card title="Printed on the invoice">
                                <div className="space-y-3 p-4 text-[13px] text-ink-soft">
                                    {settings.terms && <p className="whitespace-pre-line">{settings.terms}</p>}
                                    {settings.footer && <p className="text-xs text-muted">{settings.footer}</p>}
                                    <Link href="/settings/invoice" className="inline-block text-xs font-semibold text-gold-700">
                                        Change in Invoice Settings
                                    </Link>
                                </div>
                            </Card>
                        )}
                    </div>

                    <Card title="Summary">
                        <div className="space-y-3 p-4 text-[13px]">
                            {totals.itemDiscount > 0 && (
                                <Row label="Item discount" value={`− ${formatCurrency(totals.itemDiscount)}`} />
                            )}
                            <Row label="Taxable value" value={formatCurrency(totals.subtotal)} />
                            {interState ? (
                                <Row label="IGST" value={formatCurrency(totals.igst)} />
                            ) : (
                                <>
                                    <Row label="CGST" value={formatCurrency(totals.cgst)} />
                                    <Row label="SGST" value={formatCurrency(totals.sgst)} />
                                </>
                            )}
                            <div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-muted">Discount</span>
                                    <div className="flex items-center gap-1.5">
                                        <div className="inline-flex overflow-hidden rounded-md border border-line text-xs font-semibold">
                                            {(['amount', 'percent'] as DiscountType[]).map((t) => (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() => setData('discount_type', t)}
                                                    className={`px-2 py-1 transition ${
                                                        data.discount_type === t ? 'bg-navy-900 text-white' : 'bg-white text-muted hover:bg-cream-50'
                                                    }`}
                                                    aria-pressed={data.discount_type === t}
                                                >
                                                    {t === 'amount' ? '₹' : '%'}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            max={data.discount_type === 'percent' ? 100 : undefined}
                                            step="0.01"
                                            value={data.discount}
                                            onChange={(e) => setData('discount', e.target.value)}
                                            placeholder={data.discount_type === 'percent' ? '0' : '0.00'}
                                            className={`${inputClass} max-w-[110px] text-right`}
                                            aria-label="Bill discount"
                                        />
                                    </div>
                                </div>
                                {data.discount_type === 'percent' && totals.discount > 0 && (
                                    <p className="mt-1 text-right text-xs text-muted">− {formatCurrency(totals.discount)}</p>
                                )}
                                <RowError message={err.discount} />
                            </div>
                            <div className="border-t border-line pt-3">
                                <Row label="Total" value={formatCurrency(totals.total)} strong />
                            </div>
                        </div>
                    </Card>
                </div>

                <div className="flex justify-end gap-3">
                    <Link
                        href={isSales ? '/sales' : '/purchases'}
                        className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                    >
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : 'Save Invoice'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
    return (
        <div className="flex items-center justify-between">
            <span className={strong ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
            <span className={strong ? 'text-lg font-semibold text-ink' : 'font-medium text-ink'}>{value}</span>
        </div>
    );
}

function RowError({ message }: { message?: string }) {
    return message ? <p className="mt-1 text-xs font-medium text-danger">{message}</p> : null;
}

function ProductHint({ product, needed, isSales }: { product?: ProductOption; needed: number; isSales: boolean }) {
    if (!product) return null;

    const short = isSales && needed > product.stock;

    return (
        <p className={`mt-1 text-[11px] ${short ? 'font-medium text-danger' : 'text-faint'}`}>
            <span className="font-mono">{product.code}</span>
            {product.company && ` · ${product.company}`} · Stock {product.stock} {product.unit}
            {short && ' — not enough stock'}
        </p>
    );
}
