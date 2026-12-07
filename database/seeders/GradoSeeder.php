<?php
// database/seeders/GradoSeeder.php

namespace Database\Seeders;

use App\Models\Grado;
use Illuminate\Database\Seeder;

class GradoSeeder extends Seeder
{
    public function run(): void
    {
        $filas = [
            // Primaria
            ['primaria', '1ro', 'A', 'mañana'],
            ['primaria', '2do', 'A', 'mañana'],
            ['primaria', '3ro', 'A', 'mañana'],
            ['primaria', '4to', 'A', 'tarde'],
            ['primaria', '5to', 'A', 'mañana'],
            ['primaria', '6to', 'A', 'mañana'],
            // Secundaria
            ['secundaria', '1ro', 'A', 'mañana'],
            ['secundaria', '2do', 'A', 'mañana'],
            ['secundaria', '3ro', 'A', 'tarde'],
            ['secundaria', '4to', 'A', 'tarde'],
            ['secundaria', '5to', 'A', 'tarde'],
            // Academia
            ['academia', 'A1', 'A', 'mañana'],
            ['academia', 'A2', 'A', 'mañana'],
            ['academia', 'An', 'A', 'tarde'],
        ];

        foreach ($filas as $indice => [$nivel, $grado, $seccion, $turno]) {
            $codigo = 'GRA-'.str_pad((string) ($indice + 1), 3, '0', STR_PAD_LEFT);
            $estudiantes = match ($nivel) {
                'primaria' => 25,
                'secundaria' => 30,
                default => 35,
            };
            $nombreNivel = ucfirst($nivel);

            Grado::updateOrCreate(
                ['codigo' => $codigo],
                [
                    'nivel' => $nivel,
                    'grado' => $grado,
                    'seccion' => $seccion,
                    'nombre_completo' => "{$grado} {$nombreNivel} {$seccion}",
                    'capacidad_maxima' => $nivel === 'primaria' ? 30 : ($nivel === 'secundaria' ? 35 : 45),
                    'numero_estudiantes' => $estudiantes,
                    'año_academico' => 2026,
                    'turno' => $turno,
                    'activo' => true,
                    'observaciones' => 'Sección de prueba.',
                ]
            );
        }

        $this->command->info('✅ '.count($filas).' grados y secciones preparados.');
    }
}
