import { Link, usePage } from '@inertiajs/react';
import { ReactNode } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { PageHeader } from '../../Components/ui';

const TABS = [
    { href: '/settings/business', label: 'Business Profile' },
    { href: '/settings/gst', label: 'GST' },
    { href: '/settings/financial-year', label: 'Financial Year' },
    { href: '/settings/invoice', label: 'Invoice' },
    { href: '/settings/payment', label: 'Payment' },
    { href: '/settings/branches', label: 'Branches' },
    { href: '/settings/warehouses', label: 'Warehouses' },
];

export default function SettingsLayout({
    title,
    subtitle,
    canEdit,
    actions,
    children,
}: {
    title: string;
    subtitle: string;
    canEdit: boolean;
    actions?: ReactNode;
    children: ReactNode;
}) {
    const path = usePage().url.split('?')[0];

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader title={title} subtitle={subtitle} actions={actions} />

            <nav className="-mt-2 mb-4 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]" aria-label="Settings sections">
                {TABS.map((tab) => {
                    const active = path === tab.href;
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-medium transition ${
                                active ? 'border-gold-600 text-ink' : 'border-transparent text-muted hover:text-ink'
                            }`}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>

            {!canEdit && (
                <div className="mb-4 rounded-lg border border-line bg-cream-50 px-4 py-3 text-[13px] text-ink-soft">
                    You can view these settings. Only users with the “Business Settings: Edit” permission can change them.
                </div>
            )}

            {children}
        </AppLayout>
    );
}

export function SaveBar({ processing, isDirty, canEdit, label = 'Save Changes' }: { processing: boolean; isDirty: boolean; canEdit: boolean; label?: string }) {
    if (!canEdit) return null;

    return (
        <div className="flex items-center justify-end gap-3">
            {isDirty && <span className="mr-auto text-[13px] text-warn">Unsaved changes</span>}
            <button
                type="submit"
                disabled={processing || !isDirty}
                className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-50"
            >
                {processing ? 'Saving…' : label}
            </button>
        </div>
    );
}

export function Toggle({
    checked,
    onChange,
    disabled,
    label,
    hint,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    disabled?: boolean;
    label: string;
    hint?: string;
}) {
    return (
        <label className={`flex items-start gap-3 ${disabled ? 'opacity-70' : 'cursor-pointer'}`}>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-navy-900' : 'bg-line-strong'}`}
            >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'left-[18px]' : 'left-0.5'}`} />
            </button>
            <span>
                <span className="block text-[13px] font-medium text-ink">{label}</span>
                {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
            </span>
        </label>
    );
}

export function StateSelect({
    value,
    onChange,
    states,
    disabled,
    className,
}: {
    value: string;
    onChange: (v: string) => void;
    states: { code: string; name: string }[];
    disabled?: boolean;
    className: string;
}) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={className}>
            <option value="">Select state</option>
            {states.map((s) => (
                <option key={s.code} value={s.code}>
                    {s.code} - {s.name}
                </option>
            ))}
        </select>
    );
}
