<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PreferenciasHorarioService;
use Illuminate\Http\Request;

class PreferenciasHorarioController extends Controller
{
    public function index(PreferenciasHorarioService $service)
    {
        return response()->json(['data' => collect(['primaria', 'secundaria', 'academia'])->map(fn ($nivel) => $service->obtener($nivel) + ['jornadas' => $service->jornadas($nivel)])]);
    }
    public function update(Request $request, string $nivel, PreferenciasHorarioService $service)
    {
        abort_unless(in_array($nivel, ['primaria', 'secundaria', 'academia'], true), 404);
        $data = $request->validate([
            'horas_referencia' => 'sometimes|array|max:30', 'horas_referencia.*' => ['required', 'regex:/^([01][0-9]|2[0-3]):[0-5][0-9]( - ([01][0-9]|2[0-3]):[0-5][0-9])?$/'],
            'recesos' => 'present|array|max:6', 'recesos.*.nombre' => 'required|string|max:80',
            'recesos.*.hora_inicio' => 'required|date_format:H:i', 'recesos.*.hora_fin' => 'required|date_format:H:i',
        ]);
        return response()->json(['data' => $service->guardar($nivel, $data), 'message' => 'Recesos guardados.']);
    }

    public function referenciasProfesores()
    {
        return response()->json(['data' => \App\Models\Profesor::whereNotNull('horas_referencia')->pluck('horas_referencia', 'id')]);
    }

    public function updateProfesor(Request $request, int $profesor, PreferenciasHorarioService $service)
    {
        $profesor = \App\Models\Profesor::findOrFail($profesor);
        $horas = $this->rangosVisuales($request);
        $service->validarHoras($horas);
        $profesor->horas_referencia = $horas;
        $profesor->save();
        return response()->json(['data' => $horas]);
    }

    public function updateJornadaProfesor(Request $request, int $profesor, string $turno, PreferenciasHorarioService $service)
    {
        abort_unless(in_array($turno, ['manana', 'tarde'], true), 404);
        $jornada = $this->validarJornada($request, $turno);
        if ($turno === 'manana' && $jornada['fin'] > '12:00') {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'fin' => 'La jornada visual de mañana puede terminar como máximo a las 12:00.',
            ]);
        }
        $inicio = \Carbon\CarbonImmutable::createFromFormat('!H:i', $jornada['inicio']);
        $fin = \Carbon\CarbonImmutable::createFromFormat('!H:i', $jornada['fin']);
        $rangos = [];
        while ($inicio->lt($fin)) {
            $siguiente = $inicio->addMinutes((int) $jornada['duracion'])->min($fin);
            $rangos[] = $inicio->format('H:i').' - '.$siguiente->format('H:i');
            $inicio = $siguiente;
        }

        return \Illuminate\Support\Facades\DB::transaction(function () use ($profesor, $turno, $rangos, $service) {
            $profesor = \App\Models\Profesor::lockForUpdate()->findOrFail($profesor);
            $otroTurno = array_filter($profesor->horas_referencia ?? [], fn ($rango) =>
                (substr($rango, 0, 5) < '12:00') !== ($turno === 'manana')
            );
            $horas = [...$otroTurno, ...$rangos];
            sort($horas);
            if (count($horas) > 30) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'duracion' => 'Aumenta la duración o acorta la jornada para tener como máximo 30 rangos visuales en total.',
                ]);
            }
            $service->validarHoras($horas);
            $profesor->horas_referencia = $horas;
            $profesor->save();
            return response()->json(['data' => $horas]);
        });
    }

    public function updateJornada(Request $request, string $nivel, string $turno, PreferenciasHorarioService $service)
    {
        abort_unless(in_array($nivel, ['primaria', 'secundaria', 'academia'])
            && in_array($turno, ['manana', 'tarde']), 404);
        $jornada = $this->validarJornada($request, $turno);
        $service->guardarJornada($nivel, $turno, $jornada);

        return response()->json(['data' => $jornada]);
    }

    private function validarJornada(Request $request, string $turno): array
    {
        $jornada = $request->validate([
            'inicio' => 'required|date_format:H:i',
            'fin' => 'required|date_format:H:i|after:inicio',
            'duracion' => 'required|integer|min:5|max:180',
        ]);
        if ($turno === 'tarde' && $jornada['inicio'] < '12:00') {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'inicio' => 'Para la tarde, ingresa la hora en formato de 24 horas. Por ejemplo, 13:00 para la 1 de la tarde.',
            ]);
        }
        if ($turno === 'manana' && $jornada['inicio'] >= '12:00') {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'inicio' => 'La jornada de mañana debe comenzar antes de las 12:00.',
            ]);
        }
        return $jornada;
    }

    public function updateGrado(Request $request, int $grado, PreferenciasHorarioService $service)
    {
        $grado = \App\Models\Grado::findOrFail($grado);
        $horas = $request->boolean('usar_nivel') ? null : $this->rangosVisuales($request);
        if ($horas !== null) $service->validarHoras($horas);
        $grado->horas_referencia = $horas;
        $grado->save();
        return response()->json(['data' => $horas]);
    }

    public function updateHoras(Request $request, string $nivel, PreferenciasHorarioService $service)
    {
        abort_unless(in_array($nivel, ['primaria', 'secundaria', 'academia'], true), 404);
        return response()->json(['data' => $service->guardarHoras($nivel, $this->rangosVisuales($request))]);
    }

    private function rangosVisuales(Request $request): array
    {
        $data = $request->validate([
            'horas_referencia' => 'present|array|max:30',
            'horas_referencia.*' => ['required', 'regex:/^([01][0-9]|2[0-3]):[0-5][0-9] - ([01][0-9]|2[0-3]):[0-5][0-9]$/'],
        ]);
        return $data['horas_referencia'];
    }
}
