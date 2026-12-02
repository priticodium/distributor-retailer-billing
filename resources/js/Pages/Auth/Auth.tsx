import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent, ReactNode, useState } from 'react';

type Mode = 'login' | 'register';

interface AuthFormData {
    name: string;
    business_name: string;
    login: string;
    email: string;
    mobile: string;
    password: string;
    password_confirmation: string;
    remember: boolean;
}

export default function Auth({ mode = 'login', status }: { mode?: Mode; status?: string | null }) {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
    } = useForm<AuthFormData>({
        name: '',
        business_name: '',
        login: '',
        email: '',
        mobile: '',
        password: '',
        password_confirmation: '',
        remember: false,
    });

    const isLogin = mode === 'login';

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        post(isLogin ? '/login' : '/register', {
            preserveScroll: true,
            onFinish: () => {
                reset('password', 'password_confirmation');
            },
        });
    };

    return (
        <>
            <Head title={isLogin ? 'Sign In' : 'Create Account'} />

            <main className="relative min-h-screen overflow-hidden bg-navy-950">
                {/* Background decoration */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-gold-500/15 blur-3xl" />

                    <div className="absolute -bottom-40 -right-32 h-[32rem] w-[32rem] rounded-full bg-navy-600/30 blur-3xl" />

                    <div className="absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400/10 blur-3xl" />
                </div>

                <div className="relative flex min-h-screen items-center justify-center px-4 py-6 sm:px-6">
                    <section className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl shadow-black/50 lg:grid-cols-[1fr_1fr]">

                        {/* =====================================================
                            LEFT PANEL
                        ====================================================== */}
                        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 p-8 text-white lg:flex lg:flex-col lg:p-10">

                            {/* Decorative circles */}
                            <div className="absolute -right-32 top-20 h-80 w-80 rounded-full border border-white/10" />

                            <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full border border-white/10" />

                            <div className="absolute right-20 top-32 h-20 w-20 rounded-full bg-white/5 backdrop-blur-sm" />

                            {/* Brand */}
                            <Brand />

                            {/* Main content */}
                            <div className="relative my-auto max-w-lg">

                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-sm">
                                    <span className="h-2 w-2 rounded-full bg-gold-400" />
                                    Billing made simpler
                                </div>

                                <h1 className="font-serif text-3xl leading-tight xl:text-4xl">
                                    Business finances,
                                    <span className="mt-1 block italic text-gold-400">
                                        clearly connected.
                                    </span>
                                </h1>

                                <p className="mt-4 max-w-md text-sm leading-6 text-cream-200">
                                    Manage invoices, payments, retailers,
                                    distributors and business reports from one
                                    dependable workspace.
                                </p>

                                {/* Feature cards */}
                                <div className="mt-6 grid grid-cols-3 gap-2.5">
                                    <Feature
                                        icon="₹"
                                        title="Invoices"
                                        description="Create & manage"
                                    />

                                    <Feature
                                        icon="✓"
                                        title="Payments"
                                        description="Track collections"
                                    />

                                    <Feature
                                        icon="↗"
                                        title="Reports"
                                        description="Business insights"
                                    />
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="relative flex items-center justify-between border-t border-white/10 pt-4 text-xs text-cream-200">
                                <span>
                                    Secure business management
                                </span>

                                <span>
                                    © {new Date().getFullYear()}{' '}
                                    <a
                                        href="https://vedasetu-solutions.vercel.app/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-white underline-offset-4 transition hover:underline"
                                    >
                                        VedaSetu Solutions
                                    </a>
                                </span>
                            </div>
                        </aside>

                        {/* =====================================================
                            RIGHT PANEL
                        ====================================================== */}
                        <div className="flex flex-col bg-white px-6 py-6 sm:px-8 sm:py-8 lg:px-10">

                            {/* Mobile brand */}
                            <div className="lg:hidden">
                                <Brand dark />
                            </div>

                            {/* Heading */}
                            <div className="mt-6 lg:mt-0">
                                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700">
                                    {isLogin ? 'Welcome back' : 'Get started'}
                                </p>

                                <h2 className="mt-2 font-serif text-2xl text-ink sm:text-[28px]">
                                    {isLogin
                                        ? 'Sign in to your account'
                                        : 'Create your account'}
                                </h2>

                                <p className="mt-1.5 max-w-md text-[13px] leading-5 text-muted">
                                    {isLogin
                                        ? 'Enter your credentials to access your billing workspace.'
                                        : 'Create your account to start managing your business billing.'}
                                </p>
                            </div>

                            {status && (
                                <div className="mt-5 rounded-lg border border-gold-400/50 bg-cream-100 px-3 py-2.5 text-[13px] text-ink-soft">
                                    {status}
                                </div>
                            )}

                            {/* Form */}
                            <form
                                onSubmit={submit}
                                className="mt-5 space-y-3.5"
                                noValidate
                            >
                                {/* Name */}
                                {!isLogin && (
                                    <Field
                                        label="Full name"
                                        error={errors.name}
                                    >
                                        <input
                                            type="text"
                                            value={data.name}
                                            onChange={(e) =>
                                                setData('name', e.target.value)
                                            }
                                            autoComplete="name"
                                            placeholder="Enter your full name"
                                            className="input-field"
                                        />
                                    </Field>
                                )}

                                {!isLogin && (
                                    <Field label="Business name" error={errors.business_name}>
                                        <input
                                            type="text"
                                            value={data.business_name}
                                            onChange={(e) => setData('business_name', e.target.value)}
                                            autoComplete="organization"
                                            placeholder="Your shop or company name"
                                            className="input-field"
                                        />
                                    </Field>
                                )}

                                {isLogin && (
                                    <Field label="Email or mobile number" error={errors.login}>
                                        <input
                                            type="text"
                                            value={data.login}
                                            onChange={(e) => setData('login', e.target.value)}
                                            autoComplete="username"
                                            placeholder="name@company.com or 98765 43210"
                                            className="input-field"
                                        />
                                    </Field>
                                )}

                                {/* Email + mobile (sign up) */}
                                {!isLogin && (
                                <Field
                                    label="Email address"
                                    error={errors.email}
                                >
                                    <input
                                        type="email"
                                        value={data.email}
                                        onChange={(e) =>
                                            setData('email', e.target.value)
                                        }
                                        autoComplete="email"
                                        placeholder="name@company.com"
                                        className="input-field"
                                    />
                                </Field>
                                )}

                                {!isLogin && (
                                    <Field label="Mobile number (optional)" error={errors.mobile}>
                                        <input
                                            type="tel"
                                            value={data.mobile}
                                            onChange={(e) => setData('mobile', e.target.value)}
                                            autoComplete="tel"
                                            placeholder="98765 43210"
                                            className="input-field"
                                        />
                                    </Field>
                                )}

                                {/* Password */}
                                <Field
                                    label="Password"
                                    error={errors.password}
                                >
                                    <PasswordInput
                                        value={data.password}
                                        onChange={(value) =>
                                            setData('password', value)
                                        }
                                        show={showPassword}
                                        onToggle={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        autoComplete={
                                            isLogin
                                                ? 'current-password'
                                                : 'new-password'
                                        }
                                    />
                                </Field>

                                {/* Confirm Password */}
                                {!isLogin && (
                                    <Field
                                        label="Confirm password"
                                        error={errors.password_confirmation}
                                    >
                                        <PasswordInput
                                            value={data.password_confirmation}
                                            onChange={(value) =>
                                                setData(
                                                    'password_confirmation',
                                                    value
                                                )
                                            }
                                            show={showConfirmPassword}
                                            onToggle={() =>
                                                setShowConfirmPassword(
                                                    !showConfirmPassword
                                                )
                                            }
                                            autoComplete="new-password"
                                        />
                                    </Field>
                                )}

                                {/* Remember me */}
                                {isLogin && (
                                    <div className="flex items-center justify-between">
                                        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
                                            <input
                                                type="checkbox"
                                                checked={data.remember}
                                                onChange={(e) =>
                                                    setData(
                                                        'remember',
                                                        e.target.checked
                                                    )
                                                }
                                                className="h-4 w-4 rounded border-line-strong text-gold-700 focus:ring-2 focus:ring-gold-500/30"
                                            />

                                            <span>Keep me signed in</span>
                                        </label>

                                        <Link
                                            href="/forgot-password"
                                            className="text-[13px] font-semibold text-gold-700 transition hover:text-gold-800"
                                        >
                                            Forgot password?
                                        </Link>
                                    </div>
                                )}

                                {/* Submit */}
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="
                                        group flex w-full items-center
                                        justify-center gap-2 rounded-md
                                        bg-navy-900 px-3 py-2
                                        text-xs font-bold text-white
                                        shadow-lg shadow-navy-900/20
                                        transition-all duration-200
                                        hover:-translate-y-0.5
                                        hover:bg-navy-800
                                        hover:shadow-xl hover:shadow-navy-900/25
                                        focus:outline-none
                                        focus:ring-4 focus:ring-gold-500/20
                                        disabled:cursor-not-allowed
                                        disabled:opacity-60
                                        disabled:hover:translate-y-0
                                    "
                                >
                                    {processing ? (
                                        <>
                                            <LoadingSpinner />
                                            Processing...
                                        </>
                                    ) : (
                                        <>
                                            {isLogin
                                                ? 'Sign in to dashboard'
                                                : 'Create my account'}

                                            <span className="text-base transition-transform duration-200 group-hover:translate-x-1">
                                                →
                                            </span>
                                        </>
                                    )}
                                </button>
                            </form>

                            {/* Bottom switch */}
                            <div className="mt-6 border-t border-line-soft pt-4 text-center">
                                <p className="text-[13px] text-muted">
                                    {isLogin ? (
                                        <>
                                            New to VedaSetu BizSuite?{' '}
                                            <Link href="/register" className="font-bold text-gold-700 transition hover:text-gold-800">Create an account</Link>
                                        </>
                                    ) : (
                                        <>
                                            Already have an account?{' '}
                                            <Link href="/login" className="font-bold text-gold-700 transition hover:text-gold-800">Sign in</Link>
                                        </>
                                    )}
                                </p>

                                {/* Mobile copyright (desktop shows it in the side panel) */}
                                <p className="mt-3 text-xs text-faint lg:hidden">
                                    © {new Date().getFullYear()}{' '}
                                    <a
                                        href="https://vedasetu-solutions.vercel.app/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold text-gold-700 underline-offset-4 transition hover:text-gold-800 hover:underline"
                                    >
                                        VedaSetu Solutions
                                    </a>
                                </p>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </>
    );
}

/*
|--------------------------------------------------------------------------
| Brand
|--------------------------------------------------------------------------
*/

function Brand({ dark = false }: { dark?: boolean }) {
    return (
        <div
            className={`relative flex items-center gap-3 ${
                dark ? 'text-ink' : 'text-white'
            }`}
        >
            <div
                className={`
                    flex h-9 w-9 items-center justify-center
                    rounded-lg text-xs font-black
                    ${
                        dark
                            ? 'bg-navy-900 text-gold-400 shadow-lg shadow-navy-900/20'
                            : 'bg-gold-400 text-navy-900 ring-1 ring-gold-300/40'
                    }
                `}
            >
                VS
            </div>

            <div>
                <p className="text-base font-bold leading-none tracking-tight">
                    VedaSetu BizSuite
                </p>

                <p
                    className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                        dark ? 'text-faint' : 'text-cream-200'
                    }`}
                >
                    Business Simplified. Growth Connected.
                </p>
            </div>
        </div>
    );
}

/*
|--------------------------------------------------------------------------
| Feature
|--------------------------------------------------------------------------
*/

function Feature({
    icon,
    title,
    description,
}: {
    icon: string;
    title: string;
    description: string;
}) {
    return (
        <div className="rounded-lg border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-xs font-bold">
                {icon}
            </div>

            <p className="mt-2 text-xs font-bold">
                {title}
            </p>

            <p className="mt-1 text-[10px] text-cream-200">
                {description}
            </p>
        </div>
    );
}

/*
|--------------------------------------------------------------------------
| Field
|--------------------------------------------------------------------------
*/

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="block">
            <span className="text-xs font-semibold text-ink-soft">
                {label}
            </span>

            <div className="mt-1">
                {children}
            </div>

            {error && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger">
                    <span>!</span>
                    <span>{error}</span>
                </div>
            )}
        </label>
    );
}

/*
|--------------------------------------------------------------------------
| Password Input
|--------------------------------------------------------------------------
*/

function PasswordInput({
    value,
    onChange,
    show,
    onToggle,
    autoComplete,
}: {
    value: string;
    onChange: (value: string) => void;
    show: boolean;
    onToggle: () => void;
    autoComplete: string;
}) {
    return (
        <div className="relative">
            <input
                type={show ? 'text' : 'password'}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoComplete={autoComplete}
                placeholder="Enter your password"
                className="
                    input-field
                    pr-10
                "
            />

            <button
                type="button"
                onClick={onToggle}
                className="
                    absolute right-2 top-1/2
                    -translate-y-1/2
                    rounded-md p-1.5
                    text-faint
                    transition
                    hover:bg-cream-100
                    hover:text-ink-soft
                    focus:outline-none
                    focus:ring-2
                    focus:ring-gold-500/20
                "
                aria-label={show ? 'Hide password' : 'Show password'}
            >
                {show ? <EyeOffIcon /> : <EyeIcon />}
            </button>
        </div>
    );
}

/*
|--------------------------------------------------------------------------
| Loading Spinner
|--------------------------------------------------------------------------
*/

function LoadingSpinner() {
    return (
        <span
            className="
                h-4 w-4 animate-spin rounded-full
                border-2 border-white/30
                border-t-white
            "
        />
    );
}

/*
|--------------------------------------------------------------------------
| Icons
|--------------------------------------------------------------------------
*/

function EyeIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
            <circle cx="12" cy="12" r="2.5" />
        </svg>
    );
}

function EyeOffIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 4.3A10.8 10.8 0 0 1 12 4c6 0 9.5 6 9.5 6a16.5 16.5 0 0 1-3.1 3.7" />
            <path d="M6.6 6.6C3.8 8.3 2.5 12 2.5 12s3.5 6 9.5 6c1 0 1.9-.1 2.7-.4" />
        </svg>
    );
}