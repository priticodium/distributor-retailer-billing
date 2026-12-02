<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            // Manufacturer or brand the product belongs to (e.g. "Hindustan Unilever").
            $table->string('company', 120)->nullable();
            $table->string('name');
            $table->string('code', 40);
            $table->string('hsn_code', 10)->nullable();
            $table->string('unit', 20)->default('PCS');
            // Selling price per unit.
            $table->decimal('price', 15, 2)->default(0);
            $table->decimal('purchase_price', 15, 2)->nullable();
            $table->decimal('tax_percent', 5, 2)->default(0);
            $table->decimal('stock', 15, 3)->default(0);
            $table->decimal('low_stock_level', 15, 3)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'code']);
            $table->index(['business_id', 'company']);
        });

        Schema::table('invoice_items', function (Blueprint $table) {
            $table->foreignId('product_id')->nullable()->after('invoice_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('invoice_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('product_id');
        });

        Schema::dropIfExists('products');
    }
};
