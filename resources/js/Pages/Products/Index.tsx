import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { PlusIcon, UploadIcon } from '../../Components/Icons';
import { useCan } from '../../Components/can';
import {
    ButtonLink,
    Card,
    EmptyRow,
    PageHeader,
    Paginated,
    Pagination,
    SearchBox,
    StatCard,
    Th,
    filterClass,
    formatCurrency,
} from '../../Components/ui';

interface ProductRow {
    id: number;
    company: string | null;
    company_code: string | null;
    name: string;
    code: string;
    hsn_code: string | null;
    unit: string;
    price: number;
    purchase_price: number | null;
    tax_percent: number;
    stock: number;
    stock_status: 'ok' | 'low' | 'out';
    stock_value: number;
    is_active: boolean;
}

interface Props {
    products: Paginated<ProductRow>;
    filters: { search: string; company: number | null; stock: string | null; status: string | null };
    companies: { id: number; name: string; code: string; is_active: boolean }[];
    summary: { products: number; companies: number; out_of_stock: number; low_stock: number; stock_value: number };
}

const STOCK_BADGE: Record<ProductRow['stock_status'], string> = {
    ok: 'text-ink',
    low: 'text-warn',
    out: 'text-danger',
};

export const formatQty = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 3 });

export default function ProductsIndex({ products, filters, companies, summary }: Props) {
    const can = useCan();
    const canEdit = can('products.edit');

    const filter = (key: string, value: string) =>
        router.get('/products', { ...filters, [key]: value || undefined }, { preserveState: true, replace: true });

    const toggle = (p: ProductRow) => {
        if (confirm(`${p.is_active ? 'Deactivate' : 'Activate'} ${p.name}?`)) {
            router.patch(`/products/${p.id}/toggle`, {}, { preserveScroll: true });
        }
    };

    const cols = canEdit ? 9 : 8;

    return (
        <AppLayout title="Products" breadcrumb="Products">
            <PageHeader
                title="Products"
                subtitle="Company-wise product master with codes, HSN, prices and stock"
                actions={
                    can('products.create') && (
                        <>
                            <ButtonLink href="/products/import" variant="secondary">
                                <UploadIcon />
                                Bulk Upload
                            </ButtonLink>
                            <ButtonLink href="/products/create">
                                <PlusIcon />
                                Add Product
                            </ButtonLink>
                        </>
                    )
                }
            />

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatCard label="Active products" value={String(summary.products)} />
                <StatCard label="Companies" value={String(summary.companies)} />
                <StatCard label="Low stock" value={String(summary.low_stock)} tone="amber" />
                <StatCard label="Out of stock" value={String(summary.out_of_stock)} tone="amber" />
                <StatCard label="Stock value" value={formatCurrency(summary.stock_value)} tone="green" />
            </div>

            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
                    <SearchBox url="/products" initial={filters.search ?? ''} params={{ ...filters, search: undefined }} placeholder="Search name, code or HSN" />

                    <select value={filters.company ?? ''} onChange={(e) => filter('company', e.target.value)} className={filterClass} aria-label="Filter by company">
                        <option value="">All companies</option>
                        {companies.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select value={filters.stock ?? ''} onChange={(e) => filter('stock', e.target.value)} className={filterClass} aria-label="Filter by stock">
                        <option value="">Any stock</option>
                        <option value="low">Low stock</option>
                        <option value="out">Out of stock</option>
                    </select>

                    <select value={filters.status ?? ''} onChange={(e) => filter('status', e.target.value)} className={filterClass} aria-label="Filter by status">
                        <option value="">Any status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[960px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Code</Th>
                                <Th>Product</Th>
                                <Th>Company</Th>
                                <Th>HSN</Th>
                                <Th right>Price / unit</Th>
                                <Th right>GST</Th>
                                <Th right>Stock</Th>
                                <Th right>Stock value</Th>
                                {canEdit && <Th right>Actions</Th>}
                            </tr>
                        </thead>
                        <tbody>
                            {products.data.length === 0 && (
                                <EmptyRow colSpan={cols}>
                                    No products found.
                                    {can('products.create') && (
                                        <>
                                            {' '}
                                            <Link href="/products/create" className="font-medium text-gold-700">
                                                Add your first product
                                            </Link>{' '}
                                            or{' '}
                                            <Link href="/products/import" className="font-medium text-gold-700">
                                                upload a CSV
                                            </Link>
                                            .
                                        </>
                                    )}
                                </EmptyRow>
                            )}

                            {products.data.map((p) => (
                                <tr key={p.id} className={`border-b border-line-soft last:border-0 hover:bg-cream-50 ${p.is_active ? '' : 'opacity-60'}`}>
                                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-ink">{p.code}</td>
                                    <td className="px-3 py-2.5">
                                        <p className="text-[13px] font-medium text-ink">{p.name}</p>
                                        {!p.is_active && <p className="text-[11px] font-semibold uppercase text-faint">Inactive</p>}
                                    </td>
                                    <td className="px-3 py-2.5 text-[13px] text-ink-soft">
                                        {p.company ?? '—'}
                                        {p.company_code && <span className="ml-1.5 font-mono text-[11px] text-faint">{p.company_code}</span>}
                                    </td>
                                    <td className="px-3 py-2.5 text-[13px] text-muted">{p.hsn_code ?? '—'}</td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">
                                        <span className="font-semibold text-ink">{formatCurrency(p.price)}</span>
                                        <span className="text-faint"> / {p.unit}</span>
                                        {p.purchase_price !== null && <p className="text-[11px] text-faint">Buy {formatCurrency(p.purchase_price)}</p>}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[13px] text-muted">{p.tax_percent}%</td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">
                                        <span className={`font-semibold ${STOCK_BADGE[p.stock_status]}`}>
                                            {formatQty(p.stock)} {p.unit}
                                        </span>
                                        {p.stock_status !== 'ok' && (
                                            <p className={`text-[11px] font-medium ${STOCK_BADGE[p.stock_status]}`}>
                                                {p.stock_status === 'out' ? 'Out of stock' : 'Low stock'}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[13px] text-ink-soft">{formatCurrency(p.stock_value)}</td>
                                    {canEdit && (
                                        <td className="px-3 py-2.5 text-right text-[13px]">
                                            <div className="flex justify-end gap-3">
                                                <Link href={`/products/${p.id}/edit`} className="font-semibold text-gold-700 hover:text-gold-800">
                                                    Edit
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => toggle(p)}
                                                    className={`font-semibold ${p.is_active ? 'text-danger' : 'text-success'}`}
                                                >
                                                    {p.is_active ? 'Deactivate' : 'Activate'}
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Pagination page={products} />
            </Card>
        </AppLayout>
    );
}
