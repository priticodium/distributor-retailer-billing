<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'business_id',
        'name',
        'email',
        'mobile',
        'password',
        'role_id',
        'distributor_id',
        'retailer_id',
        'is_active',
        'last_login_at',
        'last_login_ip',
        'password_changed_at',
        'created_by',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    /** Permission names, loaded once per request. */
    private ?array $permissionCache = null;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password_changed_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function distributor(): BelongsTo
    {
        return $this->belongsTo(Distributor::class);
    }

    public function retailer(): BelongsTo
    {
        return $this->belongsTo(Retailer::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role?->slug === Role::SUPER_ADMIN && $this->role->is_system;
    }

    public function isOwner(): bool
    {
        return $this->role?->slug === Role::BUSINESS_OWNER && $this->role->is_system;
    }

    /**
     * @return list<string>
     */
    public function permissionNames(): array
    {
        if ($this->permissionCache !== null) {
            return $this->permissionCache;
        }

        if ($this->isSuperAdmin()) {
            return $this->permissionCache = Permission::catalogue();
        }

        if (! $this->role || ! $this->role->is_active) {
            return $this->permissionCache = [];
        }

        return $this->permissionCache = $this->role->permissions()->pluck('name')->all();
    }

    public function hasPermission(string $permission): bool
    {
        return $this->is_active && in_array($permission, $this->permissionNames(), true);
    }

    /**
     * Whether this user may manage (edit, deactivate, reset) another user.
     */
    public function canManage(User $other): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        if ($other->business_id !== $this->business_id || $other->isSuperAdmin()) {
            return false;
        }

        // Only an owner can manage another owner.
        if ($other->isOwner()) {
            return $this->isOwner();
        }

        // Nobody may manage (and so reset the password of) an account
        // with access they don't have themselves.
        return ! $other->role || $this->canAssignRole($other->role);
    }

    /**
     * Of the given permissions, those this user may not hand out to a
     * role or a user. Owners and Super Admins may hand out anything;
     * everyone else only what they hold themselves.
     *
     * @param  list<string>  $permissions
     * @return list<string>
     */
    public function ungrantablePermissions(array $permissions): array
    {
        if ($this->isSuperAdmin() || $this->isOwner()) {
            return [];
        }

        return array_values(array_diff($permissions, $this->permissionNames()));
    }

    /**
     * Whether this user may give someone the role: only when every
     * permission of the role is one they hold themselves.
     */
    public function canAssignRole(Role $role): bool
    {
        return $this->ungrantablePermissions($role->permissionNames()) === [];
    }

    /**
     * Find an active-or-not user by email or mobile number.
     */
    public static function findByLogin(string $login): ?self
    {
        $login = trim($login);

        if (filter_var($login, FILTER_VALIDATE_EMAIL)) {
            return static::where('email', mb_strtolower($login))->first();
        }

        $digits = preg_replace('/\D/', '', $login);

        return $digits === '' ? null : static::where('mobile', $digits)->first();
    }

    /**
     * The login normalised the way findByLogin() matches it (lowercased
     * email, or the mobile's digits), for the sign-in lockout.
     */
    public static function throttleKey(string $login): string
    {
        $login = trim($login);

        if (filter_var($login, FILTER_VALIDATE_EMAIL)) {
            return mb_strtolower($login);
        }

        return static::normaliseMobile($login) ?? mb_strtolower($login);
    }

    /**
     * Mobile numbers are stored as digits only, so "+91 98765-43210"
     * and "919876543210" match the same account.
     */
    public static function normaliseMobile(?string $mobile): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $mobile);

        return $digits === '' ? null : $digits;
    }
}
