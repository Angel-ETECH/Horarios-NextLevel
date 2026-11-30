<details id="preferencias-horario" class="rounded-2xl border border-slate-200 bg-white p-5">
    <summary class="cursor-pointer font-bold text-[#0F2749]">Editar recesos por nivel</summary>
    <p class="my-3 text-sm text-slate-500">Selecciona el nivel y ajusta sus descansos.</p>
    <form id="form-preferencias-horario" class="space-y-4">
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
        <p id="preferencias-estado" role="status" class="text-sm text-slate-600"></p>
    </form>
</details>

<dialog id="editar-horas-dialogo" class="m-auto w-[min(94vw,560px)] rounded-2xl border border-slate-200 bg-white p-6 text-[#0F2749] shadow-xl">
    <form id="editar-horas-formulario" class="space-y-4">
        <h2 id="editar-horas-titulo" class="text-xl font-bold">Editar columna Hora</h2>
        <p class="text-sm text-slate-600">Son referencias visuales de la columna Hora. Cambiarlas no mueve cursos ni modifica sus horas, duraciones, disponibilidad o recesos.</p>
        <div id="editar-horas-filas" class="max-h-[50vh] space-y-3 overflow-y-auto"></div>
        <button type="button" id="editar-horas-agregar" class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">Agregar rango</button>
        <p id="editar-horas-error" role="alert" class="text-sm text-red-700"></p>
        <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" id="editar-horas-cancelar" class="rounded-lg border border-slate-200 px-4 py-2">Cancelar</button>
            <button id="editar-horas-guardar" class="rounded-lg bg-[#0F2749] px-4 py-2 font-semibold text-white">Guardar referencias</button>
        </div>
    </form>
</dialog>
