<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\GradoRequest;
use App\Models\Grado;
use App\Models\Horario;
use App\Models\ProfesorCurso;
use App\Services\HistorialService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GradoController extends Controller
{
    public function __construct(
        private HistorialService $historialService
    ) {
    }

    public function index(Request $request)
    {
        $query = Grado::query();

        if ($request->has('nivel')) {
            $query->where('nivel', $request->nivel);
        }

        if ($request->has('turno')) {
            $query->where('turno', $request->turno);
        }

        if ($request->has('año_academico')) {
            $query->where('año_academico', $request->año_academico);
        }

        if ($request->has('activo')) {
            $query->where('activo', $request->activo);
        }

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('nombre_completo', 'LIKE', "%{$search}%")
                  ->orWhere('codigo', 'LIKE', "%{$search}%")
                  ->orWhere('grado', 'LIKE', "%{$search}%")
                  ->orWhere('seccion', 'LIKE', "%{$search}%");
            });
        }

        $grados = $query->orderByDesc('created_at')->orderByDesc('id')
                       ->paginate($request->per_page ?? 15);

        return response()->json([
            'status' => 'success',
            'data' => $grados
        ]);
    }

    public function show($id)
    {
        $grado = Grado::with(['cursos', 'horarios'])->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $grado
        ]);
    }

    public function store(GradoRequest $request)
    {
        try {
            $grado = DB::transaction(function () use ($request) {
                    // Generar nombre completo automáticamente
                    $data = $request->validated();
                    unset($data['codigo']);
                    $data['nombre_completo'] = $this->generarNombreCompleto($data);

                    $grado = Grado::create($data);

                    $this->historialService->registrarEvento(
                        'grados',
                        'crear',
                        null,
                        $this->snapshotGrado($grado),
                        'Grado creado'
                    );

                    return $grado;
            });

            return response()->json([
                'status' => 'success',
                'message' => 'Grado creado exitosamente',
                'data' => $grado
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Error al crear el grado: ' . $e->getMessage()
            ], 500);
        }
    }

    public function update(GradoRequest $request, $id)
    {
        try {
            DB::beginTransaction();

            $grado = Grado::findOrFail($id);
            $datosAnteriores = $this->snapshotGrado($grado);

            $data = $request->validated();
            unset($data['codigo']);
            $data['nombre_completo'] = $this->generarNombreCompleto($data);

            $cambiaBaseAcademica =
                (array_key_exists('activo', $data) && !$data['activo']) ||
                ($data['nivel'] ?? $grado->nivel) !== $grado->nivel ||
                ($data['turno'] ?? $grado->turno) !== $grado->turno;

            if (
                $cambiaBaseAcademica &&
                (
                    ProfesorCurso::where('grado_id', $grado->id)->where('activo', true)->exists() ||
                    Horario::where('grado_id', $grado->id)->where('estado', 'activo')->exists()
                )
            ) {
                DB::rollBack();
                return response()->json([
                    'status' => 'error',
                    'message' => 'Para desactivar el grado o cambiar su nivel o turno, retira primero sus asignaciones y clases activas.'
                ], 422);
            }

            $plazas = $data['numero_estudiantes'] ?? $grado->numero_estudiantes;
            if ($plazas > $grado->numero_estudiantes) {
                $aulaPequena = fn ($query) => $query->where('capacidad', '<', $plazas);
                $asignacion = ProfesorCurso::where('grado_id', $grado->id)->where('activo', true)
                    ->whereHas('aula', $aulaPequena)->exists();
                $clase = Horario::where('grado_id', $grado->id)->where('estado', 'activo')
                    ->whereHas('aula', $aulaPequena)->exists();
                $recuperacion = \App\Models\RecuperacionHorario::where('estado', 'programada')
                    ->whereHas('horario', fn ($query) => $query->where('grado_id', $grado->id))
                    ->whereHas('aula', $aulaPequena)->exists();
                if ($asignacion || $clase || $recuperacion) {
                    DB::rollBack();
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Un aula en uso para este grupo tiene menos plazas. Cambia el aula antes de aumentar las plazas necesarias.',
                    ], 422);
                }
            }

            $grado->update($data);

            $this->historialService->registrarEvento(
                'grados',
                'actualizar',
                $datosAnteriores,
                $this->snapshotGrado($grado),
                'Grado actualizado'
            );

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => 'Grado actualizado exitosamente',
                'data' => $grado->fresh()
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status' => 'error',
                'message' => 'Error al actualizar el grado: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroy($id)
    {
        try {
            DB::beginTransaction();

            $grado = Grado::findOrFail($id);
            $datosAnteriores = $this->snapshotGrado($grado);

            // Verificar si tiene alumnos
            if ($grado->alumnos()->count() > 0) {
                DB::rollBack();
                return response()->json([
                    'status' => 'error',
                    'message' => 'El grado tiene registros anteriores asociados. Puedes desactivarlo si ya no se usa.'
                ], 422);
            }

            if (ProfesorCurso::where('grado_id', $grado->id)->where('activo', true)->exists()) {
                DB::rollBack();
                return response()->json([
                    'status' => 'error',
                    'message' => 'No se puede eliminar el grado porque tiene asignaciones activas'
                ], 422);
            }

            if (Horario::where('grado_id', $grado->id)->where('estado', 'activo')->exists()) {
                DB::rollBack();
                return response()->json([
                    'status' => 'error',
                    'message' => 'No se puede eliminar el grado porque tiene horarios activos'
                ], 422);
            }

            $grado->delete();

            $this->historialService->registrarEvento(
                'grados',
                'eliminar',
                $datosAnteriores,
                null,
                'Grado eliminado'
            );

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => 'Grado eliminado exitosamente'
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status' => 'error',
                'message' => 'Error al eliminar el grado: ' . $e->getMessage()
            ], 500);
        }
    }

    public function estadisticas()
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'total' => Grado::count(),
                'activos' => Grado::where('activo', true)->count(),
                'por_nivel' => Grado::select('nivel', DB::raw('count(*) as total'))
                                    ->groupBy('nivel')
                                    ->get(),
                'por_turno' => Grado::select('turno', DB::raw('count(*) as total'))
                                    ->groupBy('turno')
                                    ->get(),
            ]
        ]);
    }

    public function restore($id)
    {
        try {
            DB::beginTransaction();
            $grado = Grado::withTrashed()->findOrFail($id);
            $datosAnteriores = $this->snapshotGrado($grado);

            $grado->restore();

            $this->historialService->registrarEvento(
                'grados',
                'restaurar',
                $datosAnteriores,
                $this->snapshotGrado($grado),
                'Grado restaurado'
            );

            DB::commit();

            return response()->json([
                'status' => 'success',
                'message' => 'Grado restaurado exitosamente',
                'data' => $grado
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status' => 'error',
                'message' => 'Error al restaurar el grado: ' . $e->getMessage()
            ], 500);
        }
    }

    private function generarNombreCompleto($data)
    {
        return "{$data['nivel']} - {$data['grado']} {$data['seccion']}";
    }

    /**
     * Snapshot del grado para el historial.
     */
    private function snapshotGrado(Grado $grado): array
    {
        return array_merge($grado->toArray(), [
            'modulo' => 'grados',
            'tipo_registro' => 'grado',
            'grado_nombre' => $grado->nombre_completo,
        ]);
    }
}
