<?php

namespace App\Support;

/**
 * Invoice line and total maths. Mirrors resources/js/Components/invoiceMath.ts,
 * but this is the copy that counts: totals are never taken from the browser.
 */
class InvoiceCalculator
{
    /**
     * Line discount (discount_percent) is a trade discount taken off before GST.
     * The bill discount comes off the final total: a rupee amount, or a percent
     * of the total when $discountType is "percent".
     *
     * @param  array<int, array{quantity: numeric, rate: numeric, tax_percent: numeric, discount_percent?: numeric}>  $items
     * @param  string  $priceMode  "exclusive": rate is before tax; "inclusive": rate already contains GST
     * @param  bool  $interState  IGST when true, CGST + SGST otherwise
     * @return array{items: array, subtotal: float, tax: float, cgst: float, sgst: float, igst: float, item_discount: float, discount: float, total: float}
     */
    public static function calculate(array $items, string $priceMode, bool $interState, float $discount = 0, string $discountType = 'amount'): array
    {
        $lines = array_map(function (array $item) use ($priceMode) {
            $gross = round((float) $item['quantity'] * (float) $item['rate'], 2);
            $discPct = min(max((float) ($item['discount_percent'] ?? 0), 0), 100);
            $discAmount = round($gross * $discPct / 100, 2);
            $net = round($gross - $discAmount, 2);
            $pct = (float) $item['tax_percent'];

            if ($priceMode === 'inclusive') {
                $amount = round($net * 100 / (100 + $pct), 2);
                $tax = round($net - $amount, 2);
            } else {
                $amount = $net;
                $tax = round($amount * $pct / 100, 2);
            }

            return [...$item, 'discount_percent' => $discPct, 'discount_amount' => $discAmount, 'amount' => $amount, 'tax_amount' => $tax];
        }, $items);

        $subtotal = round(array_sum(array_column($lines, 'amount')), 2);
        $tax = round(array_sum(array_column($lines, 'tax_amount')), 2);
        $itemDiscount = round(array_sum(array_column($lines, 'discount_amount')), 2);

        $igst = $interState ? $tax : 0.0;
        $cgst = $interState ? 0.0 : round($tax / 2, 2);
        $sgst = $interState ? 0.0 : round($tax - $cgst, 2);

        if ($discountType === 'percent') {
            $discount = round(($subtotal + $tax) * min(max($discount, 0), 100) / 100, 2);
        }
        $discount = min(max($discount, 0), $subtotal + $tax);

        return [
            'items' => $lines,
            'item_discount' => $itemDiscount,
            'subtotal' => $subtotal,
            'tax' => $tax,
            'cgst' => $cgst,
            'sgst' => $sgst,
            'igst' => $igst,
            'discount' => $discount,
            'total' => round($subtotal + $tax - $discount, 2),
        ];
    }

    /**
     * Rupees in Indian words, e.g. 125050.5 → "One Lakh Twenty-Five Thousand Fifty Rupees and Fifty Paise Only".
     */
    public static function inWords(float $amount): string
    {
        $rupees = (int) floor($amount);
        $paise = (int) round(($amount - $rupees) * 100);

        $words = $rupees === 0 ? 'Zero' : self::words($rupees);
        $out = $words.' Rupee'.($rupees === 1 ? '' : 's');

        if ($paise > 0) {
            $out .= ' and '.self::words($paise).' Paise';
        }

        return $out.' Only';
    }

    private static function words(int $n): string
    {
        $units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
            'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        $two = function (int $n) use ($units, $tens): string {
            if ($n < 20) {
                return $units[$n];
            }

            return $tens[intdiv($n, 10)].($n % 10 ? '-'.$units[$n % 10] : '');
        };

        $parts = [];
        foreach ([[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as [$size, $name]) {
            if ($n >= $size) {
                $count = intdiv($n, $size);
                $parts[] = ($count >= 100 ? self::words($count) : $two($count)).' '.$name;
                $n %= $size;
            }
        }
        if ($n > 0) {
            $parts[] = $two($n);
        }

        return implode(' ', $parts);
    }
}
