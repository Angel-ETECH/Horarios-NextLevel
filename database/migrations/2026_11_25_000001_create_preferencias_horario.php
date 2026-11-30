<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('preferencias_horario', function (Blueprint $table) {
            $table->id();
            $table->string('nivel')->unique();
            $table->json('horas_referencia')->nullable();
            $table->json('recesos')->nullable();
            $table->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('preferencias_horario'); }
};
