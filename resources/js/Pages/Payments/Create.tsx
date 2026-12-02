import { Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { Card, Field, PageHeader, formatCurrency, inputClass } from '../../Components/ui';
import { MODE_LABELS } from './Index';

interface Props {
    type: 'in' | 'out';
    parties: { id: number; party_name: string; balance: number }[];
    accounts: { id: number; name: string; type: 'cash' | 'bank' }[];
    modes: string[];
    defaultMode: string;
    defaultBankAccountId: number | null;
    nextNumber: string;
    today: string;
    selectedPartyId: number | null;
}

export default function PaymentCreate({
    type,
    parties,
    accounts,
    modes,
    defaultMode,
    defaultBankAccountId,
    nextNumber,
    today,
    selectedPartyId,
}: Props) {
    const isIn = type === 'in';
    const title = isIn ? 'Record Payment In' : 'Record Payment Out';

    // Cash goes to the cash account; other methods to the default bank account.
    const accountFor = (mode: string) => {
        if (mode !== 'cash' && defaultBankAccountId && accounts.some((a) => a.id === defaultBankAccountId)) {
            return accounts.find((a) => a.id === defaultBankAccountId);
        }
        return accounts.find((a) => a.type === (mode === 'cash' ? 'cash' : 'bank')) ?? accounts[0];
    };

    const { data, setData, post, processing, errors } = useForm({
        type,
        party_id: selectedPartyId ? String(selectedPartyId) : '',
        bank_account_id: accountFor(defaultMode) ? String(accountFor(defaultMode)!.id) : '',
        payment_date: today,
        amount: '',
        mode: defaultMode,
        reference: '',
        notes: '',
    });

    const party = parties.find((p) => String(p.id) === data.party_id);

    const setMode = (mode: string) => {
        const account = accountFor(mode);
        setData((prev) => ({
            ...prev,
            mode,
            bank_account_id: account ? String(account.id) : prev.bank_account_id,
        }));
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/payments', { preserveScroll: true });
    };

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={isIn ? 'Record money received from a party' : 'Record money paid to a party'}
            />

            <form onSubmit={submit} className="max-w-3xl space-y-4">
                <Card title="Payment Details">
                    <div className="grid gap-4 p-4 md:grid-cols-2">

                        <Field label="Party" required error={errors.party_id} className="md:col-span-2">
                            <select
                                value={data.party_id}
                                onChange={(e) => setData('party_id', e.target.value)}
                                className={inputClass}
                            >
                                <option value="">Select party</option>
                                {parties.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.party_name}
                                    </option>
                                ))}
                            </select>
                            {party && <BalanceHint balance={party.balance} />}
                            {parties.length === 0 && (
                                <p className="mt-1.5 text-xs text-faint">
                                    No parties yet.{' '}
                                    <Link href="/parties/create" className="font-medium text-gold-700">
                                        Create a party
                                    </Link>
                                </p>
                            )}
                        </Field>

                        <Field label="Amount (₹)" required error={errors.amount}>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={data.amount}
                                onChange={(e) => setData('amount', e.target.value)}
                                placeholder="0.00"
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Payment Date" required error={errors.payment_date}>
                            <input
                                type="date"
                                value={data.payment_date}
                                onChange={(e) => setData('payment_date', e.target.value)}
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Payment Mode" required error={errors.mode}>
                            <select value={data.mode} onChange={(e) => setMode(e.target.value)} className={inputClass}>
                                {modes.map((mode) => (
                                    <option key={mode} value={mode}>
                                        {MODE_LABELS[mode] ?? mode}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label={isIn ? 'Received In' : 'Paid From'} required error={errors.bank_account_id}>
                            <select
                                value={data.bank_account_id}
                                onChange={(e) => setData('bank_account_id', e.target.value)}
                                className={inputClass}
                            >
                                {accounts.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.name}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1.5 text-xs text-faint">
                                <Link href="/cash-bank" className="font-medium text-gold-700">
                                    Add a bank account
                                </Link>
                            </p>
                        </Field>

                        <Field label="Payment No">
                            <input value={nextNumber} readOnly disabled className={inputClass} />
                            <p className="mt-1 text-xs text-faint">Assigned when saved, from your numbering settings.</p>
                        </Field>

                        <Field label="Reference (UTR / cheque no)" error={errors.reference}>
                            <input
                                value={data.reference}
                                onChange={(e) => setData('reference', e.target.value)}
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Notes" error={errors.notes} className="md:col-span-2">
                            <textarea
                                rows={3}
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                className={inputClass}
                            />
                        </Field>

                    </div>
                </Card>

                <div className="flex justify-end gap-3">
                    <Link
                        href={isIn ? '/payments-in' : '/payments-out'}
                        className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                    >
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                    >
                        {processing ? 'Saving…' : 'Save Payment'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}

function BalanceHint({ balance }: { balance: number }) {
    if (balance === 0) {
        return <p className="mt-1.5 text-xs text-faint">No balance due</p>;
    }

    return balance > 0 ? (
        <p className="mt-1.5 text-xs font-medium text-success">To collect: {formatCurrency(balance)}</p>
    ) : (
        <p className="mt-1.5 text-xs font-medium text-warn">To pay: {formatCurrency(-balance)}</p>
    );
}
