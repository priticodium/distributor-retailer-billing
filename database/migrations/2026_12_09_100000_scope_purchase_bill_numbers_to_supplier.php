<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Purchase bill numbers are the supplier's own numbers, so two suppliers can
 * both send bill "1". Sales numbers come from our own series and must stay
 * unique across the business.
 *
 * Neither MySQL nor sqlite can express "include party_id only for purchases"
 * in a plain composite index, so a virtual column holds the supplier for
 * purchases and 0 for sales, and the unique index uses that.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->unsignedBigInteger('number_scope')
                ->virtualAs("CASE WHEN type = 'purchase' THEN party_id ELSE 0 END")
                ->after('invoice_no');
        });

        // Add the new index before dropping the old one: on MySQL the
        // business_id foreign key needs an index starting with business_id.
        Schema::table('invoices', function (Blueprint $table) {
            $table->unique(['business_id', 'type', 'number_scope', 'invoice_no']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'type', 'invoice_no']);
        });
    }

    public function down(): void
    {
        // Fails if two suppliers' bills now share a number; rename one first.
        Schema::table('invoices', function (Blueprint $table) {
            $table->unique(['business_id', 'type', 'invoice_no']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['business_id', 'type', 'number_scope', 'invoice_no']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn('number_scope');
        });
    }
};
