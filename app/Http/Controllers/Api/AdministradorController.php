<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdministradorController extends Controller
{
    public function acceso(Request $request)
    {
        return response()->json(['administrador_principal' => (bool) $request->user()->administrador_principal]);
    }

    public function index(Request $request)
    {
        abort_unless(User::whereKey($request->user()->id)->where('administrador_principal', true)->exists(), 403);
        return response()->json(['data' => User::orderByDesc('administrador_principal')->orderBy('name')
            ->get(['id', 'name', 'email', 'administrador_principal'])]);
    }

    public function store(Request $request)
    {
        return $this->comoPrincipal($request, function () use ($request) {
            User::create($this->datos($request));
            return response()->noContent(201);
        });
    }

    public function update(Request $request, User $administrador)
    {
        return $this->comoPrincipal($request, function () use ($request, $administrador) {
            $administrador->refresh();
            $datos = $this->datos($request, $administrador);
            $administrador->fill($datos)->save();
            if (isset($datos['password']) && !$administrador->administrador_principal) {
                $administrador->tokens()->delete();
            }
            return response()->noContent();
        });
    }

    public function destroy(Request $request, User $administrador)
    {
        return $this->comoPrincipal($request, function (User $principal) use ($administrador) {
            abort_if($principal->is($administrador), 422, 'Transfiere el rol principal antes de eliminar esta cuenta.');
            $administrador->tokens()->delete();
            $administrador->delete();
            return response()->noContent();
        });
    }

    public function transferir(Request $request, User $administrador)
    {
        return $this->comoPrincipal($request, function (User $principal) use ($request, $administrador) {
            abort_if($principal->is($administrador), 422, 'Selecciona otro administrador.');
            $request->validate(['password' => ['required', 'string']]);
            if (!Hash::check($request->input('password'), $principal->password)) {
                throw ValidationException::withMessages(['password' => 'Tu contraseña actual es incorrecta.']);
            }

            $destino = User::findOrFail($administrador->id);
            $principal->forceFill(['administrador_principal' => null])->save();
            $destino->forceFill(['administrador_principal' => true])->save();
            return response()->noContent();
        });
    }

    private function comoPrincipal(Request $request, callable $accion)
    {
        return DB::transaction(function () use ($request, $accion) {
            $principal = User::whereKey($request->user()->id)->lockForUpdate()->first();
            abort_unless($principal?->administrador_principal, 403);
            return $accion($principal);
        });
    }

    private function datos(Request $request, ?User $administrador = null): array
    {
        $correo = Rule::unique('users', 'email');
        if ($administrador) {
            $correo->ignore($administrador);
        }

        $datos = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', $correo],
            'password' => [$administrador ? 'nullable' : 'required', 'string', 'min:8'],
        ]);
        if (empty($datos['password'])) {
            unset($datos['password']);
        }
        return $datos;
    }
}
