<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const DATA_TABLES = ['parties', 'bank_accounts', 'invoices', 'payments'];

    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('mobile', 20)->nullable();
            $table->string('gstin', 15)->nullable();
            $table->text('address')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('business_id')->nullable()->after('id')
                ->constrained('businesses')->nullOnDelete();
            $table->string('mobile', 20)->nullable()->unique()->after('email');
            $table->timestamp('last_login_at')->nullable();
            $table->string('last_login_ip', 45)->nullable();
            $table->timestamp('password_changed_at')->nullable();
            $table->foreignId('created_by')->nullable()
                ->constrained('users')->nullOnDelete();
        });

        // Roles become either built-in (business_id null, is_system) or
        // custom roles that belong to one business.
        Schema::table('roles', function (Blueprint $table) {
            $table->dropUnique(['slug']);
        });

        Schema::table('roles', function (Blueprint $table) {
            $table->foreignId('business_id')->nullable()->after('id')
                ->constrained('businesses')->cascadeOnDelete();
            $table->string('description')->nullable()->after('slug');
            $table->boolean('is_system')->default(false)->after('description');
            $table->unique(['business_id', 'slug']);
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique(); // e.g. "sales.approve"
            $table->string('module', 50);
            $table->string('action', 30);
            $table->timestamps();
        });

        Schema::create('permission_role', function (Blueprint $table) {
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->primary(['role_id', 'permission_id']);
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->nullable()->constrained('businesses')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('event', 50);
            $table->string('description');
            $table->nullableMorphs('subject');
            $table->json('properties')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['business_id', 'created_at']);
            $table->index(['user_id', 'created_at']);
            $table->index('event');
        });

        // Business data is shared by everyone in the business, not owned
        // by the single user who created it.
        foreach (self::DATA_TABLES as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->foreignId('business_id')->nullable()->after('id')
                    ->constrained('businesses')->cascadeOnDelete();
                $table->index('business_id');
            });
        }

        $this->backfillBusinesses();

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'type', 'invoice_no']);
            $table->unique(['business_id', 'type', 'invoice_no']);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'type', 'payment_no']);
            $table->unique(['business_id', 'type', 'payment_no']);
        });
    }

    /**
     * Give every existing user a business of their own and move their
     * records into it, so nothing is lost when switching to per-business data.
     */
    private function backfillBusinesses(): void
    {
        foreach (DB::table('users')->whereNull('business_id')->get() as $user) {
            $businessId = DB::table('businesses')->insertGetId([
                'name' => $user->name,
                'email' => $user->email,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('users')->where('id', $user->id)->update(['business_id' => $businessId]);
        }

        foreach (self::DATA_TABLES as $name) {
            DB::table($name)->update([
                'business_id' => DB::raw(
                    "(SELECT users.business_id FROM users WHERE users.id = {$name}.user_id)"
                ),
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'type', 'payment_no']);
            $table->unique(['user_id', 'type', 'payment_no']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'type', 'invoice_no']);
            $table->unique(['user_id', 'type', 'invoice_no']);
        });

        foreach (array_reverse(self::DATA_TABLES) as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropConstrainedForeignId('business_id');
            });
        }

        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('permission_role');
        Schema::dropIfExists('permissions');

        Schema::table('roles', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'slug']);
            $table->dropConstrainedForeignId('business_id');
            $table->dropColumn(['description', 'is_system']);
            $table->unique('slug');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by');
            $table->dropConstrainedForeignId('business_id');
            $table->dropUnique(['mobile']);
            $table->dropColumn(['mobile', 'last_login_at', 'last_login_ip', 'password_changed_at']);
        });

        Schema::dropIfExists('businesses');
    }
};
