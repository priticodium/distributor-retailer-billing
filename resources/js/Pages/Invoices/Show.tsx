import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { PageHeader, formatCurrency } from '../../Components/ui';

interface Seller {
    name: string;
    legal_name: string | null;
    logo_url: string | null;
    gstin: string | null;
    pan: string | null;
    address: string | null;
    city: string | null;
    state_code: string | null;
    state: string | null;
    pincode: string | null;
    email: string | null;
    mobile: string | null;
    branch: string | null;
    signatory_label: string | null;
    bank: { name: string; account_number: string | null; ifsc: string | null } | null;
    upi_id: string | null;
}

interface Props {
    invoice: {
        id: number;
        type: 'sales' | 'purchase';
        invoice_no: string;
        invoice_date: string;
        due_date: string | null;
        price_mode: string;
        place_of_supply: string | null;
        branch: string | null;
        warehouse: string | null;
        subtotal: number;
        tax_amount: number;
        cgst: number;
        sgst: number;
        igst: number;
        item_discount: number;
        discount_type: 'amount' | 'percent';
        discount_value: number;
        discount: number;
        total: number;
        total_words: string;
        notes: string | null;
        terms: string | null;
        footer: string | null;
        seller: Seller | null;
        party: { name: string; gstin: string | null; mobile: string | null; email: string | null; address: string | null };
        items: {
            id: number;
            item_name: string;
            hsn_code: string | null;
            quantity: number;
            unit: string | null;
            rate: number;
            discount_percent: number;
            discount_amount: number;
            tax_percent: number;
            amount: number;
            tax_amount: number;
        }[];
    };
    canPrint: boolean;
}

