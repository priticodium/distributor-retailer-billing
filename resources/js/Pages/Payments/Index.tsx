import AppLayout from '../../Layouts/AppLayout';
import { useCan } from '../../Components/can';
import { PlusIcon } from '../../Components/Icons';
import {
    ButtonLink,
    Card,
    EmptyRow,
    Paginated,
    Pagination,
    PageHeader,
    SearchBox,
    StatCard,
    Td,
    Th,
    formatCurrency,
} from '../../Components/ui';

interface PaymentRow {
    id: number;
    payment_no: string;
    payment_date: string;
    party_name: string | null;
    account_name: string | null;
    mode: string;
    amount: number;
}

interface Props {
    type: 'in' | 'out';
    payments: Paginated<PaymentRow>;
    filters: { search: string };
    summary: { count: number; total: number };
}

export const MODE_LABELS: Record<string, string> = {
    cash: 'Cash',
    upi: 'UPI',
    bank_transfer: 'Bank Transfer',
    cheque: 'Cheque',
    card: 'Card',
};

export default function PaymentsIndex({ type, payments, filters, summary }: Props) {
    const can = useCan();
    const isIn = type === 'in';
    const title = isIn ? 'Payment In' : 'Payment Out';

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={isIn ? 'Money received from parties' : 'Money paid to parties'}
                actions={
                    can('payments.create') && (
                    <ButtonLink href={`/payments/create?type=${type}`}>
                        <PlusIcon />
                        {isIn ? 'Record Payment In' : 'Record Payment Out'}
                    </ButtonLink>
                    )
                }
            />

            <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <StatCard
                    label={isIn ? 'Total Received' : 'Total Paid'}
                    value={formatCurrency(summary.total)}
                    tone={isIn ? 'green' : 'amber'}
                />
                <StatCard label="Payments" value={summary.count.toLocaleString('en-IN')} />
            </div>

            <Card>
                <div className="border-b border-line px-4 py-2.5">
                    <SearchBox
                        url={isIn ? '/payments-in' : '/payments-out'}
                        initial={filters.search}
                        placeholder="Search payment no or party"
                    />
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Date</Th>
                                <Th>Payment No</Th>
                                <Th>Party</Th>
                                <Th>Account</Th>
                                <Th>Mode</Th>
                                <Th right>Amount</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {payments.data.length === 0 && (
                                <EmptyRow colSpan={6}>
                                    {filters.search ? 'No payments match your search' : 'No payments yet'}
                                </EmptyRow>
                            )}

                            {payments.data.map((payment) => (
                                <tr key={payment.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <Td>{payment.payment_date}</Td>
                                    <Td strong>{payment.payment_no}</Td>
                                    <Td>{payment.party_name ?? '—'}</Td>
                                    <Td>{payment.account_name ?? '—'}</Td>
                                    <Td>{MODE_LABELS[payment.mode] ?? payment.mode}</Td>
                                    <Td right strong>{formatCurrency(payment.amount)}</Td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Pagination page={payments} />
            </Card>
        </AppLayout>
    );
}
