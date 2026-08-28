import { Head, Link } from '@inertiajs/react';

interface Party {
    id: number;
    party_name: string;
    mobile: string | null;
    email: string | null;
    gstin: string | null;
    party_type: string;
    opening_balance: string;
    opening_balance_type: string;
    credit_limit: string;
}

interface PartyPagination {
    data: Party[];
    current_page: number;
    last_page: number;
    total: number;
}

interface Props {
    parties: PartyPagination;
}

export default function Index({ parties }: Props) {
    return (
        <>
            <Head title="Parties" />

            <div className="min-h-screen bg-[#F5F7FA]">

                <div className="border-b border-[#E2E8F0] bg-white px-6 py-4">

                    <div className="flex items-center justify-between">

                        <div>
                            <h1 className="text-xl font-semibold text-[#334155]">
                                Parties
                            </h1>

                            <p className="mt-1 text-sm text-[#94A3B8]">
                                Manage your customers and suppliers
                            </p>
                        </div>

                        <Link
                            href="/parties/create"
                            className="
                                rounded-lg
                                bg-[#527D8A]
                                px-5 py-2.5
                                text-sm font-semibold
                                text-white
                                transition
                                hover:bg-[#456B77]
                            "
                        >
                            + Create Party
                        </Link>

                    </div>

                </div>

                <div className="p-6">

                    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm">

                        <div className="overflow-x-auto">

                            <table className="w-full">

                                <thead>

                                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">

                                        <th className="px-5 py-3 text-left text-xs font-semibold text-[#64748B]">
                                            PARTY NAME
                                        </th>

                                        <th className="px-5 py-3 text-left text-xs font-semibold text-[#64748B]">
                                            MOBILE
                                        </th>

                                        <th className="px-5 py-3 text-left text-xs font-semibold text-[#64748B]">
                                            GSTIN
                                        </th>

                                        <th className="px-5 py-3 text-left text-xs font-semibold text-[#64748B]">
                                            TYPE
                                        </th>

                                        <th className="px-5 py-3 text-right text-xs font-semibold text-[#64748B]">
                                            BALANCE
                                        </th>

                                        <th className="px-5 py-3 text-right text-xs font-semibold text-[#64748B]">
                                            CREDIT LIMIT
                                        </th>

                                    </tr>

                                </thead>

                                <tbody>

                                    {parties.data.length > 0 ? (
                                        parties.data.map((party) => (
                                            <tr
                                                key={party.id}
                                                className="border-b border-[#EEF2F6] transition hover:bg-[#F8FAFC]"
                                            >

                                                <td className="px-5 py-4">

                                                    <p className="font-medium text-[#334155]">
                                                        {party.party_name}
                                                    </p>

                                                    {party.email && (
                                                        <p className="mt-1 text-xs text-[#94A3B8]">
                                                            {party.email}
                                                        </p>
                                                    )}

                                                </td>

                                                <td className="px-5 py-4 text-sm text-[#64748B]">
                                                    {party.mobile || '-'}
                                                </td>

                                                <td className="px-5 py-4 text-sm text-[#64748B]">
                                                    {party.gstin || '-'}
                                                </td>

                                                <td className="px-5 py-4">

                                                    <span className="
                                                        rounded-full
                                                        bg-[#EEF3F5]
                                                        px-3 py-1
                                                        text-xs
                                                        font-medium
                                                        capitalize
                                                        text-[#527D8A]
                                                    ">
                                                        {party.party_type}
                                                    </span>

                                                </td>

                                                <td className="px-5 py-4 text-right text-sm font-medium text-[#334155]">
                                                    ₹ {Number(party.opening_balance).toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                    })}
                                                </td>

                                                <td className="px-5 py-4 text-right text-sm text-[#64748B]">
                                                    ₹ {Number(party.credit_limit).toLocaleString('en-IN', {
                                                        minimumFractionDigits: 2,
                                                    })}
                                                </td>

                                            </tr>
                                        ))
                                    ) : (
                                        <tr>

                                            <td
                                                colSpan={6}
                                                className="px-5 py-16 text-center"
                                            >

                                                <p className="text-sm font-medium text-[#64748B]">
                                                    No parties found
                                                </p>

                                                <Link
                                                    href="/parties/create"
                                                    className="mt-3 inline-block text-sm font-medium text-[#527D8A]"
                                                >
                                                    Create your first party
                                                </Link>

                                            </td>

                                        </tr>
                                    )}

                                </tbody>

                            </table>

                        </div>

                    </div>

                </div>

            </div>
        </>
    );
}