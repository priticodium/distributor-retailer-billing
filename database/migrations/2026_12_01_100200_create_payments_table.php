<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();

            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            $table->foreignId('party_id')
                ->constrained('parties')
                ->restrictOnDelete();

            $table->foreignId('bank_account_id')
                ->constrained('bank_accounts')
                ->restrictOnDelete();

            // in = received from a party, out = paid to a party
            $table->enum('type', ['in', 'out']);

            $table->string('payment_no', 50);
            $table->date('payment_date');
            $table->decimal('amount', 15, 2);

            $table->enum('mode', ['cash', 'upi', 'bank_transfer', 'cheque', 'card'])
                ->default('cash');
            $table->string('reference', 100)->nullable();
            $table->text('notes')->nullable();

            $table->timestamps();

            $table->unique(['user_id', 'type', 'payment_no']);
            $table->index(['user_id', 'type', 'payment_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
