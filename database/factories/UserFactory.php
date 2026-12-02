<?php

namespace Database\Factories;

use App\Models\Business;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
    /**
     * Give the user a business and one of the built-in roles. Seeds the
     * role/permission catalogue on first use.
     */
    public function withRole(string $slug = Role::BUSINESS_OWNER, ?Business $business = null): static
    {
        return $this->state(function (array $attributes) use ($slug, $business) {
            if (! Role::where('is_system', true)->exists()) {
                (new RoleSeeder)->run();
            }

            return [
                'business_id' => ($business ?? Business::create(['name' => fake()->company()]))->id,
                'role_id' => Role::system($slug)->id,
                'is_active' => true,
            ];
        });
    }

    public function superAdmin(): static
    {
        return $this->withRole(Role::SUPER_ADMIN);
    }
}
