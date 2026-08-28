<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('parties', function (Blueprint $table) {
            $table->id();

            // Logged-in user / distributor
            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            // Basic details
            $table->string('party_name');
            $table->string('mobile', 20)->nullable();
            $table->string('email')->nullable();

            // Tax details
            $table->string('gstin', 15)->nullable();
            $table->string('pan_number', 10)->nullable();

            // Party classification
            $table->enum('party_type', [
                'customer',
                'supplier',
                'both',
            ])->default('customer');

            $table->string('party_category')->nullable();

            // Opening balance
            $table->decimal('opening_balance', 15, 2)
                ->default(0);

            $table->enum('opening_balance_type', [
                'to_collect',
                'to_pay',
            ])->default('to_collect');

            // Address
            $table->text('billing_address')->nullable();
            $table->text('shipping_address')->nullable();

            // Credit details
            $table->unsignedInteger('credit_period')
                ->default(0);

            $table->decimal('credit_limit', 15, 2)
                ->default(0);

            // Status
            $table->boolean('is_active')
                ->default(true);

            $table->timestamps();

            $table->index('party_name');
            $table->index('mobile');
            $table->index('gstin');
            $table->index('pan_number');
            $table->index('party_type');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('parties');
    }
};