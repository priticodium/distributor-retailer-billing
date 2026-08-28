<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')
                ->nullable()
                ->after('id')
                ->constrained('roles')
                ->nullOnDelete();

            $table->foreignId('distributor_id')
                ->nullable()
                ->after('role_id')
                ->constrained('distributors')
                ->nullOnDelete();

            $table->foreignId('retailer_id')
                ->nullable()
                ->after('distributor_id')
                ->constrained('retailers')
                ->nullOnDelete();

            $table->boolean('is_active')
                ->default(true)
                ->after('password');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropForeign(['distributor_id']);
            $table->dropForeign(['retailer_id']);

            $table->dropColumn([
                'role_id',
                'distributor_id',
                'retailer_id',
                'is_active',
            ]);
        });
    }
};