import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Card, Field, inputClass } from '../../Components/ui';
import { MODE_LABELS } from '../Payments/Index';
import SettingsLayout, { SaveBar } from './SettingsLayout';

interface Props {
    settings: {
        payment_modes: string[];
        default_payment_mode: string;
        default_bank_account_id: number | null;
        upi_id: string | null;
    };
    modes: string[];
    bankAccounts: { id: number; name: string; type: string }[];
    canEdit: boolean;
}

export default function SettingsPayment({ settings, modes, bankAccounts, canEdit }: Props) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        payment_modes: settings.payment_modes,
        default_payment_mode: settings.default_payment_mode,
        default_bank_account_id: settings.default_bank_account_id ? String(settings.default_bank_account_id) : '',
        upi_id: settings.upi_id ?? '',
    });

    const ro = !canEdit;
    const err = errors as Record<string, string | undefined>;

    const toggleMode = (mode: string) =>
        setData((prev) => {
            const enabled = prev.payment_modes.includes(mode)
                ? prev.payment_modes.filter((m) => m !== mode)
                : modes.filter((m) => m === mode || prev.payment_modes.includes(m));
            const fallback = enabled.includes(prev.default_payment_mode) ? prev.default_payment_mode : enabled[0] ?? '';
            return { ...prev, payment_modes: enabled, default_payment_mode: fallback };
        });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/payment', { preserveScroll: true });
    };

    return (
        <SettingsLayout title="Payment Settings" subtitle="Payment methods you accept and where money is recorded" canEdit={canEdit}>
            <form onSubmit={submit} className="max-w-4xl space-y-4">
                <Card title="Payment methods">
                    <div className="p-4">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {modes.map((mode) => {
                                const on = data.payment_modes.includes(mode);
                                return (
                                    <label
                                        key={mode}
                                        className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                                            on ? 'border-gold-500 bg-gold-200/30' : 'border-line'
                                        } ${ro ? '' : 'cursor-pointer'}`}
                                    >
                                        <span className="flex items-center gap-3">
                                            <input
                                                type="checkbox"
                                                checked={on}
                                                onChange={() => toggleMode(mode)}
                                                disabled={ro}
                                                className="h-4 w-4 accent-navy-900"
                                            />
                                            <span className="text-[13px] font-medium text-ink">{MODE_LABELS[mode] ?? mode}</span>
                                        </span>
                                        {data.default_payment_mode === mode && (
                                            <span className="rounded-full bg-navy-900 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                                                Default
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                        {err.payment_modes && <p className="mt-2 text-[13px] font-medium text-danger">{err.payment_modes}</p>}
                        <p className="mt-3 text-xs text-muted">Only enabled methods can be chosen when recording a payment.</p>
                    </div>
                </Card>

                <Card title="Defaults">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Default payment method" required error={err.default_payment_mode}>
                            <select
                                value={data.default_payment_mode}
                                onChange={(e) => setData('default_payment_mode', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            >
                                {data.payment_modes.map((m) => (
                                    <option key={m} value={m}>
                                        {MODE_LABELS[m] ?? m}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Default account for non-cash payments" error={err.default_bank_account_id}>
                            <select
                                value={data.default_bank_account_id}
                                onChange={(e) => setData('default_bank_account_id', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            >
                                <option value="">First bank account</option>
                                {bankAccounts
                                    .filter((a) => a.type === 'bank')
                                    .map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.name}
                                        </option>
                                    ))}
                            </select>
                            <p className="mt-1.5 text-xs text-muted">
                                Manage accounts in{' '}
                                <Link href="/cash-bank" className="font-semibold text-gold-700">
                                    Cash &amp; Bank
                                </Link>
                                .
                            </p>
                        </Field>
                        <Field label="UPI ID" error={err.upi_id}>
                            <input
                                value={data.upi_id}
                                onChange={(e) => setData('upi_id', e.target.value.trim())}
                                placeholder="business@okhdfcbank"
                                disabled={ro}
                                className={inputClass}
                            />
                            <p className="mt-1.5 text-xs text-muted">Printed on sales invoices so customers can pay you.</p>
                        </Field>
                    </div>
                </Card>

                <SaveBar processing={processing} isDirty={isDirty} canEdit={canEdit} />
            </form>
        </SettingsLayout>
    );
}
