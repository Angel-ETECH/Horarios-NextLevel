@extends('layouts.app')

@section('title', 'Administradores | Next Level')

@section('content')
<section id="gestion-administradores" class="mx-auto max-w-5xl space-y-5">
    <header class="border-b border-slate-200 pb-4">
        <h1 class="text-balance text-2xl font-bold text-slate-900">Administradores</h1>
        <p class="mt-1 text-pretty text-slate-600">Agrega cuentas para el equipo y administra quién tiene el rol principal.</p>
    </header>

    <p data-estado role="status" class="text-sm text-slate-700 empty:hidden">Cargando administradores…</p>

    <div data-panel hidden class="space-y-5">
        <section aria-labelledby="cuentas-administradores" class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <header class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-5">
                <h2 id="cuentas-administradores" class="text-base font-bold text-[#0F2749]">Cuentas con acceso</h2>
                <button data-nuevo type="button" class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0F2749] px-4 text-sm font-semibold text-white hover:bg-[#1b3a6b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b3a6b]">
                    <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                    Agregar administrador
                </button>
            </header>

            <form data-formulario hidden class="space-y-4 border-b border-slate-200 px-4 py-5 sm:px-5">
                <h2 class="font-semibold text-slate-900"></h2>
                <div class="grid gap-4 sm:grid-cols-3">
                    <label class="block text-sm font-medium text-slate-700">Nombre
                        <input name="name" required maxlength="255" autocomplete="off" class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-[#1b3a6b]">
                    </label>
                    <label class="block text-sm font-medium text-slate-700">Correo electrónico
                        <input name="email" type="email" required maxlength="255" autocomplete="off" class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-[#1b3a6b]">
                    </label>
                    <label class="block text-sm font-medium text-slate-700">Contraseña
                        <input name="password" type="password" minlength="8" autocomplete="new-password" class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-[#1b3a6b]">
                        <span data-ayuda class="mt-1 block text-xs text-slate-600"></span>
                    </label>
                </div>
                <p data-error role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 empty:hidden"></p>
                <div class="flex flex-wrap gap-2">
                    <button type="submit" class="min-h-11 rounded-lg bg-[#0F2749] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b3a6b] disabled:opacity-50">Guardar cambios</button>
                    <button data-cancelar type="button" class="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancelar</button>
                </div>
            </form>

            <form data-transferencia hidden class="space-y-4 border-b border-slate-200 px-4 py-5 sm:px-5">
                <h2 class="font-semibold text-slate-900">Transferir rol principal</h2>
                <p data-destino class="text-sm text-slate-600"></p>
                <label class="block max-w-xs text-sm font-medium text-slate-700">Tu contraseña actual
                    <input type="password" name="password" required autocomplete="current-password" class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-[#1b3a6b]">
                </label>
                <p data-error role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 empty:hidden"></p>
                <div class="flex flex-wrap gap-2">
                    <button type="submit" class="min-h-11 rounded-lg bg-[#0F2749] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b3a6b] disabled:opacity-50">Transferir rol</button>
                    <button data-cancelar type="button" class="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Cancelar</button>
                </div>
            </form>

            <ul data-lista class="divide-y divide-slate-200"></ul>
        </section>
    </div>
</section>
@endsection
