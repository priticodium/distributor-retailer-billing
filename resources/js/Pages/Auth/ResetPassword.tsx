import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AuthShell, { AuthButton, AuthField } from '../../Components/AuthShell';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/reset-password', {
            onFinish: () => setData((d) => ({ ...d, password: '', password_confirmation: '' })),
        });
    };

    return (
        <AuthShell
            title="Reset Password"
            heading="Set a new password"
            subtitle="Use at least 8 characters with letters and numbers. You'll be signed out of all other devices."
        >
            <form onSubmit={submit} className="space-y-3.5" noValidate>
                <AuthField label="Email address" error={errors.email}>
                    <input
                        type="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        autoComplete="email"
                        className="input-field"
                    />
                </AuthField>

                <AuthField label="New password" error={errors.password}>
                    <input
                        type="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        autoComplete="new-password"
                        autoFocus
                        className="input-field"
                    />
                </AuthField>

                <AuthField label="Confirm new password" error={errors.password_confirmation}>
                    <input
                        type="password"
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        autoComplete="new-password"
                        className="input-field"
                    />
                </AuthField>

                <AuthButton processing={processing}>Reset password</AuthButton>
            </form>

            <p className="mt-5 text-center text-[13px] text-muted">
                <Link href="/forgot-password" className="font-bold text-gold-700 hover:text-gold-800">
                    Request a new link
                </Link>
            </p>
        </AuthShell>
    );
}
