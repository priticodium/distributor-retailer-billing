<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        // Company master: the manufacturers / brands products come from.
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('code', 20);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'code']);
            $table->unique(['business_id', 'name']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('company_id')->nullable()->after('business_id')->constrained()->nullOnDelete();
        });

        // Turn the free-text company names already on products into company records.
        $names = DB::table('products')->whereNotNull('company')->select('business_id', 'company')->distinct()->get();
        foreach ($names as $row) {
            $base = Str::upper(Str::substr(preg_replace('/[^A-Za-z0-9]/', '', $row->company), 0, 6)) ?: 'CO';
            $code = $base;
            for ($n = 2; DB::table('companies')->where('business_id', $row->business_id)->where('code', $code)->exists(); $n++) {
                $code = $base.$n;
            }

            $id = DB::table('companies')->insertGetId([
                'business_id' => $row->business_id,
                'name' => $row->company,
                'code' => $code,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('products')->where('business_id', $row->business_id)->where('company', $row->company)->update(['company_id' => $id]);
        }

        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['business_id', 'company']);
            $table->dropColumn('company');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('company', 120)->nullable()->after('business_id');
            $table->index(['business_id', 'company']);
        });

        foreach (DB::table('companies')->get() as $company) {
            DB::table('products')->where('company_id', $company->id)->update(['company' => $company->name]);
        }

        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('company_id');
        });

        Schema::dropIfExists('companies');
    }
};
