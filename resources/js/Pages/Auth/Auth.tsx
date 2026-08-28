import { Head, useForm } from '@inertiajs/react';
import { FormEvent, ReactNode, useState } from 'react';

type Mode = 'login' | 'register';

interface AuthFormData {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    remember: boolean;
}

export default function Auth() {
    const [mode, setMode] = useState<Mode>('login');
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
        email: '',
        password: '',
        password_confirmation: '',
        remember: false,
    });

    const isLogin = mode === 'login';

    const switchMode = (nextMode: Mode) => {
        setMode(nextMode);
        setShowPassword(false);
        setShowConfirmPassword(false);

        reset();
    };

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

            <main className="relative min-h-screen overflow-hidden bg-slate-950">
                {/* Background decoration */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-blue-600/20 blur-3xl" />

                    <div className="absolute -bottom-40 -right-32 h-[32rem] w-[32rem] rounded-full bg-violet-600/20 blur-3xl" />

                    <div className="absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/10 blur-3xl" />
                </div>

                <div className="relative flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
                    <section className="grid w-full max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl shadow-black/50 lg:grid-cols-[1.05fr_0.95fr]">

                        {/* =====================================================
                            LEFT PANEL
                        ====================================================== */}
                        <aside className="relative hidden min-h-[720px] overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-10 text-white lg:flex lg:flex-col lg:p-14">

                            {/* Decorative circles */}
                            <div className="absolute -right-32 top-20 h-80 w-80 rounded-full border border-white/10" />

                            <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full border border-white/10" />

                            <div className="absolute right-20 top-32 h-20 w-20 rounded-full bg-white/5 backdrop-blur-sm" />

                            {/* Brand */}
                            <Brand />

                            {/* Main content */}
                            <div className="relative my-auto max-w-lg">

                                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
                                    <span className="h-2 w-2 rounded-full bg-emerald-300" />
                                    Billing made simpler
                                </div>

                                <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
                                    Business finances,
                                    <span className="mt-1 block text-blue-100">
                                        clearly connected.
                                    </span>
                                </h1>

                                <p className="mt-6 max-w-md text-base leading-7 text-blue-100">
                                    Manage invoices, payments, retailers,
                                    distributors and business reports from one
                                    dependable workspace.
                                </p>

                                {/* Feature cards */}
                                <div className="mt-10 grid grid-cols-3 gap-3">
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
                            <div className="relative flex items-center justify-between border-t border-white/10 pt-6 text-sm text-blue-100">
                                <span>
                                    Secure business management
                                </span>

                                <span>
                                    © {new Date().getFullYear()} DR Billing
                                </span>
                            </div>
                        </aside>

                        {/* =====================================================
                            RIGHT PANEL
                        ====================================================== */}
                        <div className="flex min-h-[720px] flex-col bg-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">

                            {/* Mobile brand */}
                            <div className="lg:hidden">
                                <Brand dark />
                            </div>

                            {/* Heading */}
                            <div className="mt-10 lg:mt-2">
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
                                    {isLogin ? 'Welcome back' : 'Get started'}
                                </p>

                                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                                    {isLogin
                                        ? 'Sign in to your account'
                                        : 'Create your account'}
                                </h2>

                                <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
                                    {isLogin
                                        ? 'Enter your credentials to access your billing workspace.'
                                        : 'Create your account to start managing your business billing.'}
                                </p>
                            </div>

                            {/* Login / Register tabs */}
                            <div className="mt-8 rounded-xl bg-slate-100 p-1.5">
                                <div className="grid grid-cols-2 gap-1">
                                    <button
                                        type="button"
                                        onClick={() => switchMode('login')}
                                        className={`
                                            rounded-lg px-4 py-3 text-sm font-semibold
                                            transition-all duration-200
                                            focus:outline-none focus:ring-2 focus:ring-blue-500/30
                                            ${
                                                isLogin
                                                    ? 'bg-white text-slate-900 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-700'
                                            }
                                        `}
                                    >
                                        Sign in
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => switchMode('register')}
                                        className={`
                                            rounded-lg px-4 py-3 text-sm font-semibold
                                            transition-all duration-200
                                            focus:outline-none focus:ring-2 focus:ring-blue-500/30
                                            ${
                                                !isLogin
                                                    ? 'bg-white text-slate-900 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-700'
                                            }
                                        `}
                                    >
                                        Create account
                                    </button>
                                </div>
                            </div>

                            {/* Form */}
                            <form
                                onSubmit={submit}
                                className="mt-8 space-y-5"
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

                                {/* Email */}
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
                                        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600">
                                            <input
                                                type="checkbox"
                                                checked={data.remember}
                                                onChange={(e) =>
                                                    setData(
                                                        'remember',
                                                        e.target.checked
                                                    )
                                                }
                                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500/30"
                                            />

                                            <span>Keep me signed in</span>
                                        </label>

                                        <button
                                            type="button"
                                            className="text-sm font-semibold text-blue-600 transition hover:text-blue-700"
                                        >
                                            Forgot password?
                                        </button>
                                    </div>
                                )}

                                {/* Submit */}
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="
                                        group flex w-full items-center
                                        justify-center gap-2 rounded-xl
                                        bg-blue-600 px-5 py-3.5
                                        text-sm font-bold text-white
                                        shadow-lg shadow-blue-600/20
                                        transition-all duration-200
                                        hover:-translate-y-0.5
                                        hover:bg-blue-700
                                        hover:shadow-xl hover:shadow-blue-600/25
                                        focus:outline-none
                                        focus:ring-4 focus:ring-blue-500/20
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

                                            <span className="text-lg transition-transform duration-200 group-hover:translate-x-1">
                                                →
                                            </span>
                                        </>
                                    )}
                                </button>
                            </form>

                            {/* Bottom switch */}
                            <div className="mt-auto border-t border-slate-100 pt-8 text-center">
                                <p className="text-sm text-slate-500">
                                    {isLogin ? (
                                        <>
                                            New to DR Billing?{' '}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    switchMode('register')
                                                }
                                                className="font-bold text-blue-600 transition hover:text-blue-700"
                                            >
                                                Create an account
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            Already have an account?{' '}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    switchMode('login')
                                                }
                                                className="font-bold text-blue-600 transition hover:text-blue-700"
                                            >
                                                Sign in
                                            </button>
                                        </>
                                    )}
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
                dark ? 'text-slate-900' : 'text-white'
            }`}
        >
            <div
                className={`
                    flex h-11 w-11 items-center justify-center
                    rounded-xl text-sm font-black
                    ${
                        dark
                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                            : 'bg-white/15 text-white ring-1 ring-white/20'
                    }
                `}
            >
                DR
            </div>

            <div>
                <p className="text-lg font-bold leading-none tracking-tight">
                    DR Billing
                </p>

                <p
                    className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                        dark ? 'text-slate-400' : 'text-blue-100'
                    }`}
                >
                    Business Management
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
        <div className="rounded-xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-sm font-bold">
                {icon}
            </div>

            <p className="mt-3 text-xs font-bold">
                {title}
            </p>

            <p className="mt-1 text-[10px] text-blue-100">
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
            <span className="text-sm font-semibold text-slate-700">
                {label}
            </span>

            <div className="mt-2">
                {children}
            </div>

            {error && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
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
                    pr-12
                "
            />

            <button
                type="button"
                onClick={onToggle}
                className="
                    absolute right-3 top-1/2
                    -translate-y-1/2
                    rounded-lg p-2
                    text-slate-400
                    transition
                    hover:bg-slate-100
                    hover:text-slate-600
                    focus:outline-none
                    focus:ring-2
                    focus:ring-blue-500/20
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
            width="18"
            height="18"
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
            width="18"
            height="18"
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