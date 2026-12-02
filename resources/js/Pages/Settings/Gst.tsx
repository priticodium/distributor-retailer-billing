import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Card, Field, inputClass } from '../../Components/ui';
import SettingsLayout, { SaveBar, Toggle } from './SettingsLayout';

interface Props {
    gst: {
        gst_registered: boolean;
        gst_scheme: string;
        default_tax_rate: number;
        price_mode: 'exclusive' | 'inclusive';
        gstin: string | null;
        state_code: string | null;
        state: string | null;
    };
    schemes: Record<string, string>;
    rates: number[];
    canEdit: boolean;
}

export default function SettingsGst({ gst, schemes, rates, canEdit }: Props) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        gst_registered: gst.gst_registered,
        gst_scheme: gst.gst_scheme,
        default_tax_rate: String(gst.default_tax_rate),
        price_mode: gst.price_mode,
    });

    const ro = !canEdit;
    const composition = data.gst_scheme === 'composition';

    const submit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/gst', { preserveScroll: true });
    };

    return (
        <SettingsLayout title="GST Configuration" subtitle="How GST is charged on your invoices" canEdit={canEdit}>
            <form onSubmit={submit} className="max-w-4xl space-y-4">
                <Card title="Registration">
                    <div className="space-y-4 p-4">
                        <Toggle
                            checked={data.gst_registered}
                            onChange={(v) => setData('gst_registered', v)}
                            disabled={ro}
                            label="Registered under GST"
                            hint="Turn off if your business has no GSTIN. Sales invoices will then carry no GST."
                        />
                        {errors.gst_registered && <p className="text-[13px] font-medium text-danger">{errors.gst_registered}</p>}

                        <dl className="grid gap-4 rounded-lg bg-cream-50 p-4 text-[13px] md:grid-cols-2">
                            <div>
                                <dt className="text-xs text-faint">GSTIN</dt>
                                <dd className="mt-0.5 font-semibold text-ink">{gst.gstin ?? 'Not set'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-faint">State</dt>
                                <dd className="mt-0.5 font-semibold text-ink">
                                    {gst.state ? `${gst.state_code} - ${gst.state}` : 'Not set'}
                                </dd>
                            </div>
                            <p className="text-xs text-muted md:col-span-2">
                                Edit these in{' '}
                                <Link href="/settings/business" className="font-semibold text-gold-700">
                                    Business Profile
                                </Link>
                                . Your state decides whether a sale gets CGST + SGST (same state) or IGST (another state).
                            </p>
                        </dl>

                        {data.gst_registered && (
                            <Field label="Scheme" error={errors.gst_scheme}>
                                <div className="grid gap-3 md:grid-cols-2">
                                    {Object.entries(schemes).map(([key, label]) => (
                                        <label
                                            key={key}
                                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${
                                                data.gst_scheme === key ? 'border-gold-500 bg-gold-200/30' : 'border-line'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="gst_scheme"
                                                checked={data.gst_scheme === key}
                                                onChange={() => setData('gst_scheme', key)}
                                                disabled={ro}
                                                className="mt-1 accent-navy-900"
                                            />
                                            <span>
                                                <span className="block text-[13px] font-semibold text-ink">{label}</span>
                                                <span className="block text-xs text-muted">
                                                    {key === 'regular'
                                                        ? 'Charge GST on sales and issue Tax Invoices.'
                                                        : 'Pay tax at a flat rate; issue Bills of Supply without GST.'}
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </Field>
                        )}
                    </div>
                </Card>

                <Card title="Defaults">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Default GST rate for new items" error={errors.default_tax_rate}>
                            <select
                                value={data.default_tax_rate}
                                onChange={(e) => setData('default_tax_rate', e.target.value)}
                                disabled={ro || !data.gst_registered || composition}
                                className={inputClass}
                            >
                                {rates.map((r) => (
                                    <option key={r} value={r}>
                                        {r}%
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Item rates are entered" error={errors.price_mode}>
                            <select
                                value={data.price_mode}
                                onChange={(e) => setData('price_mode', e.target.value as 'exclusive' | 'inclusive')}
                                disabled={ro}
                                className={inputClass}
                            >
                                <option value="exclusive">Exclusive of GST (GST added on top)</option>
                                <option value="inclusive">Inclusive of GST (GST included in rate)</option>
                            </select>
                            <p className="mt-1.5 text-xs text-muted">
                                {data.price_mode === 'inclusive'
                                    ? 'Example: rate ₹118 at 18% → taxable ₹100 + GST ₹18 = ₹118.'
                                    : 'Example: rate ₹100 at 18% → taxable ₹100 + GST ₹18 = ₹118.'}
                            </p>
                        </Field>
                    </div>
                </Card>

                <SaveBar processing={processing} isDirty={isDirty} canEdit={canEdit} />
            </form>
        </SettingsLayout>
    );
}
