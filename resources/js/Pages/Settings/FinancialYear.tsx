import { useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Card, Field, inputClass } from '../../Components/ui';
import SettingsLayout, { SaveBar } from './SettingsLayout';

interface Props {
    settings: { fy_start_month: number; books_start_date: string | null; lock_date: string | null };
    current: { label: string; start: string; end: string };
    hasInvoices: boolean;
    canEdit: boolean;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function SettingsFinancialYear({ settings, current, hasInvoices, canEdit }: Props) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        fy_start_month: String(settings.fy_start_month),
        books_start_date: settings.books_start_date ?? '',
        lock_date: settings.lock_date ?? '',
    });

    const ro = !canEdit;
    const monthChanged = data.fy_start_month !== String(settings.fy_start_month);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        put('/settings/financial-year', { preserveScroll: true });
    };

    return (
        <SettingsLayout title="Financial Year Settings" subtitle="Your accounting year, books start and lock dates" canEdit={canEdit}>
            <form onSubmit={submit} className="max-w-4xl space-y-4">
                <div className="rounded-lg border border-line bg-navy-900 p-4 text-white">
                    <p className="text-xs uppercase tracking-widest text-gold-300">Current financial year</p>
                    <p className="mt-1 font-serif text-2xl">FY {current.label}</p>
                    <p className="mt-1 text-[13px] text-white/70">
                        {current.start} – {current.end}
                    </p>
                </div>

                <Card title="Financial year">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Year starts in" required error={errors.fy_start_month}>
                            <select
                                value={data.fy_start_month}
                                onChange={(e) => setData('fy_start_month', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            >
                                {MONTHS.map((m, i) => (
                                    <option key={m} value={i + 1}>
                                        {m}
                                        {i === 3 ? ' (Indian financial year)' : ''}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1.5 text-xs text-muted">
                                Invoice numbers that include the year restart when a new year begins.
                            </p>
                            {monthChanged && hasInvoices && (
                                <p className="mt-1.5 text-xs font-medium text-warn">
                                    You already have invoices. Changing the year start changes the year shown in new invoice numbers.
                                </p>
                            )}
                        </Field>
                    </div>
                </Card>

                <Card title="Books">
                    <div className="grid gap-4 p-4 md:grid-cols-2">
                        <Field label="Books start date" error={errors.books_start_date}>
                            <input
                                type="date"
                                value={data.books_start_date}
                                onChange={(e) => setData('books_start_date', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            />
                            <p className="mt-1.5 text-xs text-muted">No invoices or payments can be dated before this.</p>
                        </Field>
                        <Field label="Lock books up to" error={errors.lock_date}>
                            <input
                                type="date"
                                value={data.lock_date}
                                onChange={(e) => setData('lock_date', e.target.value)}
                                disabled={ro}
                                className={inputClass}
                            />
                            <p className="mt-1.5 text-xs text-muted">
                                Protects filed periods: nothing can be entered on or before this date. Leave empty to keep all periods open.
                            </p>
                        </Field>
                    </div>
                </Card>

                <SaveBar processing={processing} isDirty={isDirty} canEdit={canEdit} />
            </form>
        </SettingsLayout>
    );
}
