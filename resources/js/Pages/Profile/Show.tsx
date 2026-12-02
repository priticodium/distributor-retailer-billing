import { useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { Card, EmptyRow, Field, PageHeader, Th, inputClass } from '../../Components/ui';

interface Props {
    profile: {
        name: string;
        email: string;
        mobile: string | null;
        role: string | null;
        business: string | null;
        last_login_at: string | null;
        last_login_ip: string | null;
        password_changed_at: string | null;
        member_since: string | null;
    };
    logins: { id: number; event: string; ok: boolean; at: string; ip: string | null; device: string }[];
}

const saveButton =
    'rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60';

export default function ProfileShow({ profile, logins }: Props) {
    const details = useForm({ name: profile.name, email: profile.email, mobile: profile.mobile ?? '' });
    const password = useForm({ current_password: '', password: '', password_confirmation: '' });

    const saveDetails = (e: FormEvent) => {
        e.preventDefault();
        details.put('/profile', { preserveScroll: true });
    };

    const savePassword = (e: FormEvent) => {
        e.preventDefault();
        password.put('/profile/password', { preserveScroll: true, onSuccess: () => password.reset() });
    };

    const initials = profile.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

    return (
        <AppLayout title="My Profile" breadcrumb="My Profile">
            <PageHeader title="My Profile" subtitle="Your details, password and sign-in history" />

            <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
                <div className="space-y-4">
                    <Card title="Details">
                        <form onSubmit={saveDetails} className="grid gap-4 p-4 md:grid-cols-2">
                            <Field label="Full name" required error={details.errors.name} className="md:col-span-2">
                                <input value={details.data.name} onChange={(e) => details.setData('name', e.target.value)} className={inputClass} />
                            </Field>
                            <Field label="Email" required error={details.errors.email}>
                                <input
                                    type="email"
                                    value={details.data.email}
                                    onChange={(e) => details.setData('email', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Mobile number" error={details.errors.mobile}>
                                <input
                                    type="tel"
                                    value={details.data.mobile}
                                    onChange={(e) => details.setData('mobile', e.target.value)}
                                    className={inputClass}
                                />
                            </Field>
                            <div className="flex justify-end md:col-span-2">
                                <button type="submit" disabled={details.processing || !details.isDirty} className={saveButton}>
                                    {details.processing ? 'Saving…' : 'Save Details'}
                                </button>
                            </div>
                        </form>
                    </Card>

                    <Card title="Change password">
                        <form onSubmit={savePassword} className="grid gap-4 p-4 md:grid-cols-2">
                            <Field label="Current password" required error={password.errors.current_password} className="md:col-span-2">
                                <input
                                    type="password"
                                    value={password.data.current_password}
                                    onChange={(e) => password.setData('current_password', e.target.value)}
                                    autoComplete="current-password"
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="New password" required error={password.errors.password}>
                                <input
                                    type="password"
                                    value={password.data.password}
                                    onChange={(e) => password.setData('password', e.target.value)}
                                    autoComplete="new-password"
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Confirm new password" required error={password.errors.password_confirmation}>
                                <input
                                    type="password"
                                    value={password.data.password_confirmation}
                                    onChange={(e) => password.setData('password_confirmation', e.target.value)}
                                    autoComplete="new-password"
                                    className={inputClass}
                                />
                            </Field>
                            <div className="flex items-center justify-between gap-3 md:col-span-2">
                                <p className="text-xs text-muted">
                                    At least 8 characters with letters and numbers. Other devices will be signed out.
                                </p>
                                <button type="submit" disabled={password.processing} className={saveButton}>
                                    {password.processing ? 'Updating…' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </Card>

                    <Card title="Recent sign-in activity">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[560px]">
                                <thead>
                                    <tr className="border-b border-line bg-cream-50">
                                        <Th>Event</Th>
                                        <Th>When</Th>
                                        <Th>IP address</Th>
                                        <Th>Device</Th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logins.length === 0 && <EmptyRow colSpan={4}>No sign-in activity yet</EmptyRow>}
                                    {logins.map((l) => (
                                        <tr key={l.id} className="border-b border-line-soft last:border-0">
                                            <td className="px-3 py-2.5 text-[13px]">
                                                <span className={`font-semibold ${l.ok ? 'text-ink' : 'text-danger'}`}>{l.event}</span>
                                            </td>
                                            <td className="px-3 py-2.5 text-[13px] text-muted">{l.at}</td>
                                            <td className="px-3 py-2.5 text-[13px] text-muted">{l.ip ?? '—'}</td>
                                            <td className="px-3 py-2.5 text-[13px] text-muted">{l.device}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>

                <aside className="space-y-4">
                    <Card>
                        <div className="flex flex-col items-center px-4 py-4 text-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-900 font-serif text-2xl text-gold-300">
                                {initials}
                            </div>
                            <p className="mt-3 text-[13px] font-semibold text-ink">{profile.name}</p>
                            <p className="text-[13px] text-muted">{profile.role ?? 'No role'}</p>
                            {profile.business && <p className="mt-1 text-xs text-faint">{profile.business}</p>}
                        </div>
                        <dl className="space-y-3 border-t border-line px-3 py-2.5 text-[13px]">
                            <Info label="Last login" value={profile.last_login_at ?? 'Never'} />
                            <Info label="Last login IP" value={profile.last_login_ip ?? '—'} />
                            <Info label="Password changed" value={profile.password_changed_at ?? 'Not yet'} />
                            <Info label="Member since" value={profile.member_since ?? '—'} />
                        </dl>
                    </Card>
                </aside>
            </div>
        </AppLayout>
    );
}

function Info({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-xs text-faint">{label}</dt>
            <dd className="mt-0.5 font-medium text-ink">{value}</dd>
        </div>
    );
}
