import { Head, Link } from '@inertiajs/react';
import { ReactNode } from 'react';

/** Centered card on the navy background, for the password pages. */
export default function AuthShell({
    title,
    heading,
    subtitle,
    children,
}: {
    title: string;
    heading: string;
    subtitle: string;
    children: ReactNode;
}) {
    return (
        <>
            <Head title={title} />

            <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-navy-950 px-4 py-6">
                <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-gold-500/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-40 -right-32 h-[32rem] w-[32rem] rounded-full bg-navy-600/30 blur-3xl" />

                <section className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-white p-6 shadow-2xl shadow-black/50 sm:p-7">
                    <Link href="/login" className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-xs font-black text-gold-400">
                            VS
                        </span>
                        <span>
                            <span className="block text-base font-bold leading-none text-ink">VedaSetu BizSuite</span>
                            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">
                                Business Simplified. Growth Connected.
                            </span>
                        </span>
                    </Link>

                    <h1 className="mt-5 font-serif text-2xl text-ink">{heading}</h1>
                    <p className="mt-1.5 text-[13px] leading-5 text-muted">{subtitle}</p>

                    <div className="mt-5">{children}</div>
                </section>
            </main>
        </>
    );
}

export function AuthField({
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
            <span className="text-xs font-semibold text-ink-soft">{label}</span>
            <div className="mt-1">{children}</div>
            {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
        </label>
    );
}

export function AuthButton({ processing, children }: { processing: boolean; children: ReactNode }) {
    return (
        <button
            type="submit"
            disabled={processing}
            className="flex h-8 w-full items-center justify-center rounded-md bg-navy-900 text-xs font-bold text-white shadow-lg shadow-navy-900/20 transition hover:bg-navy-800 disabled:opacity-60"
        >
            {processing ? 'Please wait…' : children}
        </button>
    );
}
