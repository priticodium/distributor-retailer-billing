<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use App\Support\Csv;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();

        $logs = $this->query($request)
            ->with(['user:id,name', 'business:id,name'])
            ->paginate(30)
            ->withQueryString()
            ->through(fn (ActivityLog $log) => [
                'id' => $log->id,
                'at' => $log->created_at->format('d M Y, h:i:s A'),
                'event' => $log->event,
                'event_label' => ActivityLog::EVENTS[$log->event] ?? $log->event,
                'description' => $log->description,
                'user' => $log->user?->name,
                'business' => $log->business?->name,
                'ip' => $log->ip_address,
                'device' => UserController::device($log->user_agent),
            ]);

        return Inertia::render('ActivityLogs/Index', [
            'logs' => $logs,
            'filters' => $request->only(['search', 'event', 'user', 'from', 'to']),
            'events' => ActivityLog::EVENTS,
            'users' => User::query()
                ->when(! $actor->isSuperAdmin(), fn ($q) => $q->where('business_id', $actor->business_id))
                ->orderBy('name')
                ->get(['id', 'name']),
            'showBusiness' => $actor->isSuperAdmin(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $query = $this->query($request)->with(['user:id,name', 'business:id,name']);

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Date & time', 'Event', 'Description', 'User', 'Business', 'IP address', 'Device']);

            $query->chunk(500, function ($logs) use ($out) {
                foreach ($logs as $log) {
                    fputcsv($out, Csv::row([
                        $log->created_at->format('Y-m-d H:i:s'),
                        ActivityLog::EVENTS[$log->event] ?? $log->event,
                        $log->description,
                        $log->user?->name,
                        $log->business?->name,
                        $log->ip_address,
                        UserController::device($log->user_agent),
                    ]));
                }
            });

            fclose($out);
        }, 'activity-logs-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    private function query(Request $request): Builder
    {
        $actor = $request->user();
        $search = trim((string) $request->query('search', ''));

        return ActivityLog::query()
            // Each business sees only its own activity; Super Admin sees all.
            ->when(! $actor->isSuperAdmin(), fn ($q) => $q->where('business_id', $actor->business_id))
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->where('description', 'like', "%{$search}%")
                ->orWhere('ip_address', 'like', "%{$search}%")))
            ->when($request->filled('event'), fn ($q) => $q->where('event', $request->query('event')))
            ->when($request->integer('user'), fn ($q) => $q->where('user_id', $request->integer('user')))
            // Malformed dates are ignored rather than a 500.
            ->when($this->date($request, 'from'), fn ($q, $from) => $q->whereDate('created_at', '>=', $from))
            ->when($this->date($request, 'to'), fn ($q, $to) => $q->whereDate('created_at', '<=', $to))
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    /** A Y-m-d query value, or null when missing or malformed. */
    private function date(Request $request, string $key): ?string
    {
        $value = $request->query($key);

        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }

        [$y, $m, $d] = array_map('intval', explode('-', $value));

        return checkdate($m, $d, $y) ? $value : null;
    }
}
