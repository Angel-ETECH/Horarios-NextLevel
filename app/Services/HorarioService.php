<?php
// app/Services/HorarioService.php

namespace App\Services;

use App\Models\Horario;
use App\Models\Profesor;
use App\Models\Aula;
use App\Models\Grado;
use App\Models\Curso;
use App\Models\ProfesorCurso;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class HorarioService
{
    protected $disponibilidadService;
    protected $recesoService;

    public function __construct(
        DisponibilidadService $disponibilidadService,
        HorarioRecesoService $recesoService
    )
    {
        $this->disponibilidadService = $disponibilidadService;
        $this->recesoService = $recesoService;
    }

    /**
     * Validación COMPLETA antes de crear o actualizar un horario
     */
    private function validarHorarioCompleto(array $data, ?int $excludeId = null, ?int $intercambioId = null): void
    {
        $data = $this->normalizarDatosHorario($data);

        $profesorId = $data['profesor_id'];
        $aulaId = $data['aula_id'];
        $gradoId = $data['grado_id'];
        $cursoId = $data['curso_id'];
        $dia = $data['dia_semana'];
        $horaInicio = $data['hora_inicio'];
        $horaFin = $data['hora_fin'];
        $institucion = $data['institucion'];
        $periodoAcademico = $data['periodo_academico'];

        // 0. VALIDAR RANGO HORARIO BÁSICO
        $this->validarRangoHorarioBasico($horaInicio, $horaFin);

        // 1. VALIDAR DISPONIBILIDAD DEL PROFESOR
        $this->disponibilidadService->validarDisponibilidadParaClase(
            $profesorId,
            $dia,
            $horaInicio,
            $horaFin,
            $institucion,
            $excludeId
        );

        // 2. VALIDAR QUE EL PROFESOR NO TENGA CONFLICTO CON OTRO HORARIO
        $this->validarConflictoProfesor($profesorId, $dia, $horaInicio, $horaFin, $institucion, $periodoAcademico, $excludeId, $intercambioId);

        // 3. VALIDAR QUE EL AULA ESTÉ DISPONIBLE (sin conflictos)
        $this->validarConflictoAula($aulaId, $dia, $horaInicio, $horaFin, $institucion, $periodoAcademico, $excludeId, $intercambioId);

        // 4. VALIDAR QUE EL GRADO ESTÉ DISPONIBLE (sin conflictos)
        $this->validarConflictoGrado($gradoId, $dia, $horaInicio, $horaFin, $institucion, $periodoAcademico, $excludeId, $intercambioId);

        // 5. VALIDAR QUE EL CURSO EXISTA Y ESTÉ ACTIVO
        $curso = Curso::findOrFail($cursoId);
        if (!$curso->activo) {
            throw ValidationException::withMessages([
                'curso_id' => 'El curso seleccionado no está activo'
            ]);
        }

        // 6. VALIDAR QUE EL GRADO EXISTA Y ESTÉ ACTIVO
        $grado = Grado::findOrFail($gradoId);
        if (!$grado->activo) {
            throw ValidationException::withMessages([
                'grado_id' => 'El grado seleccionado no está activo'
            ]);
        }

        // 7. VALIDAR QUE EL PROFESOR ESTÉ ACTIVO
        $profesor = Profesor::findOrFail($profesorId);
        if ($profesor->estado !== 'activo') {
            throw ValidationException::withMessages([
                'profesor_id' => 'El profesor seleccionado no está activo'
            ]);
        }

        // 8. VALIDAR QUE EL AULA ESTÉ ACTIVA
        $aula = Aula::findOrFail($aulaId);
        if (!$aula->activo) {
            throw ValidationException::withMessages([
                'aula_id' => 'El aula seleccionada no está activa'
            ]);
        }

        if (!in_array($aula->institucion, [$institucion, 'ambos'], true)) {
            throw ValidationException::withMessages([
                'aula_id' => 'El aula no pertenece a la institucion del horario.',
            ]);
        }

        // 9. VALIDAR QUE LA INSTITUCIÓN SEA COHERENTE CON CURSO Y GRADO
        $this->validarInstitucionAcademica($institucion, $curso, $grado);

        // 10. VALIDAR COMPATIBILIDAD DE NIVELES (curso - grado)
        if (!$curso->admiteNivel($grado->nivel)) {
            throw ValidationException::withMessages([
                'curso_id' => "El curso es de nivel '{$curso->nivel}' pero el grado es de nivel '{$grado->nivel}'"
            ]);
        }

        // 11. VALIDAR QUE EL TURNO COINCIDA CON EL HORARIO
        $this->validarTurno($horaInicio, $data['turno']);

        // 12. VALIDAR QUE NO CHOQUE CON RECESOS CONFIGURADOS
        $this->recesoService->validarNoChocaConReceso($institucion, $grado->nivel, $data['turno'], $horaInicio, $horaFin);

        // 13. VALIDAR QUE LA INSTITUCIÓN COINCIDA CON LA DEL PROFESOR
        if (!in_array($institucion, ['colegio', 'academia']) ||
            ($profesor->institucion !== 'ambos' && $profesor->institucion !== $institucion)) {
            throw ValidationException::withMessages([
                'institucion' => "El profesor no está asignado a la institución '{$institucion}'"
            ]);
        }

        // 14. VALIDAR QUE EXISTA UNA ASIGNACIÓN ACTIVA PARA ESTE HORARIO
        $asignacion = $this->obtenerAsignacionActiva($profesorId, $cursoId, $gradoId, $institucion);

        if ((int) $asignacion->aula_id !== (int) $aulaId) {
            throw ValidationException::withMessages([
                'aula_id' => 'El aula debe coincidir con la seleccionada en la asignacion.',
            ]);
        }

        // 15. VALIDAR QUE NO SE PROGRAMEN MÁS CLASES QUE LAS ASIGNADAS
        $this->validarLimiteHorasAsignadas($asignacion, $periodoAcademico, $excludeId);
        app(RecuperacionHorarioService::class)->validarNuevaPlantilla($data, $excludeId);
    }

    /**
     * Validar que el rango sea usable dentro de la jornada general.
     */
    private function validarRangoHorarioBasico(string $horaInicio, string $horaFin): void
    {
        $inicio = Carbon::parse($horaInicio);
        $fin = Carbon::parse($horaFin);

        if ($inicio->gte($fin)) {
            throw ValidationException::withMessages([
                'hora_fin' => 'La hora de fin debe ser después de la hora de inicio'
            ]);
        }

        $minHora = Carbon::parse('07:00');
        $maxHora = Carbon::parse('20:00');

        if ($inicio->lt($minHora) || $fin->gt($maxHora)) {
            throw ValidationException::withMessages([
                'hora_inicio' => 'El horario debe estar entre las 07:00 y las 20:00'
            ]);
        }
    }

    /**
     * Normalizar campos que pueden venir desde la UI en formato amigable.
     */
    private function normalizarDatosHorario(array $data): array
    {
        if (isset($data['dia_semana'])) {
            $data['dia_semana'] = $this->normalizarDiaSemana($data['dia_semana']);
        }

        return $data;
    }

    private function normalizarDiaSemana(string $dia): string
    {
        $normal = strtolower(trim($dia));

        return match ($normal) {
            'miercoles' => 'miércoles',
            'sabado' => 'sábado',
            default => $normal,
        };
    }

    /**
     * Validar que Colegio use Primaria/Secundaria y Academia use Academia.
     */
    private function validarInstitucionAcademica(string $institucion, Curso $curso, Grado $grado): void
    {
        $gradoNivel = strtolower((string) ($grado->nivel ?? ''));

        if ($institucion === 'academia') {
            if ($gradoNivel !== 'academia') {
                throw ValidationException::withMessages([
                    'grado_id' => 'Para Academia solo puedes seleccionar grados de Academia.'
                ]);
            }

            if (!$curso->admiteNivel('academia')) {
                throw ValidationException::withMessages([
                    'curso_id' => 'Para Academia solo puedes seleccionar cursos de Academia.'
                ]);
            }

            return;
        }

        if ($institucion === 'colegio') {
            if (!in_array($gradoNivel, ['primaria', 'secundaria'], true)) {
                throw ValidationException::withMessages([
                    'grado_id' => 'Para Colegio solo puedes seleccionar grados de Primaria o Secundaria.'
                ]);
            }

            if (!($curso->admiteNivel('primaria') || $curso->admiteNivel('secundaria'))) {
                throw ValidationException::withMessages([
                    'curso_id' => 'Para Colegio solo puedes seleccionar cursos de Primaria o Secundaria.'
                ]);
            }
        }
    }

    /**
     * Obtener la asignación activa que respalda el horario.
     */
    private function obtenerAsignacionActiva(
        int $profesorId,
        int $cursoId,
        int $gradoId,
        string $institucion
    ): ProfesorCurso {
        $asignacion = ProfesorCurso::where('profesor_id', $profesorId)
            ->where('curso_id', $cursoId)
            ->where('grado_id', $gradoId)
            ->where('institucion', $institucion)
            ->where('activo', true)
            ->first();

        if (!$asignacion) {
            throw ValidationException::withMessages([
                'asignacion' => 'No existe una asignación activa para este profesor, curso, grado e institución.'
            ]);
        }

        return $asignacion;
    }

    /**
     * Evitar que se creen más bloques que las horas asignadas.
     */
    private function validarLimiteHorasAsignadas(ProfesorCurso $asignacion, string $periodoAcademico, ?int $excludeId = null): void
    {
        $query = Horario::where('profesor_id', $asignacion->profesor_id)
            ->where('periodo_academico', $periodoAcademico)
            ->where('curso_id', $asignacion->curso_id)
            ->where('grado_id', $asignacion->grado_id)
            ->where('institucion', $asignacion->institucion ?? 'colegio')
            ->where('estado', 'activo');

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        if ($query->count() >= $asignacion->horas_asignadas) {
            throw ValidationException::withMessages([
                'horas_asignadas' => "La asignación ya tiene programadas sus {$asignacion->horas_asignadas} horas."
            ]);
        }
    }

    /**
     * Validar que el profesor no tenga conflicto con otro horario
     */
    private function validarConflictoProfesor(int $profesorId, string $dia, string $horaInicio, string $horaFin, string $institucion, string $periodoAcademico, ?int $excludeId = null, ?int $intercambioId = null): void
    {
        $query = Horario::where('profesor_id', $profesorId)
            ->where('periodo_academico', $periodoAcademico)
            ->where('dia_semana', $dia)
            ->where('estado', 'activo');

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        if ($intercambioId) {
            $query->where('id', '!=', $intercambioId);
        }

        $horariosExistentes = $query->get();

        $nuevoInicio = Carbon::parse($horaInicio);
        $nuevoFin = Carbon::parse($horaFin);

        foreach ($horariosExistentes as $horario) {
            $horarioInicio = Carbon::parse($horario->hora_inicio);
            $horarioFin = Carbon::parse($horario->hora_fin);

            // Verificar solapamiento REAL
            if ($nuevoInicio->lt($horarioFin) && $nuevoFin->gt($horarioInicio)) {
                throw ValidationException::withMessages([
                    'conflicto_profesor' => "El profesor ya tiene una clase en ese horario ({$horario->hora_inicio} - {$horario->hora_fin}) en {$horario->institucion} con el curso '{$horario->curso->nombre}'"
                ]);
            }
        }
    }

    /**
     * Validar que el aula no tenga conflicto con otro horario
     */
    private function validarConflictoAula(int $aulaId, string $dia, string $horaInicio, string $horaFin, string $institucion, string $periodoAcademico, ?int $excludeId = null, ?int $intercambioId = null): void
    {
        $query = Horario::where('aula_id', $aulaId)
            ->where('periodo_academico', $periodoAcademico)
            ->where('dia_semana', $dia)
            ->where('estado', 'activo');

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        if ($intercambioId) {
            $query->where('id', '!=', $intercambioId);
        }

        $horariosExistentes = $query->get();

        $nuevoInicio = Carbon::parse($horaInicio);
        $nuevoFin = Carbon::parse($horaFin);

        foreach ($horariosExistentes as $horario) {
            $horarioInicio = Carbon::parse($horario->hora_inicio);
            $horarioFin = Carbon::parse($horario->hora_fin);

            // Verificar solapamiento REAL
            if ($nuevoInicio->lt($horarioFin) && $nuevoFin->gt($horarioInicio)) {
                throw ValidationException::withMessages([
                    'conflicto_aula' => "El aula ya está ocupada en ese horario ({$horario->hora_inicio} - {$horario->hora_fin}) en {$horario->institucion}"
                ]);
            }
        }
    }

    /**
     * Validar que el grado no tenga conflicto con otro horario
     */
    private function validarConflictoGrado(int $gradoId, string $dia, string $horaInicio, string $horaFin, string $institucion, string $periodoAcademico, ?int $excludeId = null, ?int $intercambioId = null): void
    {
        $query = Horario::where('grado_id', $gradoId)
            ->where('periodo_academico', $periodoAcademico)
            ->where('dia_semana', $dia)
            ->where('institucion', $institucion)
            ->where('estado', 'activo');

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        if ($intercambioId) {
            $query->where('id', '!=', $intercambioId);
        }

        $horariosExistentes = $query->get();

        $nuevoInicio = Carbon::parse($horaInicio);
        $nuevoFin = Carbon::parse($horaFin);

        foreach ($horariosExistentes as $horario) {
            $horarioInicio = Carbon::parse($horario->hora_inicio);
            $horarioFin = Carbon::parse($horario->hora_fin);

            // Verificar solapamiento REAL
            if ($nuevoInicio->lt($horarioFin) && $nuevoFin->gt($horarioInicio)) {
                throw ValidationException::withMessages([
                    'conflicto_grado' => "El grado ya tiene una clase en ese horario ({$horario->hora_inicio} - {$horario->hora_fin})"
                ]);
            }
        }
    }

    /**
     * Validar que el turno coincida con el horario
     */
    private function validarTurno(string $hora, string $turno): void
    {
        $horaCarbon = Carbon::parse($hora);
        $horaNumero = (int)$horaCarbon->format('H');

        $turnos = [
            'mañana' => ['min' => 6, 'max' => 14],
            'tarde' => ['min' => 12, 'max' => 20],
            'noche' => ['min' => 18, 'max' => 20]
        ];

        $rango = $turnos[$turno] ?? null;

        if ($rango && ($horaNumero < $rango['min'] || $horaNumero >= $rango['max'])) {
            throw ValidationException::withMessages([
                'turno' => "La hora {$hora} no corresponde al turno '{$turno}'"
            ]);
        }
    }

    /**
     * Crear un nuevo horario
     */
    public function validarParaRestaurar(array $data, ?int $excludeId = null): void
    {
        $data['hora_inicio'] = Carbon::parse($data['hora_inicio'])->format('H:i');
        $data['hora_fin'] = Carbon::parse($data['hora_fin'])->format('H:i');
        $this->validarHorarioCompleto($data, $excludeId);
    }

    public function create(array $data): Horario
    {
        return DB::transaction(function () use ($data) {
            app(RecuperacionHorarioService::class)->bloquearAgenda();
            $data = $this->normalizarDatosHorario($data);

            // Validación completa
            $this->validarHorarioCompleto($data);

            // Crear horario
            $horario = Horario::create($data);

            // Cargar relaciones
            $horario->load(['profesor', 'curso', 'grado', 'aula']);

            return $horario;
        });
    }

    /**
     * Actualizar un horario existente
     */
    public function opcionesMovimiento(int $id, bool $incluirIntercambios = true): array
    {
        $h = Horario::findOrFail($id);
        $a = $this->obtenerAsignacionActiva($h->profesor_id, $h->curso_id, $h->grado_id, $h->institucion);
        $opciones = app(HorarioGeneratorService::class)->opcionesManuales(array_merge($a->toArray(), [
            'asignacion_id' => $a->id, 'periodo_academico' => $h->periodo_academico,
        ]));
        $duracion = $h->hora_inicio->diffInMinutes($h->hora_fin);
        $movimientos = array_values(array_map(function ($b) use ($h, $duracion) {
            $minutos = fn ($t) => (int) substr($t, 0, 2) * 60 + (int) substr($t, 3, 2);
            if ($minutos($b['hora_fin']) - $minutos($b['hora_inicio']) != $duracion) {
                $b['disponible'] = false;
                $b['motivo'] = 'Este espacio no tiene la misma duración que la clase.';
            } elseif ($b['disponible']) {
                try {
                    $this->validarHorarioCompleto(array_merge($h->toArray(), [
                        'dia_semana' => $b['dia_semana'], 'hora_inicio' => $b['hora_inicio'], 'hora_fin' => $b['hora_fin'],
                        'turno' => $b['hora_inicio'] < '12:00' ? 'mañana' : 'tarde',
                    ]), $h->id);
                } catch (ValidationException $e) {
                    $b['disponible'] = false;
                    $b['motivo'] = collect($e->errors())->flatten()->implode(' ');
                }
            }
            return $b;
        }, $opciones));

        if (!$incluirIntercambios) return $movimientos;

        $intercambios = Horario::activos()->where('grado_id', $h->grado_id)
            ->where('institucion', $h->institucion)->where('periodo_academico', $h->periodo_academico)
            ->whereKeyNot($id)->with('curso')->get()->map(function (Horario $otra) use ($h) {
                $opcion = $this->bloqueHabitual($otra);
                try {
                    $this->validarIntercambio($h, $otra);
                    return $opcion + ['disponible' => true, 'intercambio_id' => $otra->id, 'curso_destino' => $otra->curso->nombre];
                } catch (ValidationException $error) {
                    return $opcion + ['disponible' => false, 'motivo' => collect($error->errors())->flatten()->implode(' ')];
                }
            });
        return [...$intercambios, ...$movimientos];
    }

    private function bloqueHabitual(Horario $horario): array
    {
        return [
            'dia_semana' => $horario->dia_semana,
            'hora_inicio' => $horario->hora_inicio->format('H:i'),
            'hora_fin' => $horario->hora_fin->format('H:i'),
        ];
    }

    private function validarIntercambio(Horario $origen, Horario $destino): void
    {
        if ($origen->id === $destino->id || $origen->estado !== 'activo' || $destino->estado !== 'activo'
            || $origen->grado_id !== $destino->grado_id || $origen->institucion !== $destino->institucion
            || $origen->periodo_academico !== $destino->periodo_academico
            || $origen->hora_inicio->diffInMinutes($origen->hora_fin) !== $destino->hora_inicio->diffInMinutes($destino->hora_fin)) {
            throw ValidationException::withMessages(['horario' => 'Elige dos clases activas del mismo grado, periodo e institución que tengan la misma duración.']);
        }

        if ($origen->curso_id === $destino->curso_id && $origen->profesor_id === $destino->profesor_id
            && $origen->aula_id === $destino->aula_id) {
            throw ValidationException::withMessages(['horario' => 'Los dos bloques ya tienen la misma clase.']);
        }

        foreach ([[$origen, $destino], [$destino, $origen]] as [$clase, $otra]) {
            app(RecuperacionHorarioService::class)->protegerPlantilla($clase->id);
            $nuevo = $this->bloqueHabitual($otra);
            $this->validarHorarioCompleto(array_replace($clase->toArray(), $nuevo, [
                'turno' => $nuevo['hora_inicio'] < '12:00' ? 'mañana' : 'tarde',
            ]), $clase->id, $otra->id);
        }
    }

    public function intercambiar(Horario $origen, Horario $destino, array $solicitud): void
    {
        if ($this->bloqueHabitual($origen) != $solicitud['origen']
            || $this->bloqueHabitual($destino) != array_intersect_key($solicitud, $this->bloqueHabitual($destino))) {
            throw ValidationException::withMessages(['horario' => 'Las clases cambiaron. Actualiza el horario antes de intercambiarlas.']);
        }
        $this->validarIntercambio($origen, $destino);
        $planes = [];
        foreach ([[$origen, $destino], [$destino, $origen]] as [$clase, $otra]) {
            $asignacion = $this->obtenerAsignacionActiva($clase->profesor_id, $clase->curso_id, $clase->grado_id, $clase->institucion);
            if (isset($planes[$asignacion->id])) continue;

            $plan = Horario::where('profesor_id', $clase->profesor_id)->where('curso_id', $clase->curso_id)
                ->where('grado_id', $clase->grado_id)->where('institucion', $clase->institucion)
                ->where('periodo_academico', $clase->periodo_academico)->where('estado', 'activo')
                ->orderBy('id')->get()->map(fn (Horario $bloque) => $this->bloqueHabitual(match ($bloque->id) {
                    $origen->id => $destino,
                    $destino->id => $origen,
                    default => $bloque,
                }))->all();

            if (count($plan) !== (int) $asignacion->horas_asignadas) {
                throw ValidationException::withMessages(['asignacion' => 'Completa los bloques pendientes desde Asignaciones antes de intercambiar estas clases.']);
            }
            $planes[$asignacion->id] = [$asignacion, $plan];
        }

        $bloqueOrigen = $this->bloqueHabitual($origen);
        $bloqueDestino = $this->bloqueHabitual($destino);
        // Liberar la clave única del primer bloque dentro de la transacción.
        DB::table('horarios')->where('id', $origen->id)->update(['periodo_academico' => '~'.bin2hex(random_bytes(9))]);
        foreach ([[$destino, $bloqueOrigen], [$origen, $bloqueDestino]] as [$clase, $bloque]) {
            $clase->update($bloque + ['turno' => $bloque['hora_inicio'] < '12:00' ? 'mañana' : 'tarde']);
        }
        DB::table('horarios')->where('id', $origen->id)->update(['periodo_academico' => $origen->periodo_academico]);
        foreach ($planes as [$asignacion, $plan]) {
            $asignacion->update(['modo_programacion' => 'manual', 'bloques_manuales' => $plan]);
        }
    }

    public function mover(int $id, array $destino): Horario
    {
        return DB::transaction(function () use ($id, $destino) {
            app(RecuperacionHorarioService::class)->bloquearAgenda();
            $h = Horario::findOrFail($id);
            $origen = ['dia_semana' => $h->dia_semana, 'hora_inicio' => $h->hora_inicio->format('H:i'), 'hora_fin' => $h->hora_fin->format('H:i')];
            if ($h->estado !== 'activo' || $destino['origen'] != $origen) {
                throw ValidationException::withMessages(['horario' => 'La clase cambió. Actualiza el horario antes de reorganizarlo.']);
            }
            $nuevo = array_intersect_key($destino, $origen);
            if (!collect($this->opcionesMovimiento($id, false))->contains(fn ($b) => $b['disponible'] && array_intersect_key($b, $origen) == $nuevo)) {
                throw ValidationException::withMessages(['horario' => 'El destino no está disponible para esta duración. Revisa disponibilidad, recesos y ocupación del profesor, aula o grado.']);
            }
            $a = $this->obtenerAsignacionActiva($h->profesor_id, $h->curso_id, $h->grado_id, $h->institucion);
            if ($a->modo_programacion !== 'manual') {
                $plan = Horario::where('profesor_id', $h->profesor_id)->where('curso_id', $h->curso_id)
                    ->where('grado_id', $h->grado_id)->where('institucion', $h->institucion)
                    ->where('periodo_academico', $h->periodo_academico)->where('estado', 'activo')
                    ->orderBy('id')->get()->map(fn ($b) => ['dia_semana' => $b->dia_semana,
                        'hora_inicio' => $b->hora_inicio->format('H:i'), 'hora_fin' => $b->hora_fin->format('H:i')])->all();
                if (count($plan) !== (int) $a->horas_asignadas) {
                    throw ValidationException::withMessages(['asignacion' => 'Completa los bloques pendientes desde Asignaciones antes de reorganizar esta clase.']);
                }
                $a->update(['modo_programacion' => 'manual', 'bloques_manuales' => $plan]);
            }
            return $this->update($id, $nuevo + ['turno' => $nuevo['hora_inicio'] < '12:00' ? 'mañana' : 'tarde']);
        });
    }

    public function update(int $id, array $data): Horario
    {
        return DB::transaction(function () use ($id, $data) {
            app(RecuperacionHorarioService::class)->bloquearAgenda();
            $horario = Horario::findOrFail($id);
            $data = $this->normalizarDatosHorario($data);

            // Fusionar datos existentes con los nuevos para validación
            $mergedData = array_merge($horario->toArray(), $data);
            $mergedData['hora_inicio'] = $data['hora_inicio'] ?? $horario->hora_inicio->format('H:i');
            $mergedData['hora_fin'] = $data['hora_fin'] ?? $horario->hora_fin->format('H:i');

            // Validación completa (excluyendo el horario actual)
            $this->validarHorarioCompleto($mergedData, $id);

            // Mantener la elección manual al editar un bloque desde Horarios.
            $asignacion = \App\Models\ProfesorCurso::where('profesor_id', $horario->profesor_id)
                ->where('curso_id', $horario->curso_id)->where('grado_id', $horario->grado_id)
                ->where('institucion', $horario->institucion)->where('modo_programacion', 'manual')->first();
            if ($asignacion) {
                foreach (['profesor_id', 'curso_id', 'grado_id', 'aula_id', 'institucion'] as $campo) {
                    if ((string) $mergedData[$campo] !== (string) $horario->$campo) {
                        throw ValidationException::withMessages(['asignacion' => 'Cambia el profesor, curso, grado o aula desde Asignaciones para mantener todos sus bloques conectados.']);
                    }
                }
                $anterior = ['dia_semana' => $horario->dia_semana, 'hora_inicio' => $horario->hora_inicio->format('H:i'), 'hora_fin' => $horario->hora_fin->format('H:i')];
                $nuevo = array_intersect_key($mergedData, $anterior);
                if ($nuevo != $anterior) {
                    $opciones = app(HorarioGeneratorService::class)->opcionesManuales(array_merge($asignacion->toArray(), [
                        'asignacion_id' => $asignacion->id, 'periodo_academico' => $horario->periodo_academico,
                    ]));
                    if (!collect($opciones)->contains(fn ($b) => $b['disponible'] && array_intersect_key($b, $anterior) == $nuevo)) {
                        throw ValidationException::withMessages(['hora_inicio' => 'Selecciona un bloque lectivo disponible del grado. También puedes cambiar la selección desde Asignaciones.']);
                    }
                    $plan = $asignacion->bloques_manuales ?? [];
                    $indice = collect($plan)->search(fn ($b) => $b == $anterior);
                    if ($indice === false) {
                        throw ValidationException::withMessages(['asignacion' => 'Actualiza la selección de esta clase desde Asignaciones.']);
                    }
                    $plan[$indice] = $nuevo;
                    $asignacion->update(['bloques_manuales' => $plan]);
                }
            }

            // Actualizar
            $horario->update($data);

            // Cargar relaciones
            $horario->load(['profesor', 'curso', 'grado', 'aula']);

            return $horario;
        });
    }

    /**
     * Eliminar un horario y liberar su bloque
     */
    public function delete(int $id): bool
    {
        $horario = Horario::findOrFail($id);
        return (bool) $horario->forceDelete();
    }

    /**
     * Restaurar un horario eliminado
     */
    public function restore(int $id): Horario
    {
        $horario = Horario::withTrashed()->findOrFail($id);
        $horario->restore();
        $horario->load(['profesor', 'curso', 'grado', 'aula']);
        return $horario;
    }

    /**
     * Obtener horarios con filtros
     */
    public function getHorarios(array $filtros = []): Collection
    {
        $query = Horario::with(['profesor', 'curso', 'grado', 'aula'])
            ->where('estado', 'activo');

        // Filtros
        if (!empty($filtros['profesor_id'])) {
            $query->where('profesor_id', $filtros['profesor_id']);
        }

        if (!empty($filtros['grado_id'])) {
            $query->where('grado_id', $filtros['grado_id']);
        }

        if (!empty($filtros['curso_id'])) {
            $query->where('curso_id', $filtros['curso_id']);
        }

        if (!empty($filtros['aula_id'])) {
            $query->where('aula_id', $filtros['aula_id']);
        }

        if (!empty($filtros['dia_semana'])) {
            $query->where('dia_semana', $this->normalizarDiaSemana($filtros['dia_semana']));
        }

        if (!empty($filtros['turno'])) {
            $query->where('turno', $filtros['turno']);
        }

        if (!empty($filtros['institucion'])) {
            $query->where('institucion', $filtros['institucion']);
        }

        if (!empty($filtros['periodo_academico'])) {
            $query->where('periodo_academico', $filtros['periodo_academico']);
        }

        return $query->orderBy('dia_semana')
            ->orderBy('hora_inicio')
            ->get();
    }

    /**
     * Obtener horario de un profesor específico
     */
    public function getHorarioProfesor(int $profesorId, ?string $institucion = null): Collection
    {
        $query = Horario::with(['curso', 'grado', 'aula'])
            ->where('profesor_id', $profesorId)
            ->where('estado', 'activo');

        if ($institucion) {
            $query->where('institucion', $institucion);
        }

        return $query->orderBy('dia_semana')
            ->orderBy('hora_inicio')
            ->get();
    }

    /**
     * Obtener horario de un grado específico
     */
    public function getHorarioGrado(int $gradoId, ?string $institucion = null): Collection
    {
        $query = Horario::with(['profesor', 'curso', 'aula'])
            ->where('grado_id', $gradoId)
            ->where('estado', 'activo');

        if ($institucion) {
            $query->where('institucion', $institucion);
        }

        return $query->orderBy('dia_semana')
            ->orderBy('hora_inicio')
            ->get();
    }

    /**
     * Obtener estadísticas de horarios
     */
    public function getEstadisticas(?string $institucion = null): array
    {
        $query = Horario::where('estado', 'activo');

        if ($institucion) {
            $query->where('institucion', $institucion);
        }

        $total = $query->count();

        $porDia = (clone $query)->select('dia_semana', DB::raw('count(*) as total'))
            ->groupBy('dia_semana')
            ->orderBy('dia_semana')
            ->get();

        $porTurno = (clone $query)->select('turno', DB::raw('count(*) as total'))
            ->groupBy('turno')
            ->get();

        $porInstitucion = Horario::where('estado', 'activo')
            ->select('institucion', DB::raw('count(*) as total'))
            ->groupBy('institucion')
            ->get();

        return [
            'total' => $total,
            'por_dia' => $porDia,
            'por_turno' => $porTurno,
            'por_institucion' => $porInstitucion,
            'total_profesores' => (clone $query)->distinct('profesor_id')->count(),
            'total_aulas' => (clone $query)->distinct('aula_id')->count(),
            'total_grados' => (clone $query)->distinct('grado_id')->count()
        ];
    }

    /**
     * Verificar si un horario puede ser movido a otro slot
     * (Para funcionalidad de arrastrar y soltar)
     */
    public function verificarMovimiento(int $horarioId, string $nuevoDia, string $nuevaHoraInicio, string $nuevaHoraFin): array
    {
        $horario = Horario::findOrFail($horarioId);

        try {
            $data = [
                'profesor_id' => $horario->profesor_id,
                'curso_id' => $horario->curso_id,
                'grado_id' => $horario->grado_id,
                'aula_id' => $horario->aula_id,
                'dia_semana' => $nuevoDia,
                'hora_inicio' => $nuevaHoraInicio,
                'hora_fin' => $nuevaHoraFin,
                'turno' => $horario->turno,
                'institucion' => $horario->institucion,
                'tipo' => $horario->tipo,
                'semana' => $horario->semana,
                'periodo_academico' => $horario->periodo_academico
            ];

            $this->validarHorarioCompleto($data, $horarioId);

            return [
                'status' => 'success',
                'message' => 'El horario se puede mover sin conflictos',
                'data' => $data
            ];

        } catch (ValidationException $e) {
            return [
                'status' => 'error',
                'message' => 'El horario no se puede mover',
                'errores' => $e->errors()
            ];
        }
    }
}
