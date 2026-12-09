<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Role extends Model
{
    public const SUPER_ADMIN = 'super_admin';
    public const BUSINESS_OWNER = 'business_owner';

    protected $fillable = [
        'business_id',
        'name',
        'slug',
        'description',
        'is_system',
        'is_active',
    ];

    protected $casts = [
        'is_system' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * Roles a user may see and assign: built-in roles plus the custom
     * roles of their own business. Super Admin is only offered to
     * Super Admins.
     */
    public function scopeAvailableTo(Builder $query, User $user): Builder
    {
        return $query
            ->where(function (Builder $q) use ($user) {
                $q->where('is_system', true);

                if ($user->isSuperAdmin()) {
                    $q->orWhereNotNull('business_id');
                } else {
                    $q->orWhere('business_id', $user->business_id);
                }
            })
            ->when(! $user->isSuperAdmin(), fn ($q) => $q->where('slug', '!=', self::SUPER_ADMIN));
    }

    /**
     * @return list<string>
     */
    public function permissionNames(): array
    {
        if ($this->slug === self::SUPER_ADMIN && $this->is_system) {
            return Permission::catalogue();
        }

        return $this->relationLoaded('permissions')
            ? $this->permissions->pluck('name')->all()
            : $this->permissions()->pluck('name')->all();
    }

    public static function system(string $slug): ?self
    {
        return static::where('is_system', true)->where('slug', $slug)->first();
    }

    /**
     * Built-in roles are shared by every business, so only a Super Admin
     * may change them. Custom roles can be changed inside their business.
     */
    public function isEditableBy(User $user): bool
    {
        if ($this->slug === self::SUPER_ADMIN) {
            return false; // always has everything
        }

        if ($user->isSuperAdmin()) {
            return true;
        }

        return ! $this->is_system && $this->business_id === $user->business_id;
    }
}
