<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoice_items', function (Blueprint $table) {
            // Trade discount on the line, taken off before GST.
            $table->decimal('discount_percent', 5, 2)->default(0)->after('rate');
            $table->decimal('discount_amount', 15, 2)->default(0)->after('discount_percent');
        });

        Schema::table('invoices', function (Blueprint $table) {
            // Sum of line discounts (already inside subtotal).
            $table->decimal('item_discount', 15, 2)->default(0)->after('igst');
            // Bill discount as entered: a rupee amount or a percent of the bill.
            $table->string('discount_type', 10)->default('amount')->after('item_discount');
            $table->decimal('discount_value', 15, 2)->default(0)->after('discount_type');
        });

        // Existing bill discounts were rupee amounts.
        DB::table('invoices')->update(['discount_value' => DB::raw('discount')]);
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['item_discount', 'discount_type', 'discount_value']);
        });

        Schema::table('invoice_items', function (Blueprint $table) {
            $table->dropColumn(['discount_percent', 'discount_amount']);
        });
    }
};
