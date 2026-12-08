@extends('layouts.app')

@section('title', 'Dashboard | Next Level')

@section('page-title', 'Dashboard')

@section('content')

<style>

    /* =========================================================
       DASHBOARD
    ========================================================= */

    @keyframes dashboardEntrada {

        from {
            opacity: 0;
            transform: translateY(10px);
        }

        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .dashboard-page {
        animation: dashboardEntrada .4s ease-out both;
    }


    .dashboard-personajes {
        inset-block: clamp(16px, 2vw, 26px) 0;
        inset-inline-end: clamp(10px, 2vw, 32px);
        mask-image: linear-gradient(to right, transparent, #000 10%, #000 92%, transparent);
        background:
            radial-gradient(ellipse at 51% 70%, rgba(94, 135, 219, .28), transparent 62%),
            radial-gradient(ellipse at 69% 43%, rgba(255, 112, 129, .17), transparent 58%);
    }

    .dashboard-personajes img {
        max-height: 19rem;
        mask-image: linear-gradient(to bottom, #000 86%, transparent 100%);
    }
    .dashboard-card {
        border: 1px solid rgba(27,58,107,.08);
        box-shadow: 0 6px 24px rgba(15,39,73,.055);
        transition:
            transform .2s ease,
            box-shadow .2s ease,
            border-color .2s ease;
    }


    .dashboard-card:hover {
        transform: translateY(-2px);
        border-color: rgba(27,58,107,.14);
        box-shadow: 0 14px 36px rgba(15,39,73,.09);
    }


    .dashboard-action {
        transition:
            transform .2s ease,
            background .2s ease,
            border-color .2s ease,
            box-shadow .2s ease;
    }


    .dashboard-action:hover {
        transform: translateX(4px);
    }

    @media (max-width: 640px) {

        .dashboard-page {
            margin-inline: -2px;
        }

        .dashboard-card:hover,
        .dashboard-action:hover {
            transform: none;
        }

        .dashboard-card {
            border-radius: 18px;
        }
    }

</style>


<div class="dashboard-page space-y-6">


    {{-- =========================================================
         HEADER
    ========================================================== --}}

    <section
        class="relative overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-8"
        style="background: radial-gradient(ellipse at 92% 14%, #70243b, transparent 49%), radial-gradient(ellipse at 48% 100%, #1b3b74, transparent 65%), #101e3e;"
    >
        <div class="relative z-10 min-w-0 lg:max-w-[56%]">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span class="border-l-2 border-red-400 pl-2 font-bold text-white">Next Level School</span>
                <div id="dashboard-fecha" class="inline-flex items-center gap-1.5 text-slate-300"></div>
            </div>
            <h1 class="mt-4 text-balance break-words text-3xl font-extrabold leading-tight md:text-4xl">
                <span id="dashboard-saludo">Bienvenido</span>
            </h1>
            <p id="dashboard-subtitulo" class="mt-2.5 max-w-lg text-pretty text-sm leading-6 text-slate-200 md:text-base">
                Aquí puedes revisar la jornada académica, consultar los horarios y gestionar las asignaciones.
            </p>
            <nav aria-label="Accesos del panel" class="mt-5 flex flex-wrap gap-2">
                <a href="{{ route('asignaciones.index') }}" class="rounded-full bg-red-700 px-4 py-2.5 text-sm font-bold hover:bg-red-800">
                    Ir a asignaciones
                </a>
                <a href="{{ route('horarios.index') }}" class="rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/20">
                    Ver horarios
                </a>
            </nav>
        </div>
        <picture class="dashboard-personajes pointer-events-none absolute hidden w-[44%] max-w-lg lg:flex lg:items-end lg:justify-center">
            <source media="(min-width: 1024px)" srcset="{{ asset('images/personajes-next-level.webp') }}">
            <img
                src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                alt=""
                width="960"
                height="640"
                class="h-full w-full object-contain object-bottom"
            >
        </picture>
    </section>



    {{-- =========================================================
         ESTADÍSTICAS PRINCIPALES
    ========================================================== --}}

    <section
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >


        {{-- PROFESORES --}}
        <a
            href="{{ route('profesores.index') }}"
            class="dashboard-card group relative overflow-hidden rounded-2xl bg-white p-5"
        >

            <div
                class="absolute inset-x-0 top-0 h-1"
                style="
                    background:
                        linear-gradient(
                            90deg,
                            #1B3A6B,
                            #0F2749
                        );
                "
            ></div>


            <div class="flex items-center justify-between">

                <div>

                    <p
                        class="text-xs font-bold uppercase tracking-wider text-slate-400"
                    >
                        Profesores
                    </p>

                    <p
                        id="dashboard-total-profesores"
                        class="mt-2 text-3xl font-extrabold"
                        style="color:#0F2749;"
                    >
                        0
                    </p>

                    <p class="mt-2 text-xs text-slate-400">
                        Registrados
                    </p>

                </div>


                <div
                    class="flex h-14 w-14 items-center justify-center rounded-2xl transition group-hover:scale-105"
                    style="
                        background:
                            linear-gradient(
                                135deg,
                                #E0E7FF,
                                #C7D2FE
                            );
                    "
                >

                    <svg
                        class="h-7 w-7"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#1B3A6B"
                        stroke-width="2"
                    >
                        <circle
                            cx="12"
                            cy="7"
                            r="4"
                        />

                        <path
                            d="M5.5 21a6.5 6.5 0 0 1 13 0"
                        />
                    </svg>

                </div>

            </div>

        </a>



        {{-- CURSOS --}}
        <a
            href="{{ route('cursos.index') }}"
            class="dashboard-card group relative overflow-hidden rounded-2xl bg-white p-5"
        >

            <div
                class="absolute inset-x-0 top-0 h-1"
                style="
                    background:
                        linear-gradient(
                            90deg,
                            #DB0808,
                            #8D0707
                        );
                "
            ></div>


            <div class="flex items-center justify-between">

                <div>

                    <p
                        class="text-xs font-bold uppercase tracking-wider text-slate-400"
                    >
                        Cursos
                    </p>

                    <p
                        id="dashboard-total-cursos"
                        class="mt-2 text-3xl font-extrabold"
                        style="color:#0F2749;"
                    >
                        0
                    </p>

                    <p class="mt-2 text-xs text-slate-400">
                        Registrados
                    </p>

                </div>


                <div
                    class="flex h-14 w-14 items-center justify-center rounded-2xl transition group-hover:scale-105"
                    style="
                        background:
                            linear-gradient(
                                135deg,
                                #FEE2E2,
                                #FECACA
                            );
                    "
                >

                    <svg
                        class="h-7 w-7"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#8D0707"
                        stroke-width="2"
                    >
                        <path
                            d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"
                        />

                        <path d="M4 5.5v14"/>
                    </svg>

                </div>

            </div>

        </a>



        {{-- AULAS --}}
        <a
            href="{{ route('aulas.index') }}"
            class="dashboard-card group relative overflow-hidden rounded-2xl bg-white p-5"
        >

            <div
                class="absolute inset-x-0 top-0 h-1"
                style="
                    background:
                        linear-gradient(
                            90deg,
                            #F59E0B,
                            #D97706
                        );
                "
            ></div>


            <div class="flex items-center justify-between">

                <div>

                    <p
                        class="text-xs font-bold uppercase tracking-wider text-slate-400"
                    >
                        Aulas
                    </p>

                    <p
                        id="dashboard-total-aulas"
                        class="mt-2 text-3xl font-extrabold"
                        style="color:#0F2749;"
                    >
                        0
                    </p>

                    <p class="mt-2 text-xs text-slate-400">
                        Registradas
                    </p>

                </div>


                <div
                    class="flex h-14 w-14 items-center justify-center rounded-2xl transition group-hover:scale-105"
                    style="
                        background:
                            linear-gradient(
                                135deg,
                                #FEF3C7,
                                #FDE68A
                            );
                    "
                >

                    <svg
                        class="h-7 w-7"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#92400E"
                        stroke-width="2"
                    >
                        <path d="M4 21V5h16v16"/>
                        <path d="M2 21h20"/>
                        <path d="M8 9h2M14 9h2M8 13h2M14 13h2"/>
                    </svg>

                </div>

            </div>

        </a>



        {{-- HORARIOS --}}
        <a
            href="{{ route('horarios.index') }}"
            class="dashboard-card group relative overflow-hidden rounded-2xl bg-white p-5"
        >

            <div
                class="absolute inset-x-0 top-0 h-1"
                style="
                    background:
                        linear-gradient(
                            90deg,
                            #8B5CF6,
                            #6D28D9
                        );
                "
            ></div>


            <div class="flex items-center justify-between">

                <div>

                    <p
                        class="text-xs font-bold uppercase tracking-wider text-slate-400"
                    >
                        Clases
                    </p>

                    <p
                        id="dashboard-total-horarios"
                        class="mt-2 text-3xl font-extrabold"
                        style="color:#0F2749;"
                    >
                        0
                    </p>

                    <p class="mt-2 text-xs text-slate-400">
                        Programadas
                    </p>

                </div>


                <div
                    class="flex h-14 w-14 items-center justify-center rounded-2xl transition group-hover:scale-105"
                    style="
                        background:
                            linear-gradient(
                                135deg,
                                #F3E8FF,
                                #E9D5FF
                            );
                    "
                >

                    <svg
                        class="h-7 w-7"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#6D28D9"
                        stroke-width="2"
                    >
                        <rect
                            x="3"
                            y="5"
                            width="18"
                            height="16"
                            rx="2"
                        />

                        <path d="M8 3v4M16 3v4M3 10h18"/>
                    </svg>

                </div>

            </div>

        </a>

    </section>



    {{-- =========================================================
         PARTE INFERIOR
    ========================================================== --}}

    <section
        class="grid grid-cols-1 items-start gap-5 xl:grid-cols-3"
    >


        {{-- =====================================================
             HORARIOS DE HOY
        ====================================================== --}}

        <div
            class="dashboard-card overflow-hidden rounded-2xl bg-white xl:col-span-2"
        >

            <div
                class="flex flex-col gap-3 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between"
            >

                <div>

                    <div class="flex items-center gap-2">

                        <svg
                            class="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#0F2749"
                            stroke-width="2"
                        >
                            <rect
                                x="3"
                                y="5"
                                width="18"
                                height="16"
                                rx="2"
                            />

                            <path
                                d="M8 3v4M16 3v4M3 10h18"
                            />
                        </svg>


                        <h2
                            class="text-lg font-extrabold"
                            style="color:#0F2749;"
                        >
                            Horarios de hoy
                        </h2>

                    </div>


                    <p class="mt-1 text-sm text-slate-400">
                        Clases programadas para el día actual.
                    </p>

                </div>


                <a
                    href="{{ route('horarios.index') }}"
                    class="inline-flex items-center gap-1 text-sm font-bold transition hover:opacity-70"
                    style="color:#DB0808;"
                >
                    Ver todos

                    <svg
                        class="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                    >
                        <path d="m9 18 6-6-6-6"/>
                    </svg>

                </a>

            </div>



            {{-- JS PINTA LAS CLASES REALES --}}
            <div
                id="dashboard-horarios-hoy"
            >

                <div
                    class="px-6 py-12 text-center text-sm text-slate-400"
                >
                    Cargando horarios...
                </div>

            </div>



            <div
                class="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-5 py-3"
            >

                <span
                    id="dashboard-total-hoy"
                    class="text-[10px] font-bold uppercase tracking-wider text-slate-400"
                >
                    0 clases programadas
                </span>


                <span
                    class="inline-flex items-center gap-2 text-[10px] font-semibold text-slate-400"
                >

                    <span
                        class="h-2 w-2 rounded-full"
                        style="background:#1B3A6B;"
                    ></span>

                    Hoy

                </span>

            </div>

        </div>



        {{-- =====================================================
             ACCIONES RÁPIDAS
        ====================================================== --}}

        <div
            class="dashboard-card self-start rounded-2xl bg-white p-5 xl:sticky xl:top-6"
        >

            <div>

                <div class="flex items-center gap-2">

                    <svg
                        class="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0F2749"
                        stroke-width="2.2"
                    >
                        <path
                            d="M13 2 3 14h9l-1 8 10-12h-9z"
                        />
                    </svg>


                    <h2
                        class="text-lg font-extrabold"
                        style="color:#0F2749;"
                    >
                        Acciones rápidas
                    </h2>

                </div>


                <p
                    class="mt-1 text-sm text-slate-400"
                >
                    Accede directamente a las funciones principales.
                </p>

            </div>



            <div class="mt-5 space-y-3">


                {{-- PROFESOR --}}
                <a
                    href="{{ route('profesores.index') }}"
                    class="dashboard-action flex items-center gap-3 rounded-xl border border-transparent bg-slate-50 p-3.5 hover:border-indigo-200 hover:bg-indigo-50"
                >

                    <div
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style="background:#E0E7FF;"
                    >

                        <svg
                            class="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#1B3A6B"
                            stroke-width="2"
                        >
                            <circle
                                cx="10"
                                cy="8"
                                r="4"
                            />

                            <path
                                d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"
                            />
                        </svg>

                    </div>


                    <div class="min-w-0 flex-1">

                        <p
                            class="text-sm font-bold"
                            style="color:#0F2749;"
                        >
                            Agregar profesor
                        </p>

                        <p class="text-xs text-slate-400">
                            Ir al módulo de profesores
                        </p>

                    </div>


                    <svg
                        class="h-4 w-4 text-slate-300"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path d="m9 18 6-6-6-6"/>
                    </svg>

                </a>



                {{-- CURSO --}}
                <a
                    href="{{ route('cursos.index') }}"
                    class="dashboard-action flex items-center gap-3 rounded-xl border border-transparent bg-slate-50 p-3.5 hover:border-red-200 hover:bg-red-50"
                >

                    <div
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style="background:#FEE2E2;"
                    >
                        <svg
                            class="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#8D0707"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                            <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5z"/>
                        </svg>
                    </div>


                    <div class="min-w-0 flex-1">

                        <p
                            class="text-sm font-bold"
                            style="color:#0F2749;"
                        >
                            Agregar curso
                        </p>

                        <p class="text-xs text-slate-400">
                            Ir al módulo de cursos
                        </p>

                    </div>


                    <svg
                        class="h-4 w-4 text-slate-300"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path d="m9 18 6-6-6-6"/>
                    </svg>

                </a>



                {{-- ASIGNACIÓN --}}
                <a
                    href="{{ route('asignaciones.index') }}"
                    class="dashboard-action flex items-center gap-3 rounded-xl border border-transparent bg-slate-50 p-3.5 hover:border-blue-200 hover:bg-blue-50"
                >

                    <div
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style="background:#DBEAFE;"
                    >
                        <svg
                            class="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#1B3A6B"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M16 3h5v5"/>
                            <path d="M21 3l-7 7"/>
                            <path d="M8 21H3v-5"/>
                            <path d="M3 21l7-7"/>
                            <path d="M14 14l7 7"/>
                            <path d="M3 3l7 7"/>
                        </svg>
                    </div>


                    <div class="min-w-0 flex-1">

                        <p
                            class="text-sm font-bold"
                            style="color:#0F2749;"
                        >
                            Crear asignación
                        </p>

                        <p class="text-xs text-slate-400">
                            Programar una nueva clase
                        </p>

                    </div>


                    <svg
                        class="h-4 w-4 text-slate-300"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path d="m9 18 6-6-6-6"/>
                    </svg>

                </a>



                {{-- HORARIOS --}}
                <a
                    href="{{ route('horarios.index') }}"
                    class="dashboard-action flex items-center gap-3 rounded-xl border border-transparent bg-slate-50 p-3.5 hover:border-purple-200 hover:bg-purple-50"
                >

                    <div
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style="background:#F3E8FF;"
                    >
                        <svg
                            class="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#6D28D9"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <rect x="3" y="4" width="18" height="18" rx="2"/>
                            <path d="M16 2v4"/>
                            <path d="M8 2v4"/>
                            <path d="M3 10h18"/>
                            <path d="M8 14h.01"/>
                            <path d="M12 14h.01"/>
                            <path d="M16 14h.01"/>
                        </svg>
                    </div>


                    <div class="min-w-0 flex-1">

                        <p
                            class="text-sm font-bold"
                            style="color:#0F2749;"
                        >
                            Ver horarios
                        </p>

                        <p class="text-xs text-slate-400">
                            Consultar horario académico
                        </p>

                    </div>


                    <svg
                        class="h-4 w-4 text-slate-300"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <path d="m9 18 6-6-6-6"/>
                    </svg>

                </a>

            </div>

        </div>

    </section>

</div>

@endsection
