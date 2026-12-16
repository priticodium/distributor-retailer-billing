import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { Card, Field, PageHeader, formatCurrency, inputClass } from '../../Components/ui';

interface CompanyOption {
    id: number;
    name: string;
    code: string;
    is_active: boolean;
}

interface ProductData {
    id: number;
    company_id: number | null;
    name: string;
    code: string;
    hsn_code: string | null;
    unit: string;
    price: number;
    purchase_price: number | null;
    tax_percent: number;
    stock: number;
    low_stock_level: number | null;
    is_active: boolean;
}

interface Props {
    product: ProductData | null;
    companies: CompanyOption[];
    taxRates: number[];
    defaultTaxRate: number;
    suggestedCode: string | null;
}

const UNITS = ['PCS', 'BOX', 'CTN', 'PKT', 'DOZ', 'KG', 'GM', 'LTR', 'ML', 'MTR', 'SET', 'BAG', 'BTL', 'NOS'];

export default function ProductForm({ product, companies, taxRates, defaultTaxRate, suggestedCode }: Props) {
    const editing = product !== null;

    const { data, setData, post, put, processing, errors, transform } = useForm({
        company_id: product?.company_id ? String(product.company_id) : companies.length === 1 ? String(companies[0].id) : '',
        name: product?.name ?? '',
        code: product?.code ?? suggestedCode ?? '',
        hsn_code: product?.hsn_code ?? '',
        unit: product?.unit ?? 'PCS',
        price: product ? String(product.price) : '',
        purchase_price: product?.purchase_price != null ? String(product.purchase_price) : '',
        tax_percent: String(product?.tax_percent ?? defaultTaxRate),
        stock: product ? String(product.stock) : '0',
        // The stock this form opened with: the server applies only the
        // user's change, so sales saved meanwhile aren't undone.
        stock_loaded: product ? String(product.stock) : '',
        low_stock_level: product?.low_stock_level != null ? String(product.low_stock_level) : '',
        add_another: false,
    });

    const submit = (addAnother: boolean) => (e?: FormEvent) => {
        e?.preventDefault();
        transform((d) => ({ ...d, add_another: addAnother }));
        if (editing) put(`/products/${product.id}`, { preserveScroll: true });
        else post('/products', { preserveScroll: true });
    };

    const price = parseFloat(data.price) || 0;
    const buy = parseFloat(data.purchase_price) || 0;
    const margin = price > 0 && buy > 0 ? ((price - buy) / buy) * 100 : null;

    return (
        <AppLayout title={editing ? 'Edit Product' : 'Add Product'} breadcrumb={editing ? 'Edit Product' : 'Add Product'}>
            <PageHeader
                title={editing ? `Edit ${product.name}` : 'Add Product'}
                subtitle={editing ? `Code ${product.code}` : 'Add a product to your company-wise product master'}
            />

            <form onSubmit={submit(false)} className="max-w-4xl space-y-4">
                <Card title="Product details">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Company" required error={errors.company_id}>
                            <select value={data.company_id} onChange={(e) => setData('company_id', e.target.value)} className={inputClass}>
                                <option value="">Select company</option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code} - {c.name}
                                        {c.is_active ? '' : ' (inactive)'}
                                    </option>
                                ))}
                            </select>
                            {companies.length === 0 ? (
                                <p className="mt-1 text-xs text-danger">
                                    No companies yet.{' '}
                                    <Link href="/companies" className="font-semibold text-gold-700">
                                        Add one in Companies
                                    </Link>
                                    .
                                </p>
                            ) : (
                                <p className="mt-1 text-xs text-muted">
                                    Missing one?{' '}
                                    <Link href="/companies" className="font-semibold text-gold-700">
                                        Manage companies
                                    </Link>
                                </p>
                            )}
                        </Field>
                        <Field label="Product name" required error={errors.name}>
                            <input value={data.name} onChange={(e) => setData('name', e.target.value)} autoFocus={!editing} className={inputClass} />
                        </Field>
                        <Field label="Product code" required error={errors.code}>
                            <input
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                maxLength={40}
                                className={`${inputClass} font-mono uppercase`}
                            />
                            <p className="mt-1 text-xs text-muted">Unique within your business. Used to pick the product on invoices.</p>
                        </Field>
                        <Field label="HSN code" error={errors.hsn_code}>
                            <input
                                value={data.hsn_code}
                                onChange={(e) => setData('hsn_code', e.target.value.replace(/\D/g, ''))}
                                maxLength={8}
                                inputMode="numeric"
                                placeholder="4 to 8 digits"
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Card>

                <Card title="Price & tax">
                    <div className="grid gap-4 p-4 md:grid-cols-4">
                        <Field label="Selling price / unit (₹)" required error={errors.price}>
                            <input type="number" min="0" step="0.01" value={data.price} onChange={(e) => setData('price', e.target.value)} placeholder="0.00" className={inputClass} />
                        </Field>
                        <Field label="Purchase price / unit (₹)" error={errors.purchase_price}>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={data.purchase_price}
                                onChange={(e) => setData('purchase_price', e.target.value)}
                                placeholder="Optional"
                                className={inputClass}
                            />
                            {margin !== null && (
                                <p className={`mt-1 text-xs ${margin >= 0 ? 'text-success' : 'text-danger'}`}>Margin {margin.toFixed(1)}%</p>
                            )}
                        </Field>
                        <Field label="Unit" required error={errors.unit}>
                            <input
                                value={data.unit}
                                onChange={(e) => setData('unit', e.target.value.toUpperCase())}
                                list="product-units"
                                maxLength={20}
                                className={`${inputClass} uppercase`}
                            />
                            <datalist id="product-units">
                                {UNITS.map((u) => (
                                    <option key={u} value={u} />
                                ))}
                            </datalist>
                        </Field>
                        <Field label="GST rate" required error={errors.tax_percent}>
                            <select value={data.tax_percent} onChange={(e) => setData('tax_percent', e.target.value)} className={inputClass}>
                                {taxRates.map((r) => (
                                    <option key={r} value={r}>
                                        {r}%
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </div>
                </Card>

                <Card title="Stock">
                    <div className="grid gap-4 p-4 md:grid-cols-3">
                        <Field label={editing ? 'Stock in hand' : 'Opening stock'} required error={errors.stock}>
                            <input type="number" min="0" step="any" value={data.stock} onChange={(e) => setData('stock', e.target.value)} className={inputClass} />
                            <p className="mt-1 text-xs text-muted">
                                {editing ? 'Sales reduce it and purchases add to it automatically.' : `In ${data.unit || 'units'}.`}
                            </p>
                        </Field>
                        <Field label="Low stock alert at" error={errors.low_stock_level}>
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value={data.low_stock_level}
                                onChange={(e) => setData('low_stock_level', e.target.value)}
                                placeholder="Optional"
                                className={inputClass}
                            />
                        </Field>
                        <div className="self-end rounded-lg bg-cream-50 px-3 py-2 text-xs text-muted">
                            Stock value{' '}
                            <span className="block text-sm font-semibold text-ink">
                                {formatCurrency((parseFloat(data.stock) || 0) * (buy || price))}
                            </span>
                        </div>
                    </div>
                </Card>

                <div className="flex justify-end gap-2">
                    <Link
                        href="/products"
                        className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                    >
                        Cancel
                    </Link>
                    {!editing && (
                        <button
                            type="button"
                            onClick={() => submit(true)()}
                            disabled={processing}
                            className="rounded-md border border-gold-500 bg-white px-3 py-1.5 text-xs font-semibold text-gold-700 transition hover:bg-cream-50 disabled:opacity-60"
                        >
                            Save & Add Another
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : editing ? 'Save Product' : 'Add Product'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