export default function InvoiceShow({ invoice, canPrint }: Props) {
    const hasItemDiscount = invoice.items.some((i) => i.discount_amount > 0);
    const isSales = invoice.type === 'sales';
    const seller = invoice.seller;
    const billOfSupply = isSales && invoice.tax_amount === 0 && !seller?.gstin;
    const docTitle = !isSales ? 'Purchase Invoice' : billOfSupply ? 'Bill of Supply' : 'Tax Invoice';

    return (
        <AppLayout title={`${docTitle} ${invoice.invoice_no}`} breadcrumb={invoice.invoice_no}>
            <div className="print:hidden">
                <PageHeader
                    title={invoice.invoice_no}
                    subtitle={`${docTitle} · ${invoice.party.name}`}
                    actions={
                        <>
                            <Link
                                href={isSales ? '/sales' : '/purchases'}
                                className="rounded-lg border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-cream-50"
                            >
                                Back
                            </Link>
                            {canPrint && (
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                                >
                                    Print
                                </button>
                            )}
                        </>
                    }
                />
            </div>

            <article className="mx-auto max-w-4xl rounded-xl border border-line bg-white p-8 text-sm text-ink shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
                <header className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
                    <div className="flex items-start gap-4">
                        {seller?.logo_url && <img src={seller.logo_url} alt="" className="h-16 w-16 rounded object-contain" />}
                        {seller ? (
                            <div>
                                <p className="font-serif text-2xl text-ink">{seller.name}</p>
                                {seller.legal_name && seller.legal_name !== seller.name && (
                                    <p className="text-xs text-muted">{seller.legal_name}</p>
                                )}
                                <p className="mt-1 whitespace-pre-line text-xs text-ink-soft">
                                    {[seller.address, [seller.city, seller.state, seller.pincode].filter(Boolean).join(', ')]
                                        .filter(Boolean)
                                        .join('\n')}
                                </p>
                                <p className="mt-1 text-xs text-ink-soft">
                                    {[seller.mobile, seller.email].filter(Boolean).join(' · ')}
                                </p>
                                {seller.gstin && <p className="mt-1 text-xs font-semibold">GSTIN: {seller.gstin}</p>}
                                {seller.pan && <p className="text-xs">PAN: {seller.pan}</p>}
                            </div>
                        ) : (
                            <div>
                                <p className="font-serif text-2xl">{invoice.party.name}</p>
                                <p className="text-xs text-muted">Supplier</p>
                            </div>
                        )}
                    </div>
                    <div className="text-right">
                        <p className="text-xs font-bold uppercase tracking-widest text-gold-700">{docTitle}</p>
                        <p className="mt-1 text-lg font-semibold">{invoice.invoice_no}</p>
                        <dl className="mt-2 space-y-0.5 text-xs text-ink-soft">
                            <div>Date: {invoice.invoice_date}</div>
                            {invoice.due_date && <div>Due: {invoice.due_date}</div>}
                            {invoice.place_of_supply && <div>Place of supply: {invoice.place_of_supply}</div>}
                            {invoice.branch && <div>Branch: {invoice.branch}</div>}
                            {invoice.warehouse && <div>Warehouse: {invoice.warehouse}</div>}
                        </dl>
                    </div>
                </header>

                {isSales && (
                    <section className="border-b border-line py-5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Bill to</p>
                        <p className="mt-1 font-semibold">{invoice.party.name}</p>
                        {invoice.party.address && <p className="whitespace-pre-line text-xs text-ink-soft">{invoice.party.address}</p>}
                        <p className="text-xs text-ink-soft">{[invoice.party.mobile, invoice.party.email].filter(Boolean).join(' · ')}</p>
                        {invoice.party.gstin && <p className="text-xs font-semibold">GSTIN: {invoice.party.gstin}</p>}
                    </section>
                )}

                <table className="mt-5 w-full">
                    <thead>
                        <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-muted">
                            <th className="py-2 pr-2">#</th>
                            <th className="py-2 pr-2">Item</th>
                            <th className="py-2 pr-2">HSN</th>
                            <th className="py-2 pr-2 text-right">Qty</th>
                            <th className="py-2 pr-2 text-right">Rate</th>
                            {hasItemDiscount && <th className="py-2 pr-2 text-right">Disc</th>}
                            <th className="py-2 pr-2 text-right">Taxable</th>
                            <th className="py-2 pr-2 text-right">GST</th>
                            <th className="py-2 text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {invoice.items.map((item, i) => (
                            <tr key={item.id} className="border-b border-line-soft">
                                <td className="py-2 pr-2 text-faint">{i + 1}</td>
                                <td className="py-2 pr-2 font-medium">{item.item_name}</td>
                                <td className="py-2 pr-2 text-ink-soft">{item.hsn_code || '—'}</td>
                                <td className="py-2 pr-2 text-right">
                                    {item.quantity} {item.unit}
                                </td>
                                <td className="py-2 pr-2 text-right">{formatCurrency(item.rate)}</td>
                                {hasItemDiscount && (
                                    <td className="py-2 pr-2 text-right text-ink-soft">
                                        {item.discount_amount > 0 ? (
                                            <>
                                                {formatCurrency(item.discount_amount)}
                                                <span className="block text-[10px] text-faint">{item.discount_percent}%</span>
                                            </>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                )}
                                <td className="py-2 pr-2 text-right">{formatCurrency(item.amount)}</td>
                                <td className="py-2 pr-2 text-right text-ink-soft">
                                    {item.tax_percent}%<span className="block text-[11px]">{formatCurrency(item.tax_amount)}</span>
                                </td>
                                <td className="py-2 text-right font-semibold">{formatCurrency(item.amount + item.tax_amount)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="mt-5 grid gap-6 md:grid-cols-[1fr_280px]">
                    <div className="space-y-4 text-xs text-ink-soft">
                        <p>
                            <span className="font-semibold text-ink">Amount in words: </span>
                            {invoice.total_words}
                        </p>
                        {invoice.price_mode === 'inclusive' && <p>Rates are inclusive of GST.</p>}
                        {invoice.notes && <p className="whitespace-pre-line">{invoice.notes}</p>}
                        {seller?.bank && (
                            <div>
                                <p className="font-semibold text-ink">Bank details</p>
                                <p>{seller.bank.name}</p>
                                {seller.bank.account_number && <p>A/c: {seller.bank.account_number}</p>}
                                {seller.bank.ifsc && <p>IFSC: {seller.bank.ifsc}</p>}
                            </div>
                        )}
                        {seller?.upi_id && <p>UPI: {seller.upi_id}</p>}
                        {invoice.terms && (
                            <div>
                                <p className="font-semibold text-ink">Terms &amp; conditions</p>
                                <p className="whitespace-pre-line">{invoice.terms}</p>
                            </div>
                        )}
                    </div>

                    <dl className="space-y-1.5">
                        {invoice.item_discount > 0 && <Line label="Item discount" value={-invoice.item_discount} />}
                        <Line label="Taxable value" value={invoice.subtotal} />
                        {invoice.igst > 0 && <Line label="IGST" value={invoice.igst} />}
                        {invoice.cgst > 0 && <Line label="CGST" value={invoice.cgst} />}
                        {invoice.sgst > 0 && <Line label="SGST" value={invoice.sgst} />}
                        {invoice.tax_amount > 0 && invoice.igst + invoice.cgst + invoice.sgst === 0 && (
                            <Line label="GST" value={invoice.tax_amount} />
                        )}
                        {invoice.discount > 0 && (
                            <Line
                                label={invoice.discount_type === 'percent' ? `Discount (${invoice.discount_value}%)` : 'Discount'}
                                value={-invoice.discount}
                            />
                        )}
                        <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                            <dt>Total</dt>
                            <dd>{formatCurrency(invoice.total)}</dd>
                        </div>
                    </dl>
                </div>

                {seller && (
                    <div className="mt-10 text-right text-xs">
                        <p className="font-semibold">For {seller.name}</p>
                        <p className="mt-10 text-ink-soft">{seller.signatory_label || 'Authorised Signatory'}</p>
                    </div>
                )}

                {invoice.footer && <p className="mt-8 border-t border-line pt-4 text-center text-xs text-muted">{invoice.footer}</p>}
            </article>
        </AppLayout>
    );
}

function Line({ label, value }: { label: string; value: number }) {
    return (
        <div className="flex justify-between text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium">{formatCurrency(value)}</dd>
        </div>
    );
}
