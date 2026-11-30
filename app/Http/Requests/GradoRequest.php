<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Carbon;

class GradoRequest extends FormRequest
{
    use \App\Http\Requests\Concerns\CodigoGeneradoPorServidor;
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $gradoId = $this->route('id');
        $currentYear = Carbon::now()->year;

        return [
            'codigo' => ['sometimes', 'string', 'max:20', Rule::unique('grados')->ignore($gradoId)],
            'nivel' => 'required|in:primaria,secundaria,academia',
            'grado' => 'required|string|max:20',
            'seccion' => 'required|string|max:5',
            'capacidad_maxima' => 'sometimes|required|integer|min:1|max:200',
            'numero_estudiantes' => 'sometimes|required|integer|min:0|max:200',
            'año_academico' => [
                'required',
                'integer',
                'min:' . ($currentYear - 1), // Permite año anterior
                'max:' . ($currentYear + 5),  // Permite hasta 5 años futuros
            ],
            'turno' => 'required|in:mañana,tarde,noche,completo',
            'activo' => 'boolean'
        ];
    }

    public function messages(): array
    {
        return [
            'codigo.unique' => 'El código del grado ya está registrado',
            'numero_estudiantes.max' => 'Indica hasta 200 plazas para el grupo.',
            'año_academico.min' => 'Indica un año académico vigente o el año anterior.',
        ];
    }

    public function withValidator($validator)
    {
        $validator->after(function ($validator) {
            if ($this->has('capacidad_maxima') && $this->numero_estudiantes > $this->capacidad_maxima) {
                $validator->errors()->add(
                    'numero_estudiantes',
                    'Las plazas necesarias no pueden superar la capacidad indicada.'
                );
            }
        });
    }
}
