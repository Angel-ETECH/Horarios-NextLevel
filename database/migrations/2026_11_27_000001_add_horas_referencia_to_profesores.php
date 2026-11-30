<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('profesores', fn (Blueprint $table) => $table->json('horas_referencia')->nullable());
    }

    public function down(): void
    {
        Schema::table('profesores', fn (Blueprint $table) => $table->dropColumn('horas_referencia'));
    }
};
