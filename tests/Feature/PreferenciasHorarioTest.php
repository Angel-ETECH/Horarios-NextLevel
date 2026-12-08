<?php

namespace Tests\Feature;

use App\Models\{Aula, Curso, Grado, Horario, Profesor};
use App\Services\HorarioRecesoService;

class PreferenciasHorarioTest extends ProgramacionAsignacionTest
{
    protected function setUp(): void
    {
        parent::setUp();
        (require database_path('migrations/2026_11_25_000001_create_preferencias_horario.php'))->up();
    }

    public function test_jornada_visual_del_profesor_conserva_el_otro_turno_y_las_clases(): void
    {
        (require database_path('migrations/2026_11_27_000001_add_horas_referencia_to_profesores.php'))->up();
        $this->crearClase();
        $profesor = Profesor::firstOrFail();
        $ruta = '/api/referencias-profesores/'.$profesor->id;
        $this->putJson($ruta, ['horas_referencia' => ['14:00 - 15:00']])->assertOk();
        $clases = Horario::orderBy('id')->get()->toArray();
        $this->putJson($ruta.'/jornadas/manana', [
            'inicio' => '07:30', 'fin' => '09:00', 'duracion' => 45,
        ])->assertOk()->assertJsonPath('data', ['07:30 - 08:15', '08:15 - 09:00', '14:00 - 15:00']);
        $this->assertSame($clases, Horario::orderBy('id')->get()->toArray());
        $this->putJson($ruta.'/jornadas/manana', [
            'inicio' => '07:30', 'fin' => '13:00', 'duracion' => 45,
        ])->assertUnprocessable()->assertJsonValidationErrors('fin');
        $this->assertSame(['07:30 - 08:15', '08:15 - 09:00', '14:00 - 15:00'], $profesor->fresh()->horas_referencia);
    }

    public function test_jornadas_visuales_son_independientes_y_conservan_las_clases(): void
    {
        $this->crearClase();
        $antes = Horario::get()->toArray();
        $manana = ['inicio' => '07:30', 'fin' => '13:00', 'duracion' => 45];
        $tarde = ['inicio' => '14:00', 'fin' => '18:00', 'duracion' => 90];
        $this->putJson('/api/referencias-horario/primaria/jornadas/manana', $manana)->assertOk();
        $this->putJson('/api/referencias-horario/primaria/jornadas/tarde', $tarde)->assertOk();
        $this->putJson('/api/referencias-horario/primaria/jornadas/tarde', [...$tarde, 'duracion' => 0])
            ->assertUnprocessable()->assertJsonValidationErrors('duracion');
        $this->getJson('/api/publico/referencias-horario')->assertOk()
            ->assertJsonPath('data.0.jornadas.manana', $manana)
            ->assertJsonPath('data.0.jornadas.tarde', $tarde)
            ->assertJsonPath('data.1.jornadas', [])
            ->assertJsonPath('data.2.jornadas', []);
        $this->assertSame($antes, Horario::get()->toArray());
    }
    public function test_un_grado_puede_personalizar_sus_horas_y_volver_al_nivel(): void
    {
        (require database_path('migrations/2026_12_08_000001_add_horas_referencia_to_grados.php'))->up();
        $this->crearClase();
        $grado = Grado::firstOrFail();
        $ruta = '/api/referencias-grados/'.$grado->id;
        $rangos = ['08:00 - 08:45'];
        $antes = Horario::get()->toArray();

        $this->putJson($ruta, ['horas_referencia' => $rangos])->assertOk();
        $this->putJson('/api/referencias-horario/primaria/horas', ['horas_referencia' => ['07:00 - 07:45']])->assertOk();
        $this->assertSame($rangos, $grado->fresh()->horas_referencia);
        $this->putJson($ruta, ['usar_nivel' => true])->assertOk();
        $this->assertNull($grado->fresh()->horas_referencia);
        $this->assertSame($antes, Horario::get()->toArray());
    }

    public function test_referencias_visuales_no_modifican_clases_y_son_independientes(): void
    {
        $this->crearClase();
        $antes = Horario::get()->toArray();
        $data = ['horas_referencia' => ['07:00', '07:40', '08:20'], 'recesos' => config('horarios.recesos_fijos.colegio.primaria')];
        $this->putJson('/api/referencias-horario/primaria', $data)->assertOk();
        $this->assertSame($antes, Horario::get()->toArray());
        $preferencias = $this->getJson('/api/publico/referencias-horario')->assertOk()->json('data');
        $this->assertSame($data['horas_referencia'], $preferencias[0]['horas_referencia']);
        $this->assertSame([], $preferencias[1]['horas_referencia']);
        $this->assertSame([], $preferencias[2]['horas_referencia']);
    }

    public function test_editar_rangos_visuales_solo_cambia_la_columna_del_nivel(): void
    {
        $this->crearClase();
        $antes = Horario::get()->toArray();
        $rangos = ['07:00 - 07:40', '07:40 - 08:20'];
        $this->putJson('/api/referencias-horario/primaria/horas', ['horas_referencia' => $rangos])
            ->assertOk()->assertJsonPath('data.horas_referencia', $rangos)
            ->assertJsonPath('data.recesos', config('horarios.recesos_fijos.colegio.primaria'));
        $this->assertSame($antes, Horario::get()->toArray());
        $this->putJson('/api/referencias-horario/primaria/horas', ['horas_referencia' => ['08:00 - 07:00']])
            ->assertUnprocessable()->assertJsonValidationErrors('horas_referencia');
        $this->assertSame($antes, Horario::get()->toArray());
        $this->assertSame([], $this->getJson('/api/publico/referencias-horario')->json('data.1.horas_referencia'));
    }

