// Preview of app/Support/InvoiceCalculator.php. The server recalculates on save.

export interface LineInput {
    quantity: string | number;
    rate: string | number;
    tax_percent: string | number;
    discount_percent?: string | number;
}

export type DiscountType = 'amount' | 'percent';

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: string | number | undefined) => (typeof v === 'number' ? v : parseFloat(v ?? '') || 0);
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

// Line discount is a trade discount taken off before GST.
export function calculateLine(item: LineInput, priceMode: string) {
    const gross = round2(num(item.quantity) * num(item.rate));
    const discount = round2((gross * clamp(num(item.discount_percent), 0, 100)) / 100);
    const net = round2(gross - discount);
    const pct = num(item.tax_percent);

    if (priceMode === 'inclusive') {
        const amount = round2((net * 100) / (100 + pct));
        return { amount, tax: round2(net - amount), discount, gross: net };
    }

    const tax = round2((net * pct) / 100);
    return { amount: net, tax, discount, gross: round2(net + tax) };
}

// The bill discount comes off the final total, as rupees or a percent of it.
export function calculateInvoice(
    items: LineInput[],
    priceMode: string,
    interState: boolean,
    discountInput: string | number,
    discountType: DiscountType = 'amount'
) {
    const lines = items.map((i) => calculateLine(i, priceMode));
    const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
    const tax = round2(lines.reduce((s, l) => s + l.tax, 0));
    const itemDiscount = round2(lines.reduce((s, l) => s + l.discount, 0));
    const cgst = interState ? 0 : round2(tax / 2);
    const sgst = interState ? 0 : round2(tax - cgst);
    const igst = interState ? tax : 0;

    let discount = num(discountInput);
    if (discountType === 'percent') discount = round2(((subtotal + tax) * clamp(discount, 0, 100)) / 100);
    discount = clamp(discount, 0, subtotal + tax);

    return { lines, subtotal, tax, cgst, sgst, igst, itemDiscount, discount, total: round2(subtotal + tax - discount) };
}
