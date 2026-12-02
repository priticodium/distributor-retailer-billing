<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('businesses', function (Blueprint $table) {
            // Profile
            $table->string('legal_name')->nullable()->after('name');
            $table->string('logo_path')->nullable()->after('legal_name');
            $table->string('pan', 10)->nullable()->after('gstin');
            $table->string('city', 100)->nullable()->after('address');
            $table->string('state_code', 2)->nullable()->after('city');
            $table->string('pincode', 6)->nullable()->after('state_code');
            $table->string('website')->nullable();

            // GST
            $table->boolean('gst_registered')->default(true);
            $table->string('gst_scheme', 20)->default('regular');
            $table->decimal('default_tax_rate', 5, 2)->default(18);
            $table->string('price_mode', 10)->default('exclusive'); // exclusive | inclusive

            // Financial year
            $table->unsignedTinyInteger('fy_start_month')->default(4);
            $table->date('books_start_date')->nullable();
            $table->date('lock_date')->nullable(); // no entries on or before

            // Invoice
            $table->unsignedSmallInteger('default_due_days')->default(0);
            $table->text('invoice_terms')->nullable();
            $table->string('invoice_footer', 500)->nullable();
            $table->string('signatory_label', 100)->default('Authorised Signatory');
            $table->boolean('show_bank_on_invoice')->default(true);

            // Payment
            $table->json('payment_modes')->nullable();
            $table->string('default_payment_mode', 20)->default('cash');
            $table->foreignId('default_bank_account_id')->nullable()
                ->constrained('bank_accounts')->nullOnDelete();
            $table->foreignId('invoice_bank_account_id')->nullable()
                ->constrained('bank_accounts')->nullOnDelete();
            $table->string('upi_id', 100)->nullable();
        });

        Schema::create('document_series', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->string('document', 20); // sales | purchase | payment_in | payment_out
            $table->string('prefix', 20);
            $table->string('separator', 1)->default('/');
            $table->boolean('include_year')->default(true); // and restart each year
            $table->unsignedTinyInteger('padding')->default(0);
            $table->unsignedInteger('start_number')->default(1);
            $table->timestamps();

            $table->unique(['business_id', 'document']);
        });

        Schema::create('branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('code', 20)->nullable();
            $table->string('gstin', 15)->nullable();
            $table->text('address')->nullable();
            $table->string('city', 100)->nullable();
            $table->string('state_code', 2)->nullable();
            $table->string('pincode', 6)->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('email')->nullable();
            $table->boolean('is_default')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'name']);
        });

        Schema::create('warehouses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('code', 20)->nullable();
            $table->text('address')->nullable();
            $table->string('city', 100)->nullable();
            $table->string('state_code', 2)->nullable();
            $table->string('pincode', 6)->nullable();
            $table->string('contact_person')->nullable();
            $table->string('phone', 20)->nullable();
            $table->boolean('is_default')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'name']);
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('business_id')
                ->constrained()->nullOnDelete();
            $table->foreignId('warehouse_id')->nullable()->after('branch_id')
                ->constrained()->nullOnDelete();
            $table->string('price_mode', 10)->default('exclusive')->after('due_date');
            $table->string('place_of_supply', 2)->nullable()->after('price_mode');
            $table->decimal('cgst', 15, 2)->default(0)->after('tax_amount');
            $table->decimal('sgst', 15, 2)->default(0)->after('cgst');
            $table->decimal('igst', 15, 2)->default(0)->after('sgst');
            // Seller details as they were when the invoice was issued.
            $table->json('seller')->nullable();
            $table->text('terms')->nullable();
            $table->string('footer', 500)->nullable();
        });

        // Every business starts with a main branch and warehouse, and the
        // numbering series it has always used.
        $now = now();
        foreach (DB::table('businesses')->get() as $business) {
            $branchId = DB::table('branches')->insertGetId([
                'business_id' => $business->id, 'name' => 'Head Office', 'code' => 'HO',
                'gstin' => $business->gstin, 'address' => $business->address,
                'phone' => $business->mobile, 'email' => $business->email,
                'is_default' => true, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
            ]);
            DB::table('warehouses')->insert([
                'business_id' => $business->id, 'branch_id' => $branchId, 'name' => 'Main Warehouse',
                'code' => 'MAIN', 'is_default' => true, 'is_active' => true,
                'created_at' => $now, 'updated_at' => $now,
            ]);
            foreach (['sales' => 'SL', 'purchase' => 'PU', 'payment_in' => 'PI', 'payment_out' => 'PO'] as $doc => $prefix) {
                DB::table('document_series')->insert([
                    'business_id' => $business->id, 'document' => $doc, 'prefix' => $prefix,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
            DB::table('invoices')->where('business_id', $business->id)->update(['branch_id' => $branchId]);
        }
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_id');
            $table->dropConstrainedForeignId('warehouse_id');
            $table->dropColumn(['price_mode', 'place_of_supply', 'cgst', 'sgst', 'igst', 'seller', 'terms', 'footer']);
        });

        Schema::dropIfExists('warehouses');
        Schema::dropIfExists('branches');
        Schema::dropIfExists('document_series');

        Schema::table('businesses', function (Blueprint $table) {
            $table->dropConstrainedForeignId('default_bank_account_id');
            $table->dropConstrainedForeignId('invoice_bank_account_id');
            $table->dropColumn([
                'legal_name', 'logo_path', 'pan', 'city', 'state_code', 'pincode', 'website',
                'gst_registered', 'gst_scheme', 'default_tax_rate', 'price_mode',
                'fy_start_month', 'books_start_date', 'lock_date',
                'default_due_days', 'invoice_terms', 'invoice_footer', 'signatory_label', 'show_bank_on_invoice',
                'payment_modes', 'default_payment_mode', 'upi_id',
            ]);
        });
    }
};
