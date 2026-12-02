<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Permission extends Model
{
    protected $fillable = ['name', 'module', 'action'];

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class);
    }

    /**
     * Every permission name in the catalogue, e.g. ["dashboard.view", ...].
     *
     * @return list<string>
     */
    public static function catalogue(): array
    {
        $names = [];

        foreach (config('permissions.modules') as $module => $definition) {
            foreach ($definition['actions'] as $action) {
                $names[] = "{$module}.{$action}";
            }
        }

        return $names;
    }

    /**
     * Expand patterns like "*" and "sales.*" into permission names.
     *
     * @param  list<string>  $patterns
     * @return list<string>
     */
    public static function expand(array $patterns): array
    {
        $all = self::catalogue();

        return collect($patterns)
            ->flatMap(function (string $pattern) use ($all) {
                if ($pattern === '*') {
                    return $all;
                }

                if (str_ends_with($pattern, '.*')) {
                    $module = substr($pattern, 0, -2);

                    return array_filter($all, fn ($name) => str_starts_with($name, $module.'.'));
                }

                return in_array($pattern, $all, true) ? [$pattern] : [];
            })
            ->unique()
            ->values()
            ->all();
    }
}
