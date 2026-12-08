<details id="panel-jornada-visual" hidden class="horario-preferencia group rounded-2xl border border-slate-200 bg-white">
    <summary class="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b3a6b] sm:px-5">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-[#0F2749]" aria-hidden="true">
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>
        </span>
        <span class="min-w-0 flex-1">
            <strong class="block text-sm font-bold text-[#0F2749]" data-jornada-titulo>Editar jornadas visuales</strong>
            <span data-jornada-descripcion class="mt-0.5 block text-sm leading-snug text-slate-600">Ajusta la columna Hora. Las clases mantienen su horario.</span>
        </span>
        <svg class="size-4 shrink-0 text-slate-500 group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <form id="form-jornada-visual" class="space-y-4 border-t border-slate-200 px-4 py-4 sm:px-5">
        <div class="grid gap-3 sm:grid-cols-2">
            <div data-jornada-nivel>
                <select id="jornada-nivel" name="nivel" hidden tabindex="-1" aria-hidden="true">
                    <option value="primaria">Primaria</option><option value="secundaria">Secundaria</option><option value="academia">Academia</option>
                </select>
                <div class="horario-custom-select" data-horario-select="jornada-nivel" data-label="Nivel"
                    data-placeholder="Selecciona un nivel" data-icon="grado" data-sin-busqueda></div>
            </div>
            <div data-jornada-profesor hidden>
                <select id="jornada-profesor" name="profesor" hidden tabindex="-1" aria-hidden="true"></select>
                <div class="horario-custom-select" data-horario-select="jornada-profesor" data-label="Profesor"
                    data-placeholder="Selecciona un profesor" data-icon="profesor"></div>
            </div>
            <div>
                <select id="jornada-turno" name="turno" hidden tabindex="-1" aria-hidden="true">
                    <option value="manana">Mañana</option><option value="tarde">Tarde</option>
                </select>
                <div class="horario-custom-select" data-horario-select="jornada-turno" data-label="Turno"
                    data-placeholder="Selecciona un turno" data-icon="turno" data-sin-busqueda></div>
            </div>
        </div>
        <fieldset class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <legend class="mb-2 text-sm font-semibold text-slate-800">Horas de referencia</legend>
            <label class="grid min-w-0 gap-1 text-sm font-semibold">Desde
                <input name="inicio" type="time" required class="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 tabular-nums focus-visible:outline-2 focus-visible:outline-[#1b3a6b] disabled:bg-slate-50 disabled:text-slate-500">
            </label>
            <label class="grid min-w-0 gap-1 text-sm font-semibold">Hasta
                <input name="fin" type="time" required class="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 tabular-nums focus-visible:outline-2 focus-visible:outline-[#1b3a6b] disabled:bg-slate-50 disabled:text-slate-500">
            </label>
            <label class="col-span-2 grid min-w-0 gap-1 text-sm font-semibold sm:col-span-1">Minutos por bloque
                <input name="duracion" type="number" min="5" max="180" required class="min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 tabular-nums focus-visible:outline-2 focus-visible:outline-[#1b3a6b] disabled:bg-slate-50 disabled:text-slate-500">
            </label>
        </fieldset>
        <div data-jornada-vista-previa hidden class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p class="mb-2 text-sm font-semibold text-slate-800">Así se verá la columna Hora</p>
            <ul class="flex flex-wrap gap-2 text-xs font-semibold tabular-nums text-[#0F2749]"></ul>
        </div>
        <div class="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <button type="submit" class="min-h-11 w-full rounded-lg bg-[#0F2749] sm:w-auto px-4 py-2 font-semibold text-white disabled:opacity-50">Guardar jornada visual</button>
            <p role="status" class="text-sm text-slate-700 data-[error=true]:text-red-700"></p>
        </div>
    </form>
</details>

<details id="preferencias-horario" class="horario-preferencia group rounded-2xl border border-slate-200 bg-white">
    <summary class="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b3a6b] sm:px-5">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-[#0F2749]" aria-hidden="true">
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 9v6m4-6v6"/></svg>
        </span>
        <span class="min-w-0 flex-1">
            <strong class="block text-sm font-bold text-[#0F2749]">Editar recesos por nivel</strong>
            <span class="mt-0.5 block text-sm leading-snug text-slate-600">Configura las pausas según el nivel.</span>
        </span>
        <svg class="size-4 shrink-0 text-slate-500 group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <form id="form-preferencias-horario" class="space-y-4 border-t border-slate-200 px-4 py-4 sm:px-5">
        <div><label for="preferencias-nivel" class="block text-sm font-semibold">Nivel</label>
            <div class="relative mt-2 max-w-sm" id="preferencias-selector">
                <select id="preferencias-nivel" hidden tabindex="-1" aria-hidden="true"><option value="primaria">Primaria</option><option value="secundaria">Secundaria</option><option value="academia">Academia</option></select>
                <button id="preferencias-nivel-boton" type="button" aria-expanded="false" aria-controls="preferencias-nivel-opciones" class="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-[#0F2749] focus-visible:outline-2 focus-visible:outline-[#1b3a6b]">
                    <span id="preferencias-nivel-texto">Primaria</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div id="preferencias-nivel-opciones" hidden class="absolute z-30 mt-2 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                    @foreach(['primaria' => 'Primaria', 'secundaria' => 'Secundaria', 'academia' => 'Academia'] as $valor => $texto)
                        <button type="button" data-preferencia-nivel="{{ $valor }}" class="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#0F2749] hover:bg-blue-50 focus-visible:bg-blue-50">{{ $texto }}</button>
                    @endforeach
                </div>
            </div></div>
        <fieldset><legend class="mb-2 font-semibold">Recesos del nivel</legend><div id="preferencias-recesos" class="space-y-2"></div>
            <button type="button" id="preferencias-agregar" class="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm">Agregar receso</button></fieldset>
        <button id="preferencias-guardar" class="rounded-lg bg-[#0F2749] px-4 py-2 font-semibold text-white" disabled>Guardar recesos</button>
        <p id="preferencias-estado" role="status" class="text-sm text-slate-700 empty:hidden data-[error=true]:text-red-700"></p>
    </form>
</details>

<dialog id="editar-horas-dialogo" aria-labelledby="editar-horas-titulo" class="m-auto max-h-[90dvh] overflow-y-auto w-[min(94vw,560px)] rounded-2xl border border-slate-200 bg-white p-6 text-[#0F2749] shadow-xl">
    <form id="editar-horas-formulario" class="space-y-4">
        <h2 id="editar-horas-titulo" class="text-xl font-bold">Editar columna Hora</h2>
        <p class="text-sm text-slate-600">Son referencias visuales de la columna Hora. Cambiarlas no mueve cursos ni modifica sus horas, duraciones, disponibilidad o recesos.</p>
        <button type="button" id="editar-horas-usar-nivel" class="text-sm font-semibold underline" hidden>Volver a usar las horas del nivel</button>
        <div id="editar-horas-filas" class="max-h-[50vh] space-y-3 overflow-y-auto"></div>
        <button type="button" id="editar-horas-agregar" class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">Agregar rango</button>
        <p id="editar-horas-error" role="alert" class="text-sm text-red-700"></p>
        <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" id="editar-horas-cancelar" class="rounded-lg border border-slate-200 px-4 py-2">Cancelar</button>
            <button id="editar-horas-guardar" class="rounded-lg bg-[#0F2749] px-4 py-2 font-semibold text-white">Guardar referencias</button>
        </div>
    </form>
</dialog>
