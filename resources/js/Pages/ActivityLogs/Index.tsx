import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useCan } from '../../Components/can';
import { Card, EmptyRow, Paginated, Pagination, PageHeader, SearchBox, Th, filterClass } from '../../Components/ui';

interface LogRow {
    id: number;
    at: string;
    event: string;
    event_label: string;
    description: string;
    user: string | null;
    business: string | null;
    ip: string | null;
    device: string;
}

interface Filters {
    search?: string;
    event?: string;
    user?: string;
    from?: string;
    to?: string;
}

interface Props {
    logs: Paginated<LogRow>;
    filters: Filters;
    events: Record<string, string>;
    users: { id: number; name: string }[];
    showBusiness: boolean;
}

const tone = (event: string) => {
    if (['login_failed', 'user_deactivated', 'session_timeout', 'role_deleted'].includes(event)) return 'bg-danger-50 text-danger';
    if (event.startsWith('login') || event === 'logout') return 'bg-cream-100 text-navy-900';
    if (event.includes('password')) return 'bg-gold-200 text-gold-800';
    return 'bg-success-50 text-success';
};

export default function ActivityLogsIndex({ logs, filters, events, users, showBusiness }: Props) {
    const can = useCan();

    const filter = (key: keyof Filters, value: string) =>
        router.get('/activity-logs', { ...filters, [key]: value || undefined }, { preserveState: true, replace: true });

    const query = new URLSearchParams(
        Object.entries(filters).filter(([, v]) => v) as [string, string][]
    ).toString();

    const cols = showBusiness ? 6 : 5;

    return (
        <AppLayout title="Activity Logs" breadcrumb="Activity Logs">
            <PageHeader
                title="Activity Logs"
                subtitle="Sign-ins, user changes and permission changes"
                actions={
                    can('activity_logs.export') && (
                        <a
                            href={`/activity-logs/export${query ? `?${query}` : ''}`}
                            className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-cream-50"
                        >
                            Export CSV
                        </a>
                    )
                }
            />

            <Card>
                <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
                    <SearchBox
                        url="/activity-logs"
                        initial={filters.search ?? ''}
                        params={{ ...filters, search: undefined }}
                        placeholder="Search description or IP"
                    />
                    <select value={filters.event ?? ''} onChange={(e) => filter('event', e.target.value)} className={filterClass} aria-label="Event">
                        <option value="">All events</option>
                        {Object.entries(events).map(([key, name]) => (
                            <option key={key} value={key}>
                                {name}
                            </option>
                        ))}
                    </select>
                    <select value={filters.user ?? ''} onChange={(e) => filter('user', e.target.value)} className={filterClass} aria-label="User">
                        <option value="">All users</option>
                        {users.map((u) => (
                            <option key={u.id} value={u.id}>
                                {u.name}
                            </option>
                        ))}
                    </select>
                    <input type="date" value={filters.from ?? ''} onChange={(e) => filter('from', e.target.value)} className={filterClass} aria-label="From date" />
                    <span className="text-[13px] text-faint">to</span>
                    <input type="date" value={filters.to ?? ''} onChange={(e) => filter('to', e.target.value)} className={filterClass} aria-label="To date" />
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[960px]">
                        <thead>
                            <tr className="border-b border-line bg-cream-50">
                                <Th>When</Th>
                                <Th>Event</Th>
                                <Th>Description</Th>
                                <Th>User</Th>
                                {showBusiness && <Th>Business</Th>}
                                <Th>IP / Device</Th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.data.length === 0 && <EmptyRow colSpan={cols}>No activity matches these filters</EmptyRow>}
                            {logs.data.map((log) => (
                                <tr key={log.id} className="border-b border-line-soft last:border-0 hover:bg-cream-50">
                                    <td className="whitespace-nowrap px-4 py-3 text-[13px] text-muted">{log.at}</td>
                                    <td className="px-4 py-3">
                                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone(log.event)}`}>
                                            {log.event_label}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-[13px] text-ink">{log.description}</td>
                                    <td className="px-4 py-3 text-[13px] text-ink-soft">{log.user ?? '—'}</td>
                                    {showBusiness && <td className="px-4 py-3 text-[13px] text-muted">{log.business ?? '—'}</td>}
                                    <td className="px-4 py-3 text-xs text-muted">
                                        <p>{log.ip ?? '—'}</p>
                                        <p className="text-faint">{log.device}</p>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Pagination page={logs} />
            </Card>
        </AppLayout>
    );
}
