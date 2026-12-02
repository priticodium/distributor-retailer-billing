<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    public const EVENTS = [
        'login' => 'Login',
        'login_failed' => 'Failed login',
        'logout' => 'Logout',
        'session_timeout' => 'Session timeout',
        'password_reset_requested' => 'Password reset requested',
        'password_reset' => 'Password reset',
        'password_changed' => 'Password changed',
        'profile_updated' => 'Profile updated',
        'user_created' => 'User created',
        'user_updated' => 'User updated',
        'user_deactivated' => 'User deactivated',
        'user_activated' => 'User activated',
        'role_created' => 'Role created',
        'role_updated' => 'Role updated',
        'role_deleted' => 'Role deleted',
        'permissions_updated' => 'Permissions updated',
        'settings_updated' => 'Settings updated',
        'branch_created' => 'Branch created',
        'branch_updated' => 'Branch updated',
        'warehouse_created' => 'Warehouse created',
        'warehouse_updated' => 'Warehouse updated',
        'company_created' => 'Company created',
        'company_updated' => 'Company updated',
        'product_created' => 'Product created',
        'product_updated' => 'Product updated',
        'product_imported' => 'Products imported',
    ];

    protected $fillable = [
        'business_id',
        'user_id',
        'event',
        'description',
        'subject_type',
        'subject_id',
        'properties',
        'ip_address',
        'user_agent',
    ];

    protected $casts = [
        'properties' => 'array',
        'created_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * Record an event. Defaults to the signed-in user and current request.
     */
    public static function record(
        string $event,
        string $description,
        ?User $user = null,
        ?Model $subject = null,
        array $properties = [],
    ): self {
        $user ??= Auth::user();
        $request = request();

        return static::create([
            'business_id' => $user?->business_id,
            'user_id' => $user?->id,
            'event' => $event,
            'description' => $description,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject?->getKey(),
            'properties' => $properties ?: null,
            'ip_address' => $request?->ip(),
            'user_agent' => $request ? mb_substr((string) $request->userAgent(), 0, 500) : null,
        ]);
    }
}
