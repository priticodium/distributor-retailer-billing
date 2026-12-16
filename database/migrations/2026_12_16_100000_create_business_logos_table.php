<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Business logos live in the database rather than on disk, so they survive
 * on hosts without a persistent disk (Vercel, Render). They have their own
 * table because the businesses row is loaded on every request.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('business_logos', function (Blueprint $table) {
            $table->foreignId('business_id')->primary()->constrained()->cascadeOnDelete();
            $table->string('mime', 50);
            $table->longText('data'); // base64; the upload is capped at 1 MB
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('business_logos');
    }
};
