<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PreferenciasHorarioService;
use Illuminate\Http\Request;

class PreferenciasHorarioController extends Controller
{
    public function index(PreferenciasHorarioService $service)
    {
        return response()->json(['data' => collect(['primaria', 'secundaria', 'academia'])->map(fn ($nivel) => $service->obtener($nivel))]);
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

    public function updateProfesor(Request $request, \App\Models\Profesor $profesor, PreferenciasHorarioService $service)
    {
        $horas = $this->rangosVisuales($request);
        $service->validarHoras($horas);
        $profesor->horas_referencia = $horas;
        $profesor->save();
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
