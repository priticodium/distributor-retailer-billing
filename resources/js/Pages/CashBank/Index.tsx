import { useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { useCan } from '../../Components/can';
import { BankIcon, PlusIcon } from '../../Components/Icons';
import { Card, EmptyRow, Field, PageHeader, StatCard, Td, Th, formatCurrency, inputClass } from '../../Components/ui';

interface Account {
    id: number;
    name: string;
    type: 'cash' | 'bank';
    bank_name: string | null;
    account_number: string | null;
    ifsc: string | null;
    opening_balance: number;
    balance: number;
}

interface Movement {
    id: number;
    date: string;
    type: 'in' | 'out';
    payment_no: string;
    party_name: string | null;
    account_name: string | null;
    amount: number;
}

interface Props {
    accounts: Account[];
    total: number;
    recent: Movement[];
}

export default function CashBankIndex({ accounts, total, recent }: Props) {
    const can = useCan();
    const [adding, setAdding] = useState(false);

    return (
        <AppLayout title="Cash & Bank" breadcrumb="Cash & Bank">
            <PageHeader
                title="Cash & Bank"
                subtitle="Balances of your cash and bank accounts"
                actions={
                    can('cash_bank.create') && (
                    <button
                        type="button"
                        onClick={() => setAdding((v) => !v)}
                        className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800"
                    >
                        <PlusIcon />
                        Add Bank Account
                    </button>
                    )
                }
            />

            {adding && <AddAccountForm onDone={() => setAdding(false)} />}

            <div className="mb-4">
                <StatCard label="Total Cash + Bank Balance" value={formatCurrency(total)} />
            </div>

            <div className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {accounts.map((account) => (
                    <div key={account.id} className="rounded-lg border border-line bg-white p-4 shadow-sm">
                        <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream-100 text-gold-700">
                                {account.type === 'cash' ? '₹' : <BankIcon />}
                            </span>
                            <div className="min-w-0">
                                <p className="truncate font-semibold text-ink">{account.name}</p>
                                <p className="truncate text-xs text-faint">
                                    {account.type === 'cash'
                                        ? 'Cash in hand'
                                        : [account.bank_name, account.account_number, account.ifsc]
                                              .filter(Boolean)
                                              .join(' · ') || 'Bank account'}
                                </p>
                            </div>
                        </div>
                        <p
                            className={`mt-4 text-xl font-semibold ${
                                account.balance < 0 ? 'text-danger' : 'text-ink'
                            }`}
                        >
                            {formatCurrency(account.balance)}
                        </p>
                        <p className="mt-1 text-xs text-faint">
                            Opening {formatCurrency(account.opening_balance)}
                        </p>
                    </div>
                ))}
            </div>

            <Card title="Recent Money Movements">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Date</Th>
                                <Th>Type</Th>
                                <Th>Payment No</Th>
                                <Th>Party</Th>
                                <Th>Account</Th>
                                <Th right>Amount</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {recent.length === 0 && <EmptyRow colSpan={6}>No payments yet</EmptyRow>}

                            {recent.map((m) => (
                                <tr key={m.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <Td>{m.date}</Td>
                                    <Td>
                                        <span className={m.type === 'in' ? 'font-medium text-success' : 'font-medium text-warn'}>
                                            {m.type === 'in' ? 'Payment In' : 'Payment Out'}
                                        </span>
                                    </Td>
                                    <Td strong>{m.payment_no}</Td>
                                    <Td>{m.party_name ?? '—'}</Td>
                                    <Td>{m.account_name ?? '—'}</Td>
                                    <Td right strong>
                                        {m.type === 'in' ? '+ ' : '− '}
                                        {formatCurrency(m.amount)}
                                    </Td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </AppLayout>
    );
}

function AddAccountForm({ onDone }: { onDone: () => void }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        bank_name: '',
        account_number: '',
        ifsc: '',
        opening_balance: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        post('/cash-bank', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onDone();
            },
        });
    };

    return (
        <div className="mb-4">
            <Card title="New Bank Account">
                <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-5">
                    <Field label="Account Name" required error={errors.name}>
                        <input
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="e.g. HDFC Current"
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Bank Name" error={errors.bank_name}>
                        <input value={data.bank_name} onChange={(e) => setData('bank_name', e.target.value)} className={inputClass} />
                    </Field>
                    <Field label="Account Number" error={errors.account_number}>
                        <input
                            inputMode="numeric"
                            value={data.account_number}
                            onChange={(e) => setData('account_number', e.target.value.replace(/\D/g, ''))}
                            className={inputClass}
                        />
                    </Field>
                    <Field label="IFSC" error={errors.ifsc}>
                        <input
                            value={data.ifsc}
                            onChange={(e) => setData('ifsc', e.target.value.toUpperCase())}
                            maxLength={11}
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Opening Balance (₹)" error={errors.opening_balance}>
                        <input
                            type="number"
                            step="0.01"
                            value={data.opening_balance}
                            onChange={(e) => setData('opening_balance', e.target.value)}
                            placeholder="0.00"
                            className={inputClass}
                        />
                    </Field>
                    <div className="flex justify-end gap-3 md:col-span-2 xl:col-span-5">
                        <button
                            type="button"
                            onClick={onDone}
                            className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                        >
                            {processing ? 'Saving…' : 'Save Account'}
                        </button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
