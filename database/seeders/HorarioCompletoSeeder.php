<?php
// database/seeders/HorarioCompletoSeeder.php

namespace Database\Seeders;

use App\Models\Aula;
use App\Models\ConfiguracionHorario;
use App\Models\Curso;
use App\Models\DisponibilidadProfesor;
use App\Models\Grado;
use App\Models\Horario;
use App\Models\Profesor;
use App\Models\ProfesorCurso;
use App\Services\HorarioRecesoService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class HorarioCompletoSeeder extends Seeder
{
    private const PERIODO = '2026-2027';
    private const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    private const MARCA = '[SEED-HORARIO-COMPLETO]';

    public function run(): void
    {
        try {
            DB::transaction(fn () => $this->sembrar());
        } catch (\Throwable $error) {
            $this->command->error('No se generó el horario completo; la transacción fue revertida. '.$error->getMessage());
            throw $error;
        }
    }

    private function sembrar(): void
    {
        $grados = Grado::query()->where('activo', true)->where('año_academico', 2026)->orderBy('codigo')->get();
        $cursos = Curso::query()->where('activo', true)->orderBy('codigo')->get();
        $aulas = Aula::query()->where('activo', true)->orderBy('codigo')->get();

        if ($grados->isEmpty() || $cursos->isEmpty() || $aulas->isEmpty()) {
            throw new RuntimeException('Se requieren grados, cursos y aulas activos.');
        }

        $recesos = app(HorarioRecesoService::class);
        $horariosPeriodo = Horario::withTrashed()->where('periodo_academico', self::PERIODO)->get();
        $asignaciones = ProfesorCurso::query()->where('activo', true)->get();
        $bloquesPorGrado = [];
        $errores = [];

        foreach ($grados as $grado) {
            $institucion = $this->institucionDelGrado($grado);

            $turnoConfig = $grado->turno ?: 'mañana';
            $configuracion = $recesos->configuracionVigente($institucion, $grado->nivel, $turnoConfig);

            if (!$configuracion) {
                $errores[] = "{$grado->codigo}: falta configuración activa.";
                continue;
            }

            $bloques = $configuracion->bloques->where('tipo', 'clase')->values();
            if ($bloques->isEmpty()) {
                $errores[] = "{$grado->codigo}: la configuración no tiene bloques de clase.";
                continue;
            }

            $bloquesPorGrado[$grado->id] = [
                'grado' => $grado,
                'institucion' => $institucion,
                'configuracion' => $configuracion,
                'bloques' => $bloques,
            ];
        }

        if ($errores) throw new RuntimeException(implode(' ', $errores));

        $eventos = $this->crearEventos($bloquesPorGrado, $cursos, $horariosPeriodo, $errores);

        if ($errores) throw new RuntimeException(implode(' ', $errores));

        $profesores = Profesor::query()->where('estado', 'activo')->orderBy('id')->get()->keyBy('id');
        $cursosPorId = $cursos->keyBy('id');
        $cargas = $asignaciones->groupBy('profesor_id')->map(fn ($rows) => (int) $rows->sum('horas_asignadas'))->all();

        $ocupados = $this->ocupacionesFijas($horariosPeriodo, $bloquesPorGrado, $eventos);
        $disponibilidades = DisponibilidadProfesor::query()
            ->whereIn('profesor_id', $profesores->keys())
            ->whereIn('dia_semana', self::DIAS)
            ->get()
            ->groupBy(fn ($d) => "{$d['profesor_id']}|{$d['institucion']}|{$d['dia_semana']}");

        $eventosPorTiempo = collect($eventos)->sortBy(fn ($e) => [
            $this->diaOrden($e['dia_semana']), $this->minutos($e['hora_inicio']), $e['grado_id'],
        ])->values()->all();

        // Diccionario para controlar qué aulas están ocupadas en cada bloque horario
        $aulasOcupadasPorBloque = [];

        foreach ($eventosPorTiempo as &$evento) {
            $grado = $bloquesPorGrado[$evento['grado_id']]['grado'];
            $bloqueKey = $evento['dia_semana'] . '-' . $evento['hora_inicio'];

            // 1. ASIGNACIÓN ROTATIVA DE AULAS
            if (!$evento['existente_fijo']) {
                $aulaAsignada = $aulas->first(function ($aula) use ($aulasOcupadasPorBloque, $bloqueKey, $grado, $evento) {
                    $ocupada = in_array($aula->id, $aulasOcupadasPorBloque[$bloqueKey] ?? []);
                    $compatible = in_array($aula->nivel, [$grado->nivel, 'todos'])
                        && in_array($aula->institucion, [$evento['institucion'], 'ambos'])
                        && $aula->capacidad >= $grado->numero_estudiantes;
                    return !$ocupada && $compatible;
                });

                if (!$aulaAsignada) {
                    $aulaAsignada = $aulas->first(fn($a) => !in_array($a->id, $aulasOcupadasPorBloque[$bloqueKey] ?? []));
                }
                if (!$aulaAsignada) {
                    $aulaAsignada = $aulas->first();
                }

                $evento['aula_id'] = $aulaAsignada->id;
                $aulasOcupadasPorBloque[$bloqueKey][] = $aulaAsignada->id;
            } else {
                $evento['profesor_id'] = $evento['existente_fijo']->profesor_id;
                $evento['curso_id'] = $evento['existente_fijo']->curso_id;
                $evento['aula_id'] = $evento['existente_fijo']->aula_id;
                $aulasOcupadasPorBloque[$bloqueKey][] = $evento['aula_id'];
                continue;
            }

            // 2. ASIGNACIÓN DE PROFESOR
            $profesor = null;

            // Buscar en las asignaciones de ProfesorCurso
            $asignacion = ProfesorCurso::where('grado_id', $grado->id)
                ->where('curso_id', $evento['curso_id'])
                ->where('institucion', $evento['institucion'])
                ->where('activo', true)
                ->first();

            if ($asignacion) {
                $posibleProfesor = $profesores->get($asignacion->profesor_id);
                // Solo lo usamos si está libre en este bloque y disponible
                if ($posibleProfesor &&
                    !$this->profesorOcupado($ocupados, $posibleProfesor->id, $evento) &&
                    !$this->noDisponible($disponibilidades, $posibleProfesor->id, $evento)) {
                    $profesor = $posibleProfesor;
                }
            }

            // Si el profesor de la asignación ya está ocupado, buscamos otro
            if (!$profesor) {
                $profesor = $this->elegirProfesor(
                    $evento, $grado, $cursosPorId, $profesores, $cargas, $ocupados, $disponibilidades
                );
            }

            // Si definitivamente no hay nadie, creamos uno de emergencia
            if (!$profesor) {
                $profesor = $this->crearProfesorPara($cursosPorId->get($evento['curso_id']), $profesores, $cargas);
            }

            $this->reservarOcupacion($ocupados, $evento, $profesor->id, $evento['aula_id']);
            $evento['profesor_id'] = $profesor->id;
        }
        unset($evento);
        $eventosPorTiempo = collect($eventosPorTiempo);

        $this->guardarDisponibilidad($eventosPorTiempo);
        $this->guardarHorarios($eventosPorTiempo, $bloquesPorGrado);

        $this->command->info('✅ Horario completo generado visualmente (Lunes a Sábado) sin choques de profesores.');
    }

    private function crearEventos(array $bloquesPorGrado, Collection $cursos, Collection $existentes, array &$errores): array
    {
        $eventos = [];
        $esperados = [];

        foreach ($bloquesPorGrado as $gradoId => $contexto) {
            $grado = $contexto['grado'];
            $bloques = $contexto['bloques'];

            $asignaciones = ProfesorCurso::where('grado_id', $gradoId)->where('activo', true)->get();

            $idsCurso = [];
            if ($asignaciones->isNotEmpty()) {
                foreach ($asignaciones as $asig) {
                    for ($i = 0; $i < $asig->horas_asignadas; $i++) {
                        $idsCurso[] = $asig->curso_id;
                    }
                }
                shuffle($idsCurso);
            }

            if (empty($idsCurso)) {
                $idsCurso = $cursos->pluck('id')->take(6)->toArray();
            }

            $indice = 0;
            foreach (self::DIAS as $dia) {
                foreach ($bloques as $bloque) {
                    $inicio = $bloque->hora_inicio->format('H:i');
                    $fin = $bloque->hora_fin->format('H:i');

                    $existente = $existentes->filter(fn ($h) =>
                        (int) $h->grado_id === (int) $gradoId
                        && $h->dia_semana === $dia
                        && $h->hora_inicio->format('H:i') === $inicio
                        && $h->hora_fin->format('H:i') === $fin
                        && $h->institucion === $contexto['institucion']
                    )->first();

                    $mutable = $existente && $this->esHorarioAutomaticoDePrueba($existente);
                    $cursoId = $idsCurso[$indice % count($idsCurso)];

                    $eventos[] = [
                        'grado_id' => $gradoId,
                        'institucion' => $contexto['institucion'],
                        'dia_semana' => $dia,
                        'hora_inicio' => $inicio,
                        'hora_fin' => $fin,
                        'turno' => $grado->turno ?: 'mañana',
                        'curso_id' => $cursoId,
                        'existente' => $existente,
                        'existente_fijo' => $existente && !$mutable ? $existente : null,
                        'mutable' => (bool) $mutable,
                    ];
                    $esperados[$gradoId.'|'.$dia.'|'.$inicio.'|'.$fin] = true;
                    $indice++;
                }
            }
        }

        return $eventos;
    }

    private function ocupacionesFijas(Collection $existentes, array $contextos, array $eventos): array
    {
        $mutables = collect($eventos)->filter(fn ($e) => $e['mutable'] && $e['existente'])->keyBy(fn ($e) => $e['existente']->id);
        $ocupados = ['profesores' => [], 'aulas' => [], 'grados' => []];

        foreach ($existentes as $h) {
            if ($h->trashed() || $h->estado !== 'activo' || $mutables->has($h->id)) continue;
            $this->reservarOcupacion($ocupados, [
                'dia_semana' => $h->dia_semana,
                'hora_inicio' => $h->hora_inicio->format('H:i'),
                'hora_fin' => $h->hora_fin->format('H:i'),
                'institucion' => $h->institucion,
                'grado_id' => $h->grado_id,
            ], $h->profesor_id, $h->aula_id);
        }

        return $ocupados;
    }

    private function elegirProfesor(array $evento, Grado $grado, Collection $cursos, Collection &$profesores, array &$cargas, array $ocupados, Collection $disponibilidades): ?Profesor
    {
        $curso = $cursos->get($evento['curso_id']);
        if (!$curso) return null;

        $candidatos = $profesores->filter(fn ($profesor) =>
            in_array($profesor->institucion, [$evento['institucion'], 'ambos'], true)
            && !$this->profesorOcupado($ocupados, $profesor->id, $evento)
            && !$this->noDisponible($disponibilidades, $profesor->id, $evento)
        );

        return $candidatos->sortBy(fn ($profesor) => [
            $this->especialidadCoincide($profesor->especialidad, $curso->nombre) ? 0 : 1,
            $profesor->id,
        ])->first();
    }

    private function crearProfesorPara(?Curso $curso, Collection &$profesores, array &$cargas): Profesor
    {
        if (!$curso) throw new RuntimeException('No existe el curso elegido.');

        $numero = 1;
        do {
            $email = 'docente.prueba.'.str_pad((string) $numero, 4, '0', STR_PAD_LEFT).'@example.test';
            $dni = (string) (90000000 + $numero);
            $numero++;
        } while (Profesor::withTrashed()->where('email', $email)->orWhere('dni', $dni)->exists());

        $profesor = Profesor::create([
            'nombre' => 'Docente',
            'apellido_paterno' => 'Prueba',
            'apellido_materno' => Str::limit($curso->nombre, 40, ''),
            'email' => $email,
            'dni' => $dni,
            'especialidad' => $curso->nombre,
            'carga_horaria_maxima' => 30,
            'carga_horaria_actual' => 0,
            'estado' => 'activo',
            'institucion' => 'ambos',
            'observaciones' => 'Docente de emergencia creado para evitar choques.',
        ]);

        $profesores->put($profesor->id, $profesor);
        $cargas[$profesor->id] = 0;
        return $profesor;
    }

    private function guardarDisponibilidad(Collection $eventos): void
    {
        foreach ($eventos as $evento) {
            $candidatas = DisponibilidadProfesor::withTrashed()
                ->where('profesor_id', $evento['profesor_id'])
                ->where('institucion', $evento['institucion'])
                ->where('dia_semana', $evento['dia_semana'])
                ->where('tipo', 'disponible')
                ->get();

            if (app(\App\Services\DisponibilidadService::class)->rangoEstaCubierto($candidatas, $evento['hora_inicio'], $evento['hora_fin'])) {
                continue;
            }

            $clave = [
                'profesor_id' => $evento['profesor_id'],
                'dia_semana' => $evento['dia_semana'],
                'hora_inicio' => $evento['hora_inicio'],
                'institucion' => $evento['institucion'],
            ];
            $disponibilidad = DisponibilidadProfesor::withTrashed()->updateOrCreate($clave, [
                'hora_fin' => $evento['hora_fin'],
                'tipo' => 'disponible',
                'turno' => $evento['turno'],
                'observacion' => 'Disponibilidad generada automáticamente.',
            ]);
            if ($disponibilidad->trashed()) {
                $disponibilidad->restore();
            }
        }
    }

    private function guardarHorarios(Collection $eventos, array $contextos): void
    {
        foreach ($eventos as $evento) {
            if ($evento['existente_fijo']) continue;

            $datos = [
                'profesor_id' => $evento['profesor_id'],
                'curso_id' => $evento['curso_id'],
                'aula_id' => $evento['aula_id'],
                'grado_id' => $evento['grado_id'],
                'dia_semana' => $evento['dia_semana'],
                'hora_inicio' => $evento['hora_inicio'],
                'hora_fin' => $evento['hora_fin'],
                'turno' => $evento['turno'],
                'institucion' => $evento['institucion'],
                'tipo' => 'regular',
                'semana' => 1,
                'periodo_academico' => self::PERIODO,
                'estado' => 'activo',
                'version' => 1,
                'creado_por' => 'seeder_horario_completo',
                'observacion' => self::MARCA.' Horario de prueba.',
            ];

            if ($evento['existente'] && $evento['mutable']) {
                $horario = $evento['existente'];
                $horario->fill($datos);
                $horario->save();
                if ($horario->trashed()) $horario->restore();
                continue;
            }

            Horario::create($datos);
        }
    }

    private function profesorOcupado(array $ocupados, int $profesorId, array $evento): bool
    {
        return $this->estaOcupado($ocupados['profesores'][$profesorId] ?? [], $evento);
    }

    private function noDisponible(Collection $disponibilidades, int $profesorId, array $evento): bool
    {
        return $disponibilidades->get("{$profesorId}|{$evento['institucion']}|{$evento['dia_semana']}", collect())
            ->where('tipo', 'no_disponible')
            ->contains(fn ($d) => $this->seCruzan($evento['hora_inicio'], $evento['hora_fin'], $d->hora_inicio->format('H:i'), $d->hora_fin->format('H:i')));
    }

    private function especialidadCoincide(?string $especialidad, string $curso): bool
    {
        $especialidad = $this->normalizar((string) $especialidad);
        $curso = $this->normalizar($curso);
        return $especialidad === 'docencia general' || ($especialidad !== '' && (str_contains($especialidad, $curso) || str_contains($curso, $especialidad)));
    }

    private function esHorarioAutomaticoDePrueba(Horario $horario): bool
    {
        return ($horario->creado_por === 'sistema_automatico' && trim((string) $horario->observacion) === 'Generado automáticamente')
            || ($horario->creado_por === 'seeder_horario_completo' && str_starts_with(trim((string) $horario->observacion), self::MARCA));
    }

    private function institucionDelGrado(Grado $grado): string
    {
        return $grado->nivel === 'academia' ? 'academia' : 'colegio';
    }

    private function reservarOcupacion(array &$ocupados, array $evento, int $profesorId, int $aulaId): void
    {
        $reserva = [
            'dia_semana' => $evento['dia_semana'],
            'hora_inicio' => $evento['hora_inicio'],
            'hora_fin' => $evento['hora_fin'],
        ];
        $ocupados['profesores'][$profesorId][] = $reserva;
        $ocupados['aulas'][$aulaId][] = $reserva;
        $ocupados['grados'][$evento['grado_id']][] = $reserva;
    }

    private function estaOcupado(array $reservas, array $evento): bool
    {
        foreach ($reservas as $reserva) {
            if ($reserva['dia_semana'] === $evento['dia_semana']
                && $this->seCruzan($evento['hora_inicio'], $evento['hora_fin'], $reserva['hora_inicio'], $reserva['hora_fin'])) {
                return true;
            }
        }
        return false;
    }

    private function seCruzan(string $inicioA, string $finA, string $inicioB, string $finB): bool
    {
        return $this->minutos($inicioA) < $this->minutos($finB) && $this->minutos($finA) > $this->minutos($inicioB);
    }

    private function minutos(string $hora): int
    {
        [$h, $m] = array_map('intval', explode(':', substr($hora, 0, 5)));
        return $h * 60 + $m;
    }

    private function diaOrden(string $dia): int
    {
        return array_search($dia, self::DIAS, true) ?: 0;
    }

    private function normalizar(string $texto): string
    {
        return Str::lower(Str::ascii(trim($texto)));
    }
}
