import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useCan } from '../../Components/can';
import { PlusIcon, UploadIcon } from '../../Components/Icons';
import { ButtonLink, Card, EmptyRow, Paginated, Pagination, PageHeader, Td, Th, formatCurrency } from '../../Components/ui';

interface Party {
    id: number;
    party_name: string;
    mobile: string | null;
    email: string | null;
    gstin: string | null;
    party_type: string;
    credit_limit: string;
    // opening balance + invoices − payments; positive = to collect
    balance: string;
}

interface Props {
    parties: Paginated<Party>;
}

export default function Index({ parties }: Props) {
    const can = useCan();
    return (
        <AppLayout title="Parties" breadcrumb="Parties">
            <PageHeader
                title="Parties"
                subtitle="Manage your customers and suppliers"
                actions={
                    can('parties.create') && (
                    <>
                        <ButtonLink href="/parties/import" variant="secondary">
                            <UploadIcon />
                            Bulk Upload
                        </ButtonLink>
                        <ButtonLink href="/parties/create">
                            <PlusIcon />
                            Create Party
                        </ButtonLink>
                    </>
                    )
                }
            />

            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>Party Name</Th>
                                <Th>Mobile</Th>
                                <Th>GSTIN</Th>
                                <Th>Type</Th>
                                <Th right>Balance</Th>
                                <Th right>Credit Limit</Th>
                            </tr>
                        </thead>

                        <tbody>
                            {parties.data.length === 0 && (
                                <EmptyRow colSpan={6}>
                                    No parties found.{' '}
                                    <Link href="/parties/create" className="font-medium text-gold-700">
                                        Create one
                                    </Link>{' '}
                                    or{' '}
                                    <Link href="/parties/import" className="font-medium text-gold-700">
                                        upload a CSV
                                    </Link>
                                    .
                                </EmptyRow>
                            )}

                            {parties.data.map((party) => {
                                const balance = Number(party.balance);

                                return (
                                    <tr key={party.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                        <td className="px-3 py-2.5">
                                            <p className="text-[13px] font-medium text-ink">{party.party_name}</p>
                                            {party.email && <p className="mt-1 text-xs text-faint">{party.email}</p>}
                                        </td>
                                        <Td>{party.mobile || '—'}</Td>
                                        <Td>{party.gstin || '—'}</Td>
                                        <td className="px-3 py-2.5">
                                            <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-medium capitalize text-gold-700">
                                                {party.party_type === 'both' ? 'Customer & Supplier' : party.party_type}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-right text-[13px]">
                                            {balance === 0 ? (
                                                <span className="text-faint">{formatCurrency(0)}</span>
                                            ) : (
                                                <>
                                                    <span className="font-semibold text-ink">
                                                        {formatCurrency(Math.abs(balance))}
                                                    </span>
                                                    <span
                                                        className={`ml-2 text-xs font-medium ${
                                                            balance > 0 ? 'text-success' : 'text-warn'
                                                        }`}
                                                    >
                                                        {balance > 0 ? 'To collect' : 'To pay'}
                                                    </span>
                                                </>
                                            )}
                                        </td>
                                        <Td right>{formatCurrency(Number(party.credit_limit))}</Td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <Pagination page={parties} />
            </Card>
        </AppLayout>
    );
}
