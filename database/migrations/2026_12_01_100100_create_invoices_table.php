<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();

            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            $table->foreignId('party_id')
                ->constrained('parties')
                ->restrictOnDelete();

            // sales = we bill a customer, purchase = a supplier bills us
            $table->enum('type', ['sales', 'purchase']);

            $table->string('invoice_no', 50);
            $table->date('invoice_date');
            $table->date('due_date')->nullable();

            $table->decimal('subtotal', 15, 2)->default(0);
            $table->decimal('tax_amount', 15, 2)->default(0);
            $table->decimal('discount', 15, 2)->default(0);
            $table->decimal('total', 15, 2)->default(0);

            $table->text('notes')->nullable();

            $table->timestamps();

            $table->unique(['user_id', 'type', 'invoice_no']);
            $table->index(['user_id', 'type', 'invoice_date']);
        });

        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();

            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->cascadeOnDelete();

            $table->string('item_name');
            $table->string('hsn_code', 10)->nullable();

            $table->decimal('quantity', 12, 3);
            $table->string('unit', 20)->nullable();
            $table->decimal('rate', 15, 2);
            $table->decimal('tax_percent', 5, 2)->default(0);

            // quantity * rate, before tax
            $table->decimal('amount', 15, 2);
            $table->decimal('tax_amount', 15, 2)->default(0);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
        Schema::dropIfExists('invoices');
    }
};
