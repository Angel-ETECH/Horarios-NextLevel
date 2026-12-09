<?php
// database/seeders/ProfesorCursoSeeder.php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Profesor;
use App\Models\Curso;
use App\Models\Grado;
use App\Models\ProfesorCurso;

class ProfesorCursoSeeder extends Seeder
{
    public function run(): void
    {
        // Limpiamos las asignaciones previas
        ProfesorCurso::query()->delete();

        $profesores = Profesor::where('estado', 'activo')->get();
        $cursos = Curso::where('activo', true)->get();
        $grados = Grado::where('activo', true)->get();

        // Inicializamos el contador de horas disponibles (30 horas por profe)
        $horasDisponibles = $profesores->pluck('carga_horaria_maxima', 'id')->toArray();
        $horasAsignadas = [];

        foreach ($grados as $grado) {
            // Filtramos cursos según el nivel del grado
            $cursosDisponibles = $cursos->filter(function($c) use ($grado) {
                if ($grado->nivel === 'primaria') {
                    return in_array($c->nombre, ['Comunicación', 'Aritmética', 'Razonamiento matemático', 'Ciencia y tecnología', 'Personal social', 'Inglés', 'Educación física', 'Educación artística', 'Educación religiosa']);
                } elseif ($grado->nivel === 'secundaria') {
                    return in_array($c->nombre, ['Álgebra', 'Geometría', 'Trigonometría', 'Física', 'Química', 'Biología', 'Historia del Perú', 'Historia universal', 'Geografía', 'Cívica', 'Economía', 'Inglés', 'Lenguaje', 'Literatura', 'Razonamiento verbal']);
                } else {
                    return in_array($c->nombre, ['Aritmética', 'Álgebra', 'Geometría', 'Trigonometría', 'Física', 'Química', 'Razonamiento matemático', 'Razonamiento verbal', 'Lenguaje', 'Literatura', 'Historia universal', 'Economía', 'Filosofía y psicología']);
                }
            })->values();

            // Si por alguna razón el filtro deja pocos, rellenamos con los generales
            if ($cursosDisponibles->count() < 6) {
                $cursosDisponibles = $cursos->take(10);
            }

            // Asignamos 6 cursos por grado (esto llenará el horario visualmente)
            foreach ($cursosDisponibles->take(6) as $curso) {

                // Buscar un profesor
                $profesor = $this->buscarProfesorParaCurso($profesores, $curso, $horasDisponibles);

                if (!$profesor) {
                    // Si todos están llenos, reciclamos el primero
                    $profesor = $profesores->first();
                }

                // Asignamos una carga fija de 6 horas por curso en ese grado
                $horas = 6;
                $horasDisponibles[$profesor->id] -= $horas;
                $horasAsignadas[$profesor->id] = ($horasAsignadas[$profesor->id] ?? 0) + $horas;

                ProfesorCurso::create([
                    'profesor_id' => $profesor->id,
                    'curso_id' => $curso->id,
                    'grado_id' => $grado->id,
                    'institucion' => $grado->nivel === 'academia' ? 'academia' : 'colegio',
                    'horas_asignadas' => $horas,
                    'rol' => 'titular',
                    'activo' => true,
                    'observaciones' => 'Asignación para poblar horario.',
                ]);
            }
        }

        // Actualizamos el campo carga_horaria_actual de los profesores
        foreach ($profesores as $profesor) {
            $profesor->update([
                'carga_horaria_actual' => ProfesorCurso::where('profesor_id', $profesor->id)->where('activo', true)->sum('horas_asignadas')
            ]);
        }

        $this->command->info('✅ Relaciones profesor-curso generadas. Ningún grado se quedó vacío.');
    }

    private function buscarProfesorParaCurso($profesores, $curso, &$horasDisponibles)
    {
        $nombreCurso = strtolower($curso->nombre);

        // 1. Intentar buscar especialidad exacta
        $profesor = $profesores->first(function($p) use ($nombreCurso, $horasDisponibles) {
            $esp = strtolower($p->especialidad ?? '');
            return $horasDisponibles[$p->id] >= 6 && (
                str_contains($esp, $nombreCurso) ||
                str_contains($nombreCurso, $esp) ||
                str_contains($esp, 'general')
            );
        });

        // 2. Si no, cualquiera con horas suficientes
        if (!$profesor) {
            $profesor = $profesores->first(function($p) use ($horasDisponibles) {
                return $horasDisponibles[$p->id] >= 6;
            });
        }

        return $profesor;
    }
}
