import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AuthShell, { AuthButton, AuthField } from '../../Components/AuthShell';

export default function ForgotPassword({ status }: { status?: string | null }) {
    const { data, setData, post, processing, errors } = useForm({ login: '' });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/forgot-password', { preserveScroll: true });
    };

    return (
        <AuthShell
            title="Forgot Password"
            heading="Forgot your password?"
            subtitle="Enter the email or mobile number you sign in with. We'll email you a link to set a new password."
        >
            {status ? (
                <div className="rounded-lg border border-success/30 bg-success-50 px-3 py-2.5 text-[13px] text-success">
                    {status}
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-3.5" noValidate>
                    <AuthField label="Email or mobile number" error={errors.login}>
                        <input
                            type="text"
                            value={data.login}
                            onChange={(e) => setData('login', e.target.value)}
                            autoComplete="username"
                            autoFocus
                            placeholder="name@company.com"
                            className="input-field"
                        />
                    </AuthField>

                    <AuthButton processing={processing}>Email me a reset link</AuthButton>
                </form>
            )}

            <p className="mt-5 text-center text-[13px] text-muted">
                Remembered it?{' '}
                <Link href="/login" className="font-bold text-gold-700 hover:text-gold-800">
                    Back to sign in
                </Link>
            </p>
        </AuthShell>
    );
}
