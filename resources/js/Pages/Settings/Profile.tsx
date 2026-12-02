import { useForm } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';
import { Card, Field, inputClass } from '../../Components/ui';
import SettingsLayout, { SaveBar, StateSelect } from './SettingsLayout';

interface Props {
    profile: {
        name: string;
        legal_name: string | null;
        gstin: string | null;
        pan: string | null;
        address: string | null;
        city: string | null;
        state_code: string | null;
        pincode: string | null;
        email: string | null;
        mobile: string | null;
        website: string | null;
        logo_url: string | null;
    };
    states: { code: string; name: string }[];
    canEdit: boolean;
}

export default function SettingsProfile({ profile, states, canEdit }: Props) {
    const { data, setData, post, processing, errors, isDirty, reset } = useForm({
        name: profile.name ?? '',
        legal_name: profile.legal_name ?? '',
        gstin: profile.gstin ?? '',
        pan: profile.pan ?? '',
        address: profile.address ?? '',
        city: profile.city ?? '',
        state_code: profile.state_code ?? '',
        pincode: profile.pincode ?? '',
        email: profile.email ?? '',
        mobile: profile.mobile ?? '',
        website: profile.website ?? '',
        logo: null as File | null,
        remove_logo: false,
    });

    const [preview, setPreview] = useState<string | null>(profile.logo_url);
    useEffect(() => setPreview(profile.logo_url), [profile.logo_url]);

    const pickLogo = (file: File | null) => {
        setData((prev) => ({ ...prev, logo: file, remove_logo: false }));
        setPreview(file ? URL.createObjectURL(file) : profile.logo_url);
    };

    const removeLogo = () => {
        setData((prev) => ({ ...prev, logo: null, remove_logo: true }));
        setPreview(null);
    };

    // Fill the state from the GSTIN's first two digits.
    const setGstin = (value: string) => {
        const gstin = value.toUpperCase();
        setData((prev) => {
            const code = gstin.slice(0, 2);
            const pan = gstin.length >= 12 ? gstin.slice(2, 12) : prev.pan;
            return {
                ...prev,
                gstin,
                state_code: states.some((s) => s.code === code) ? code : prev.state_code,
                pan: prev.pan ? prev.pan : pan,
            };
        });
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/settings/business', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => reset('logo', 'remove_logo'),
        });
    };

    const ro = !canEdit;

    return (
        <SettingsLayout title="Business Profile" subtitle="Your business details, shown on every invoice" canEdit={canEdit}>
            <form onSubmit={submit} className="max-w-5xl space-y-4">
                <Card title="Identity">
                    <div className="grid gap-4 p-4 md:grid-cols-[160px_1fr]">
                        <div>
                            <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-lg border border-dashed border-line-strong bg-cream-50">
                                {preview ? (
                                    <img src={preview} alt="Business logo" className="h-full w-full object-contain" />
                                ) : (
                                    <span className="px-3 text-center text-xs text-faint">No logo</span>
                                )}
                            </div>
                            {canEdit && (
                                <div className="mt-2 flex flex-col gap-1 text-xs">
                                    <label className="cursor-pointer font-semibold text-gold-700 hover:text-gold-800">
                                        {preview ? 'Change logo' : 'Upload logo'}
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            className="sr-only"
                                            onChange={(e) => pickLogo(e.target.files?.[0] ?? null)}
                                        />
                                    </label>
                                    {preview && (
                                        <button type="button" onClick={removeLogo} className="text-left font-semibold text-danger">
                                            Remove
                                        </button>
                                    )}
                                    <span className="text-faint">PNG, JPG or WebP, up to 1 MB</span>
                                </div>
                            )}
                            {errors.logo && <p className="mt-1 text-xs font-medium text-danger">{errors.logo}</p>}
                        </div>

                        <div className="grid content-start gap-4 md:grid-cols-2">
                            <Field label="Business name" required error={errors.name}>
                                <input value={data.name} onChange={(e) => setData('name', e.target.value)} disabled={ro} className={inputClass} />
                            </Field>
                            <Field label="Legal name" error={errors.legal_name}>
                                <input
                                    value={data.legal_name}
                                    onChange={(e) => setData('legal_name', e.target.value)}
                                    placeholder="As registered for GST"
                                    disabled={ro}
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="GSTIN" error={errors.gstin}>
                                <input
                                    value={data.gstin}
                                    onChange={(e) => setGstin(e.target.value)}
                                    maxLength={15}
                                    placeholder="27ABCDE1234F1Z5"
                                    disabled={ro}
                                    className={`${inputClass} uppercase`}
                                />
                            </Field>
                            <Field label="PAN" error={errors.pan}>
                                <input
                                    value={data.pan}
                                    onChange={(e) => setData('pan', e.target.value.toUpperCase())}
                                    maxLength={10}
                                    placeholder="ABCDE1234F"
                                    disabled={ro}
                                    className={`${inputClass} uppercase`}
                                />
                            </Field>
                        </div>
                    </div>
                </Card>

                <Card title="Address">
                    <div className="grid gap-4 p-4 md:grid-cols-3">
                        <Field label="Address" error={errors.address} className="md:col-span-3">
                            <textarea rows={2} value={data.address} onChange={(e) => setData('address', e.target.value)} disabled={ro} className={inputClass} />
                        </Field>
                        <Field label="City" error={errors.city}>
                            <input value={data.city} onChange={(e) => setData('city', e.target.value)} disabled={ro} className={inputClass} />
                        </Field>
                        <Field label="State" error={errors.state_code}>
                            <StateSelect value={data.state_code} onChange={(v) => setData('state_code', v)} states={states} disabled={ro} className={inputClass} />
                        </Field>
                        <Field label="PIN code" error={errors.pincode}>
                            <input
                                value={data.pincode}
                                onChange={(e) => setData('pincode', e.target.value.replace(/\D/g, ''))}
                                maxLength={6}
                                inputMode="numeric"
                                disabled={ro}
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Card>

                <Card title="Contact">
                    <div className="grid gap-4 p-4 md:grid-cols-3">
                        <Field label="Email" error={errors.email}>
                            <input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} disabled={ro} className={inputClass} />
                        </Field>
                        <Field label="Mobile number" error={errors.mobile}>
                            <input type="tel" value={data.mobile} onChange={(e) => setData('mobile', e.target.value)} disabled={ro} className={inputClass} />
                        </Field>
                        <Field label="Website" error={errors.website}>
                            <input
                                value={data.website}
                                onChange={(e) => setData('website', e.target.value)}
                                placeholder="https://"
                                disabled={ro}
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Card>

                <SaveBar processing={processing} isDirty={isDirty} canEdit={canEdit} label="Save Profile" />
            </form>
        </SettingsLayout>
    );
}
