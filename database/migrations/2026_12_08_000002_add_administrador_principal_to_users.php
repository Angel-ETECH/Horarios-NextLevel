<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('administrador_principal')->nullable()->unique();
        });
        DB::table('users')->where('email', 'admin@nextlevel.com')->update(['administrador_principal' => true]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['administrador_principal']);
            $table->dropColumn('administrador_principal');
        });
    }
};
