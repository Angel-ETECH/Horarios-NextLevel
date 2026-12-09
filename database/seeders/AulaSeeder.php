<?php
// database/seeders/AulaSeeder.php

namespace Database\Seeders;

use App\Models\Aula;
use Illuminate\Database\Seeder;

class AulaSeeder extends Seeder
{
    public function run(): void
    {
        $aulas = [
            ['Aula 101', 30, 'ambos', 'aula_normal'],
            ['Aula 102', 30, 'ambos', 'aula_normal'],
            ['Aula 201', 35, 'ambos', 'aula_normal'],
            ['Aula 202', 35, 'ambos', 'aula_normal'],
            ['Aula 301', 40, 'ambos', 'aula_normal'],
            ['Aula 302', 40, 'ambos', 'aula_normal'],
            ['Aula 401', 35, 'colegio', 'aula_normal'],
            ['Aula 402', 35, 'colegio', 'aula_normal'],
            ['Aula 501', 35, 'colegio', 'aula_normal'],
            ['Auditorio principal', 120, 'ambos', 'auditorio'],
        ];

        foreach ($aulas as $indice => [$nombre, $capacidad, $institucion, $tipo]) {
            $codigo = 'AUL-'.str_pad((string) ($indice + 1), 3, '0', STR_PAD_LEFT);

            Aula::updateOrCreate(
                ['codigo' => $codigo],
                [
                    'nombre' => $nombre,
                    'capacidad' => $capacidad,
                    'tipo' => $tipo,
                    'nivel' => 'todos',
                    'institucion' => $institucion,
                    'equipamiento' => $tipo === 'auditorio'
                        ? 'Proyector, sistema de sonido y asientos para actividades grupales'
                        : 'Pizarra y proyector',
                    'activo' => true,
                    'observaciones' => 'Espacio activo para horario completo.',
                ]
            );
        }

        $this->command->info('✅ '.count($aulas).' espacios preparados (10 aulas y 1 auditorio).');
    }
}
