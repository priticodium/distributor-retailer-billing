<?php

namespace App\Http\Controllers\Concerns;

use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Model;

trait LogsChanges
{
    /**
     * Save $model and write an activity log entry listing each changed
     * field with its old and new value. Returns the changed field names.
     *
     * @return string[]
     */
    protected function saveAndLog(Model $model, string $event, string $what, ?Model $subject = null): array
    {
        $changes = [];

        foreach ($model->getDirty() as $field => $new) {
            $changes[$field] = ['from' => $model->getOriginal($field), 'to' => $model->getAttribute($field)];
        }

        $model->save();

        if ($changes) {
            ActivityLog::record(
                $event,
                "{$what} (".implode(', ', array_keys($changes)).')',
                null,
                $subject ?? $model,
                ['changes' => $changes],
            );
        }

        return array_keys($changes);
    }
}
