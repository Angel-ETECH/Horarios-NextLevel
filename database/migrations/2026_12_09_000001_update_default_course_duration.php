<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cursos', fn (Blueprint $table) => $table->integer('duracion_minutos')->default(45)->change());
    }

    public function down(): void
    {
        Schema::table('cursos', fn (Blueprint $table) => $table->integer('duracion_minutos')->default(60)->change());
    }
};
