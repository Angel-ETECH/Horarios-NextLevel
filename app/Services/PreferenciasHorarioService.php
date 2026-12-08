<?php

namespace App\Services;

use App\Models\Horario;
use App\Models\RecuperacionHorario;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class PreferenciasHorarioService
{
    public function obtener(string $nivel): array
    {
        $fila = Schema::hasTable('preferencias_horario')
            ? DB::table('preferencias_horario')->where('nivel', $nivel)->first() : null;
        $institucion = $nivel === 'academia' ? 'academia' : 'colegio';
        return ['nivel' => $nivel,
            'horas_referencia' => $fila?->horas_referencia ? json_decode($fila->horas_referencia, true) : [],
            'recesos' => $fila && $fila->recesos !== null ? json_decode($fila->recesos, true)
                : config("horarios.recesos_fijos.$institucion.$nivel", []),
        ];
    }

    public function jornadas(string $nivel): array
    {
        if (!Schema::hasTable('preferencias_horario')) return [];

        return DB::table('preferencias_horario')
            ->whereIn('nivel', ["$nivel-manana", "$nivel-tarde"])
            ->pluck('horas_referencia', 'nivel')
            ->mapWithKeys(fn ($valor, $clave) => [
                substr($clave, strlen($nivel) + 1) => json_decode($valor, true),
            ])->all();
    }

    public function guardarJornada(string $nivel, string $turno, array $jornada): void
    {
        $ahora = now();
        DB::table('preferencias_horario')->upsert([[
            'nivel' => "$nivel-$turno",
            'horas_referencia' => json_encode($jornada),
            'created_at' => $ahora,
            'updated_at' => $ahora,
        ]], ['nivel'], ['horas_referencia', 'updated_at']);
    }

    public function recesosParaExportacion(array $filtros): array
    {
        if (ExportService::tipoConsulta($filtros) !== 'grado') {
            return [];
        }
        $nivel = \App\Models\Grado::whereKey($filtros['grado_id'])->value('nivel');
        return $nivel ? collect($this->obtener($nivel)['recesos'])->sortBy('hora_inicio')->values()->all() : [];
    }

    public function validarHoras(array $horas): void
    {
        $ultimoFin = null;
        foreach ($horas as $hora) {
            $rango = explode(' - ', $hora);
            if (count($rango) === 2) {
                if ($rango[0] >= $rango[1] || ($ultimoFin && $rango[0] < $ultimoFin)) {
                    throw ValidationException::withMessages(['horas_referencia' => 'Los rangos visuales deben estar ordenados, sin superponerse y con inicio anterior al fin.']);
                }
                $ultimoFin = $rango[1];
            }
        }
        if ($horas !== array_values(array_unique($horas)) || $horas !== collect($horas)->sort()->values()->all()) {
            throw ValidationException::withMessages(['horas_referencia' => 'Las horas de referencia deben ser únicas y estar en orden cronológico.']);
        }
    }

    public function guardar(string $nivel, array $data): array
    {
        return DB::transaction(function () use ($nivel, $data) {
            app(RecuperacionHorarioService::class)->bloquearAgenda();
            $horas = $data['horas_referencia'] ?? $this->obtener($nivel)['horas_referencia'];
            $this->validarHoras($horas);
            $anteriorFin = null;
            $recesosCambiaron = $data['recesos'] !== $this->obtener($nivel)['recesos'];
            foreach ($data['recesos'] as $receso) {
                if ($receso['hora_inicio'] < '07:00' || $receso['hora_fin'] > '20:00') {
                    throw ValidationException::withMessages(['recesos' => 'Los recesos deben estar entre las 07:00 y las 20:00.']);
                }
                if ($receso['hora_inicio'] >= $receso['hora_fin'] || ($anteriorFin && $receso['hora_inicio'] < $anteriorFin)) {
                    throw ValidationException::withMessages(['recesos' => 'Ordena los recesos, sin superponerlos y con inicio anterior al fin.']);
                }
                $anteriorFin = $receso['hora_fin'];
                if (!$recesosCambiaron) continue;
                $clase = Horario::with(['curso', 'grado'])->where('estado', 'activo')
                    ->whereHas('grado', fn ($q) => $q->where('nivel', $nivel))
                    ->whereTime('hora_inicio', '<', $receso['hora_fin'])->whereTime('hora_fin', '>', $receso['hora_inicio'])->first();
                if ($clase) {
                    throw ValidationException::withMessages(['recesos' => 'El receso invade '.$clase->curso->nombre.', '.$clase->grado->nombre_completo
                        .', '.$clase->dia_semana.' '.$clase->hora_inicio->format('H:i').'–'.$clase->hora_fin->format('H:i').'. No se modificó ninguna clase.']);
                }
                if (Schema::hasTable('recuperaciones_horario')) {
                    $recuperacion = RecuperacionHorario::where('estado', 'programada')
                        ->whereHas('horario.grado', fn ($q) => $q->where('nivel', $nivel))
                        ->whereTime('hora_inicio', '<', $receso['hora_fin'])->whereTime('hora_fin', '>', $receso['hora_inicio'])->first();
                    if ($recuperacion) throw ValidationException::withMessages(['recesos' => 'El receso invade una recuperación programada. Revisa sus horas antes de guardar.']);
                }
            }
            DB::table('preferencias_horario')->updateOrInsert(['nivel' => $nivel], [
                'horas_referencia' => json_encode($horas), 'recesos' => json_encode($data['recesos']),
                'updated_at' => now(), 'created_at' => now(),
            ]);
            return $this->obtener($nivel);
        });
    }

    public function guardarHoras(string $nivel, array $horas): array
    {
        return DB::transaction(function () use ($nivel, $horas) {
            app(RecuperacionHorarioService::class)->bloquearAgenda();
            return $this->guardar($nivel, ['horas_referencia' => $horas, 'recesos' => $this->obtener($nivel)['recesos']]);
        });
    }
}
