import { Head, Link } from '@inertiajs/react';

const COPY: Record<number, { title: string; body: string }> = {
    403: { title: 'Access denied', body: "Your role doesn't allow this. Ask your business owner or admin if you need access." },
    404: { title: 'Page not found', body: "This page doesn't exist, or it belongs to another business." },
    419: { title: 'Session expired', body: 'Your session expired. Refresh the page and try again.' },
    429: { title: 'Too many requests', body: 'Please wait a moment and try again.' },
    500: { title: 'Something went wrong', body: 'An unexpected error occurred. Please try again.' },
    503: { title: 'Down for maintenance', body: "We'll be back shortly." },
};

export default function Error({ status, message }: { status: number; message?: string | null }) {
    const copy = COPY[status] ?? COPY[500];

    return (
        <div className="flex min-h-screen items-center justify-center bg-paper px-4">
            <Head title={copy.title} />
            <div className="max-w-md text-center">
                <p className="font-serif text-7xl text-gold-600">{status}</p>
                <h1 className="mt-4 font-serif text-3xl text-ink">{copy.title}</h1>
                <p className="mt-3 text-sm text-muted">{message || copy.body}</p>
                <Link
                    href="/dashboard"
                    className="mt-8 inline-block rounded-lg bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                >
                    Back to Dashboard
                </Link>
            </div>
        </div>
    );
}
