import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { PlusIcon } from '../../Components/Icons';
import { useCan } from '../../Components/can';
import { ButtonLink, Card, EmptyRow, Paginated, Pagination, PageHeader, SearchBox, Th, filterClass } from '../../Components/ui';

interface UserRow {
    id: number;
    name: string;
    email: string;
    mobile: string | null;
    role: string | null;
    business: string | null;
    is_active: boolean;
    last_login_at: string | null;
    last_login_ago: string | null;
    is_self: boolean;
    can_manage: boolean;
}

interface Props {
    users: Paginated<UserRow>;
    filters: { search: string; status: string | null; role: number | null };
    roles: { id: number; name: string }[];
    showBusiness: boolean;
}

export default function UsersIndex({ users, filters, roles, showBusiness }: Props) {
    const can = useCan();

    const filter = (key: string, value: string) =>
        router.get('/users', { ...filters, [key]: value || undefined }, { preserveState: true, replace: true });

    const toggle = (user: UserRow) => {
        const verb = user.is_active ? 'Deactivate' : 'Activate';
        const note = user.is_active ? ' They will be signed out immediately.' : '';

        if (confirm(`${verb} ${user.name}?${note}`)) {
            router.patch(`/users/${user.id}/toggle`, {}, { preserveScroll: true });
        }
    };

    const cols = showBusiness ? 7 : 6;

    return (
        <AppLayout title="Users" breadcrumb="Users">
            <PageHeader
                title="Users"
                subtitle="People who can sign in to this business"
                actions={
                    can('users.create') && (
                        <ButtonLink href="/users/create">
                            <PlusIcon />
                            Add User
                        </ButtonLink>
                    )
                }
            />

            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
                    <SearchBox url="/users" initial={filters.search ?? ''} params={{ ...filters, search: undefined }} placeholder="Search name, email or mobile" />

                    <select
                        value={filters.role ?? ''}
                        onChange={(e) => filter('role', e.target.value)}
                        className={filterClass}
                        aria-label="Filter by role"
                    >
                        <option value="">All roles</option>
                        {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filters.status ?? ''}
                        onChange={(e) => filter('status', e.target.value)}
                        className={filterClass}
                        aria-label="Filter by status"
                    >
                        <option value="">Any status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>User</Th>
                                <Th>Mobile</Th>
                                <Th>Role</Th>
                                {showBusiness && <Th>Business</Th>}
                                <Th>Last Login</Th>
                                <Th>Status</Th>
                                <Th right>Actions</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.data.length === 0 && <EmptyRow colSpan={cols}>No users found</EmptyRow>}

                            {users.data.map((user) => (
                                <tr key={user.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="px-3 py-2.5">
                                        <p className="text-[13px] font-semibold text-ink">
                                            {user.name}
                                            {user.is_self && (
                                                <span className="ml-2 rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-bold uppercase text-gold-800">
                                                    You
                                                </span>
                                            )}
                                        </p>
                                        <p className="mt-0.5 text-xs text-muted">{user.email}</p>
                                    </td>
                                    <td className="px-3 py-2.5 text-[13px] text-muted">{user.mobile ?? '—'}</td>
                                    <td className="px-3 py-2.5">
                                        <span className="whitespace-nowrap rounded-full bg-cream-100 px-3 py-1 text-xs font-medium text-navy-900">
                                            {user.role ?? 'No role'}
                                        </span>
                                    </td>
                                    {showBusiness && <td className="px-3 py-2.5 text-[13px] text-muted">{user.business ?? '—'}</td>}
                                    <td className="px-3 py-2.5 text-[13px] text-muted" title={user.last_login_at ?? undefined}>
                                        {user.last_login_ago ?? 'Never'}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <StatusBadge active={user.is_active} />
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-[13px]">
                                        <div className="flex justify-end gap-3">
                                            {can('users.edit') && (user.can_manage || user.is_self) && (
                                                <Link href={`/users/${user.id}/edit`} className="font-semibold text-gold-700 hover:text-gold-800">
                                                    Edit
                                                </Link>
                                            )}
                                            {can('users.delete') && user.can_manage && (
                                                <button
                                                    type="button"
                                                    onClick={() => toggle(user)}
                                                    className={`font-semibold ${
                                                        user.is_active ? 'text-danger hover:opacity-80' : 'text-success hover:opacity-80'
                                                    }`}
                                                >
                                                    {user.is_active ? 'Deactivate' : 'Activate'}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Pagination page={users} />
            </Card>
        </AppLayout>
    );
}

export function StatusBadge({ active }: { active: boolean }) {
    return active ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Active
        </span>
    ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-50 px-2.5 py-1 text-xs font-semibold text-danger">
            <span className="h-1.5 w-1.5 rounded-full bg-danger" />
            Inactive
        </span>
    );
}
