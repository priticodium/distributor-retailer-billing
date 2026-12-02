import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { Card, Field, PageHeader, inputClass } from '../../Components/ui';

interface RoleOption {
    id: number;
    name: string;
    description: string | null;
    business_id: number | null;
    custom: boolean;
}

interface EditableUser {
    id: number;
    name: string;
    email: string;
    mobile: string | null;
    role_id: number | null;
    business_id: number | null;
    is_active: boolean;
    is_self: boolean;
    last_login_at: string | null;
    last_login_ip: string | null;
    created_by: string | null;
    created_at: string | null;
}

interface Props {
    roles: RoleOption[];
    businesses: { id: number; name: string }[];
    user?: EditableUser;
}

export default function UserForm({ roles, businesses, user }: Props) {
    const editing = !!user;
    const isSelf = user?.is_self ?? false;
    const title = editing ? `Edit ${user!.name}` : 'Add User';

    const { data, setData, post, put, processing, errors } = useForm({
        name: user?.name ?? '',
        email: user?.email ?? '',
        mobile: user?.mobile ?? '',
        role_id: user?.role_id ? String(user.role_id) : '',
        business_id: user?.business_id ? String(user.business_id) : businesses[0] ? String(businesses[0].id) : '',
        is_active: user?.is_active ?? true,
        password: '',
        password_confirmation: '',
    });

    // Custom roles belong to one business; only show those that fit.
    const roleOptions = roles.filter(
        (r) => !r.custom || businesses.length === 0 || String(r.business_id) === data.business_id
    );
    const selectedRole = roles.find((r) => String(r.id) === data.role_id);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            put(`/users/${user!.id}`, { preserveScroll: true });
        } else {
            post('/users', { preserveScroll: true });
        }
    };

    return (
        <AppLayout title={title} breadcrumb={editing ? 'Edit User' : 'Add User'}>
            <PageHeader
                title={title}
                subtitle={editing ? 'Update details, role or access' : 'Give someone access to this business'}
            />

            <form onSubmit={submit} className="grid max-w-5xl gap-4 xl:grid-cols-[1fr_320px]">
                <div className="space-y-4">
                    <Card title="Details">
                        <div className="grid gap-4 p-4 md:grid-cols-2">
                            <Field label="Full name" required error={errors.name} className="md:col-span-2">
                                <input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    autoComplete="off"
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Email" required error={errors.email}>
                                <input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    autoComplete="off"
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Mobile number" error={errors.mobile}>
                                <input
                                    type="tel"
                                    value={data.mobile}
                                    onChange={(e) => setData('mobile', e.target.value)}
                                    placeholder="Can be used to sign in"
                                    autoComplete="off"
                                    className={inputClass}
                                />
                            </Field>
                        </div>
                    </Card>

                    <Card title="Access">
                        <div className="grid gap-4 p-4 md:grid-cols-2">
                            {businesses.length > 0 && (
                                <Field label="Business" required error={errors.business_id} className="md:col-span-2">
                                    <select
                                        value={data.business_id}
                                        onChange={(e) => setData('business_id', e.target.value)}
                                        disabled={isSelf}
                                        className={inputClass}
                                    >
                                        {businesses.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            )}

                            <Field label="Role" required error={errors.role_id} className="md:col-span-2">
                                <select
                                    value={data.role_id}
                                    onChange={(e) => setData('role_id', e.target.value)}
                                    disabled={isSelf}
                                    className={inputClass}
                                >
                                    <option value="">Select role</option>
                                    {roleOptions.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.name}
                                            {r.custom ? ' (custom)' : ''}
                                        </option>
                                    ))}
                                </select>
                                {selectedRole?.description && (
                                    <p className="mt-1.5 text-xs text-muted">{selectedRole.description}</p>
                                )}
                                {isSelf && (
                                    <p className="mt-1.5 text-xs text-muted">You can't change your own role or status.</p>
                                )}
                            </Field>

                            <label className="flex items-center gap-3 md:col-span-2">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    disabled={isSelf}
                                    className="h-4 w-4 rounded border-line-strong accent-navy-900"
                                />
                                <span className="text-[13px] text-ink-soft">
                                    Active — can sign in
                                </span>
                            </label>
                        </div>
                    </Card>

                    <Card title={editing ? 'Set a new password (optional)' : 'Password'}>
                        <div className="grid gap-4 p-4 md:grid-cols-2">
                            <Field label="Password" required={!editing} error={errors.password}>
                                <input
                                    type="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    autoComplete="new-password"
                                    className={inputClass}
                                />
                            </Field>
                            <Field label="Confirm password" required={!editing} error={errors.password_confirmation}>
                                <input
                                    type="password"
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                    autoComplete="new-password"
                                    className={inputClass}
                                />
                            </Field>
                            <p className="text-xs text-muted md:col-span-2">
                                At least 8 characters with letters and numbers.
                                {editing && ' Setting a new password signs this user out everywhere.'}
                            </p>
                        </div>
                    </Card>

                    <div className="flex justify-end gap-3">
                        <Link
                            href="/users"
                            className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                        >
                            {processing ? 'Saving…' : editing ? 'Save Changes' : 'Create User'}
                        </button>
                    </div>
                </div>

                {editing && (
                    <aside>
                        <Card title="Account">
                            <dl className="space-y-3 p-4 text-[13px]">
                                <Info label="Last login" value={user!.last_login_at ?? 'Never'} />
                                <Info label="Last login IP" value={user!.last_login_ip ?? '—'} />
                                <Info label="Created" value={user!.created_at ?? '—'} />
                                <Info label="Created by" value={user!.created_by ?? '—'} />
                            </dl>
                        </Card>
                    </aside>
                )}
            </form>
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
