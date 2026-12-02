import { Link } from '@inertiajs/react';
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

interface InvoiceRow {
    id: number;
    invoice_no: string;
    invoice_date: string;
    due_date: string | null;
    party_name: string | null;
    branch: string | null;
    total: number;
}

interface Props {
    type: 'sales' | 'purchase';
    invoices: Paginated<InvoiceRow>;
    filters: { search: string };
    summary: { count: number; total: number };
    showBranch: boolean;
}

export default function InvoicesIndex({ type, invoices, filters, summary, showBranch }: Props) {
    const can = useCan();
    const isSales = type === 'sales';
    const title = isSales ? 'Sales Invoices' : 'Purchase Invoices';
    const url = isSales ? '/sales' : '/purchases';

    return (
        <AppLayout title={title} breadcrumb={title}>
            <PageHeader
                title={title}
                subtitle={isSales ? 'Invoices you have billed to customers' : 'Bills received from suppliers'}
                actions={
                    can(isSales ? 'sales.create' : 'purchases.create') && (
                    <ButtonLink href={`/invoices/create?type=${type}`}>
                        <PlusIcon />
                        {isSales ? 'Create Sales Invoice' : 'Create Purchase Invoice'}
                    </ButtonLink>
                    )
                }
            />

            <div className="mb-4 grid gap-4 sm:grid-cols-2">
                <StatCard
                    label={isSales ? 'Total Sales' : 'Total Purchases'}
                    value={formatCurrency(summary.total)}
                    tone={isSales ? 'green' : 'amber'}
                />
                <StatCard label="Invoices" value={summary.count.toLocaleString('en-IN')} />
            </div>

            <Card>
                <div className="border-b border-line px-4 py-2.5">
                    <SearchBox url={url} initial={filters.search} placeholder="Search invoice no or party" />
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Date</Th>
                                <Th>Invoice No</Th>
                                <Th>Party</Th>
                                {showBranch && <Th>Branch</Th>}
                                <Th>Due Date</Th>
                                <Th right>Amount</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.data.length === 0 && (
                                <EmptyRow colSpan={showBranch ? 6 : 5}>
                                    {filters.search ? 'No invoices match your search' : 'No invoices yet'}
                                </EmptyRow>
                            )}

                            {invoices.data.map((invoice) => (
                                <tr key={invoice.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <Td>{invoice.invoice_date}</Td>
                                    <td className="px-3 py-2.5 text-[13px]">
                                        <Link href={`/invoices/${invoice.id}`} className="font-semibold text-gold-700 hover:text-gold-800">
                                            {invoice.invoice_no}
                                        </Link>
                                    </td>
                                    <Td>{invoice.party_name ?? '—'}</Td>
                                    {showBranch && <Td>{invoice.branch ?? '—'}</Td>}
                                    <Td>{invoice.due_date ?? '—'}</Td>
                                    <Td right strong>{formatCurrency(invoice.total)}</Td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Pagination page={invoices} />
            </Card>
        </AppLayout>
    );
}
