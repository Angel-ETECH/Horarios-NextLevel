<?php
// database/seeders/DatabaseSeeder.php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            UserSeeder::class,
            ProfesorSeeder::class,
            GradoSeeder::class,
            CursoSeeder::class,
            AulaSeeder::class,
            ProfesorCursoSeeder::class,
            ConfiguracionHorarioSeeder::class,
            HorarioCompletoSeeder::class,
        ]);
    }
}
