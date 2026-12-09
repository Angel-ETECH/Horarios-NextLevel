<?php
// database/seeders/CursoSeeder.php

namespace Database\Seeders;

use App\Models\Curso;
use Illuminate\Database\Seeder;

class CursoSeeder extends Seeder
{
    public function run(): void
    {
        $nombres = [
            'Razonamiento matemático', 'Aritmética', 'Álgebra', 'Geometría',
            'Trigonometría', 'Razonamiento verbal', 'Competencia lingüística',
            'Comunicación', 'Lenguaje', 'Literatura', 'Física', 'Química',
            'Biología', 'Historia del Perú', 'Historia universal', 'Geografía',
            'Cívica', 'Economía', 'Educación religiosa', 'Educación física',
            'Educación artística', 'Inglés', 'Educación para el trabajo',
            'Tutoría', 'Seminario', 'Filosofía y psicología', 'Danzas',
            'Ajedrez', 'Ciencia y tecnología', 'Personal social', 'Karate I',
        ];

        foreach ($nombres as $indice => $nombre) {
            $codigo = 'CUR-'.str_pad((string) ($indice + 1), 3, '0', STR_PAD_LEFT);

            Curso::updateOrCreate(
                ['codigo' => $codigo],
                [
                    'nombre' => $nombre,
                    'descripcion' => "Asignatura de prueba: {$nombre}.",
                    'horas_semanales' => in_array($nombre, ['Razonamiento matemático', 'Aritmética', 'Álgebra']) ? 4 : 2,
                    'duracion_minutos' => 45,
                    'nivel' => 'todos',
                    'tipo' => in_array($nombre, ['Danzas', 'Ajedrez', 'Karate I', 'Seminario']) ? 'taller' : 'obligatorio',
                    'color' => '#3490dc',
                    'activo' => true,
                    'observaciones' => 'Carga horaria de prueba.',
                ]
            );
        }

        $this->command->info('✅ '.count($nombres).' cursos preparados.');
    }
}