    public function test_receso_que_invade_clase_es_rechazado_sin_alterar_datos(): void
    {
        $this->crearClase();
        $antes = Horario::get()->toArray();
        $this->putJson('/api/referencias-horario/primaria', [
            'horas_referencia' => [], 'recesos' => [['nombre' => 'Descanso', 'hora_inicio' => '07:15', 'hora_fin' => '07:30']],
        ])->assertUnprocessable()->assertJsonValidationErrors('recesos');
        $this->assertSame($antes, Horario::get()->toArray());
        $this->assertDatabaseCount('preferencias_horario', 0);
    }

    public function test_recesos_editables_se_usan_al_validar_clases_y_referencias_desordenadas_se_rechazan(): void
    {
        $data = ['horas_referencia' => ['07:00', '08:00'], 'recesos' => [['nombre' => 'Descanso nuevo', 'hora_inicio' => '09:00', 'hora_fin' => '09:20']]];
        $this->putJson('/api/referencias-horario/primaria', $data)->assertOk();
        $r = app(HorarioRecesoService::class)->recesosVigentes('colegio', 'primaria');
        $this->assertCount(1, $r);
        $this->assertSame('Descanso nuevo', $r->first()->nombre);
        $this->putJson('/api/referencias-horario/primaria', array_replace($data, ['horas_referencia' => ['08:00', '07:00']]))
            ->assertUnprocessable()->assertJsonValidationErrors('horas_referencia');
        try {
            app(HorarioRecesoService::class)->validarNoChocaConReceso('colegio', 'primaria', 'mañana', '09:05', '09:15');
            $this->fail('Debe impedir asignar durante el nuevo receso.');
        } catch (\Illuminate\Validation\ValidationException $e) { $this->assertArrayHasKey('receso', $e->errors()); }
    }

    public function test_imagen_publica_por_grado_incluye_cursos_y_horas(): void
    {
        $this->crearClase();
        $data = $this->getJson('/api/publico/horario/grado/'.Grado::first()->id.'/imagen?institucion=colegio')->assertOk()->json('data');
        $this->assertStringContainsString('Matemáticas', $data['html']);
        $this->assertStringNotContainsString('<th>Hora</th>', $data['html']);
        $this->assertStringNotContainsString('class="time-cell"', $data['html']);
        $this->assertStringContainsString('07:00–07:45', $data['html']);
        $this->assertStringEndsWith('.png', $data['nombre_archivo']);
    }

    public function test_imagen_profesor_conserva_los_siete_dias_por_turno_y_las_horas_exactas(): void
    {
        $this->crearClase();
        $segunda = Horario::first()->replicate();
        $segunda->hora_inicio = '07:45';
        $segunda->hora_fin = '08:30';
        $segunda->save();
        $mediaManana = Horario::first()->replicate();
        $mediaManana->hora_inicio = '09:15';
        $mediaManana->hora_fin = '10:00';
        $mediaManana->save();
        $tarde = Horario::first()->replicate();
        $tarde->dia_semana = 'miércoles';
        $tarde->hora_inicio = '12:00';
        $tarde->hora_fin = '12:45';
        $tarde->save();
        $html = $this->getJson('/api/publico/horario/profesor/'.Profesor::first()->id.'/imagen?institucion=colegio')
            ->assertOk()->json('data.html');
        $this->assertStringContainsString('Mañana <small>3 clases', $html);
        $this->assertStringContainsString('Tarde <small>1 clase', $html);
        $this->assertSame(2, substr_count($html, '<h3 class="profesor-cabecera">Domingo</h3>'));
        $this->assertSame(4, substr_count($html, '<article class="profesor-bloque'));
        preg_match_all('/class="profesor-hora">([0-9]+)</', $html, $horas);
        $this->assertSame(['7', '9', '12'], $horas[1]);
        $this->assertStringContainsString('12:00–12:45', $html);
        $this->assertStringContainsString('07:00–07:45', $html);
        $this->assertStringContainsString('07:45–08:30', $html);
    }

    public function test_recesos_no_invaden_recuperaciones_y_no_se_superponen(): void
    {
        $this->crearClase();
        \App\Models\RecuperacionHorario::create([
            'horario_id' => Horario::first()->id, 'aula_id' => Aula::first()->id,
            'fecha_original' => '2026-11-24', 'fecha_recuperacion' => '2026-11-28',
            'hora_inicio' => '14:00', 'hora_fin' => '14:45', 'motivo' => 'Prueba', 'original' => [],
        ]);
        $this->putJson('/api/referencias-horario/primaria', [
            'horas_referencia' => [], 'recesos' => [['nombre' => 'Tarde', 'hora_inicio' => '14:10', 'hora_fin' => '14:30']],
        ])->assertUnprocessable()->assertJsonValidationErrors('recesos');
        $this->putJson('/api/referencias-horario/academia', [
            'horas_referencia' => [], 'recesos' => [
                ['nombre' => 'Uno', 'hora_inicio' => '09:00', 'hora_fin' => '09:30'],
                ['nombre' => 'Dos', 'hora_inicio' => '09:20', 'hora_fin' => '09:40'],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('recesos');
        $this->assertDatabaseCount('preferencias_horario', 0);
    }

    private function crearClase(): void
    {
        Horario::create(['profesor_id' => Profesor::first()->id, 'curso_id' => Curso::first()->id,
            'grado_id' => Grado::first()->id, 'aula_id' => Aula::first()->id,
            'institucion' => 'colegio', 'dia_semana' => 'martes', 'hora_inicio' => '07:00', 'hora_fin' => '07:45',
            'estado' => 'activo', 'tipo' => 'regular', 'turno' => 'mañana', 'periodo_academico' => '2026']);
    }
}
