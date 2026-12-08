import { referenciasDelNivel } from '../preferencias-horario';
import { controlHorasLibres } from '../horas-libres-aula';
import { fechaActualHorario } from '../calendario-actual';
import { confirmar } from '../avisos.js';
import html2canvas from 'html2canvas';
import './recuperaciones';

document.addEventListener('DOMContentLoaded', () => {
    const contenedor = document.getElementById('horarios-render-container');

    if (!contenedor) {
        return;
    }

    // =========================================================
    // HELPERS DOM
    // =========================================================

    const $ = (id) => document.getElementById(id);

    // =========================================================
    // ELEMENTOS PRINCIPALES
    // =========================================================

    const tabsInstitucion =
        document.querySelectorAll('.institucion-tab');

    const vistaBotones =
        document.querySelectorAll('.vista-btn');

    const filtroProfesor =
        $('horario-profesor');

    const filtroAula =
        $('horario-aula');

    const filtroGrado =
        $('horario-grado');

    const filtroCurso =
        $('horario-curso');

    const btnReset =
        $('btn-reset');
    const semanaInput = $('horario-semana');
    let reorganizando = false;
    let guardandoMovimiento = false;
    let opcionesMovimiento = null;
    let solicitudMovimiento = 0;
    let consultaMovimientoPendiente = null;
    const diaCanonico = dia => ({ miercoles: 'miércoles', sabado: 'sábado' }[dia] || dia);
    const puedeArrastrar = () => reorganizando && !guardandoMovimiento && puedeEditarHorario()
        && getAgrupaPor() === 'grado' && !semanaInput?.value;

    function cambiarReorganizacion(activa) {
        if (!semanaInput || guardandoMovimiento || activa === reorganizando) return;
        if (activa && (!puedeEditarHorario() || getAgrupaPor() !== 'grado')) return;

        if (!activa) cerrarModalEliminarHorario();
        reorganizando = activa;
        semanaInput.value = activa ? '' : fechaActualHorario();
        semanaInput.dispatchEvent(new Event('change'));
        mostrarMensaje(activa
            ? 'Arrastra una clase a un espacio libre para moverla o sobre otra clase para intercambiarlas. Usa la papelera para quitar un bloque.'
            : 'Reorganización finalizada.');
    }

    contenedor.addEventListener('click', event => {
        if (event.target.closest('[data-reorganizar]')) cambiarReorganizacion(true);
        if (event.target.closest('[data-terminar-reorganizacion]')) cambiarReorganizacion(false);
    });
    semanaInput?.addEventListener('change', () => {
        if (semanaInput.value) reorganizando = false;
        opcionesMovimiento = null;
        solicitudMovimiento++;
    });

    const tituloEl =
        $('titulo-horario');

    const subtituloEl =
        $('subtitulo-horario');

    const statProfesores =
        $('total-profesores');

    const statAulas =
        $('total-aulas');

    const statClases =
        $('total-clases');

    const statEstado =
        $('estado-horario');

    const statEstadoPunto =
        $('estado-punto');

    const mensajeEl =
        $('horario-mensaje');

    const modoEdicionEl =
        $('modo-edicion-horario');


    // =========================================================
    // MODAL ELIMINAR
    // =========================================================

    const eliminarHorarioModal =
        $('eliminar-horario-modal');

    const eliminarHorarioOverlay =
        $('eliminar-horario-overlay');

    const closeEliminarHorarioModal =
        $('close-eliminar-horario-modal');

    const cancelEliminarHorarioModal =
        $('cancel-eliminar-horario-modal');

    const confirmEliminarHorario =
        $('confirm-eliminar-horario');

    const eliminarHorarioProfesor =
        $('eliminar-horario-profesor');

    const eliminarHorarioCurso =
        $('eliminar-horario-curso');

    const eliminarHorarioDia =
        $('eliminar-horario-dia');

    const eliminarHorarioHora =
        $('eliminar-horario-hora');

    const eliminarHorarioAula =
        $('eliminar-horario-aula');

    // =========================================================
    // API REAL
    // =========================================================

    const API = {
        horarios:
            '/api/horarios',

        profesores: '/api/profesores',

        grados:
            '/api/grados',

        disponibilidades:
            '/api/disponibilidades',

        configuraciones:
            '/api/configuraciones-horario',

        exportPdf:
            '/api/exportar/pdf/download',

        exportExcel:
            '/api/exportar/excel/download',

        exportImagen:
            '/api/exportar/imagen/html',
    };

    // =========================================================
    // DÍAS
    // =========================================================

    const DIAS = [
        {
            numero: 1,
            api: 'lunes',
            texto: 'Lunes',
            corto: 'LUN',
        },
        {
            numero: 2,
            api: 'martes',
            texto: 'Martes',
            corto: 'MAR',
        },
        {
            numero: 3,
            api: 'miercoles',
            texto: 'Miércoles',
            corto: 'MIÉ',
        },
        {
            numero: 4,
            api: 'jueves',
            texto: 'Jueves',
            corto: 'JUE',
        },
        {
            numero: 5,
            api: 'viernes',
            texto: 'Viernes',
            corto: 'VIE',
        },
        {
            numero: 6,
            api: 'sabado',
            texto: 'Sábado',
            corto: 'SÁB',
        },
        { numero: 7, api: 'domingo', texto: 'Domingo', corto: 'DOM' },
    ];

    // =========================================================
    // CONFIGURACIÓN DE TIMELINE
    // =========================================================

    const TIMELINE = {
        /*
         * Inicio fijo solicitado.
         *
         * 07:00
         */
        inicio:
            420,

        /*
         * Límite máximo permitido: 20:00.
         */
        finMaximo:
            1200,

        /*
         * Retícula cada 15 minutos.
         */
        pasoLinea:
            15,

        /*
         * Etiquetas:
         *
         * 07:00
         * 07:30
         * 08:00
         * ...
         */
        etiquetaCada:
            30,

        /*
         * Drag & drop con precisión
         * de 5 minutos.
         */
        pasoMovimiento:
            5,

        /*
         * Una clase de 45 minutos:
         *
         * 45 × 2.25 = 101.25px
         *
         * Esto evita cards apretadas.
         */
        pxPorMinuto:
            2.25,

        /*
         * Espacio superior e inferior
         * para no cortar 07:00 ni 20:00.
         */
        paddingSuperior:
            24,

        /*
         * Eje izquierdo.
         */
        anchoHora:
            94,

        /*
         * Día sin superposición.
         */
        anchoDia:
            185,

        /*
         * Cada carril adicional.
         */
        anchoCarril:
            145,

        /*
         * Máximo cuando existen
         * varias clases simultáneas.
         */
        anchoDiaMax:
            475,
    };

    // =========================================================
    // ESTADO
    // =========================================================

    const parametros = new URLSearchParams(window.location.search);
    let gradoInicial = /^[1-9]\d*$/.test(parametros.get('grado') || '') ? parametros.get('grado') : null;
    let institucionActiva = parametros.get('institucion') === 'academia' ? 'academia' : 'colegio';
    let vistaActual = gradoInicial ? 'grado' : 'profesor';

    function mostrarVistaActiva() {
        tabsInstitucion.forEach(boton => {
            const activo = boton.dataset.institucion === institucionActiva;
            boton.setAttribute('aria-pressed', String(activo));
            boton.style.background = activo ? 'linear-gradient(135deg,#1B3A6B,#0F2749)' : '#FFFFFF';
            boton.style.color = activo ? '#FFFFFF' : '#475569';
        });
        vistaBotones.forEach(boton => {
            const activo = boton.dataset.vista === vistaActual;
            boton.setAttribute('aria-pressed', String(activo));
            boton.style.borderColor = activo ? '#1B3A6B' : '#E2E8F0';
            boton.style.background = activo ? 'rgba(27,58,107,.05)' : '#FFFFFF';
        });
    }

    let horariosCache =
        [];

    let estadoCargaHorario = 'cargando';
    let profesoresCache = [];
    let gradosCache =
        [];

    let disponibilidadesCache =
        [];

    let configuracionesHorarioCache =
        [];


    let gruposVisibles =
        [];

    let bloqueArrastradoId =
        null;

    let horarioAEliminarId =
        null;

    let cargando =
        false;

    let recargaDatosPendiente = false;

    // UTILIDADES

    const esc = (valor) =>
        String(
            valor ?? ''
        )
            .replace(
                /&/g,
                '&amp;'
            )
            .replace(
                /</g,
                '&lt;'
            )
            .replace(
                />/g,
                '&gt;'
            )
            .replace(
                /"/g,
                '&quot;'
            )
            .replace(
                /'/g,
                '&#039;'
            );

    const normalizarTexto = (valor) =>
        String(
            valor ?? ''
        )
            .trim()
            .toLowerCase()
            .normalize(
                'NFD'
            )
            .replace(
                /[\u0300-\u036f]/g,
                ''
            )
            .replace(
                /\s+/g,
                ' '
            );

    const normalizarInstitucion = (valor) =>
        normalizarTexto(
            valor ||
            'colegio'
        );

    // =========================================================
    // HORAS
    // =========================================================

    function horaCorta(
        valor
    ) {
        if (!valor) {
            return '';
        }

        const match =
            String(
                valor
            ).match(
                /(\d{1,2}):(\d{2})/
            );

        if (!match) {
            return '';
        }

        return (
            `${String(
                match[1]
            ).padStart(
                2,
                '0'
            )}:${match[2]}`
        );
    }

    function aMinutos(
        hora
    ) {
        const texto =
            horaCorta(
                hora
            );

        if (!texto) {
            return 0;
        }

        const [
            horas,
            minutos,
        ] =
            texto
                .split(':')
                .map(
                    Number
                );

        return (
            (horas || 0) *
            60
            +
            (minutos || 0)
        );
    }

    function aTexto(
        minutos
    ) {
        const total =
            Math.max(
                0,
                Math.round(
                    minutos
                )
            );

        const horas =
            String(
                Math.floor(
                    total /
                    60
                )
            ).padStart(
                2,
                '0'
            );

        const mins =
            String(
                total %
                60
            ).padStart(
                2,
                '0'
            );

        return (
            `${horas}:${mins}`
        );
    }

    const duracionMinutos = (horario) =>
        Math.max(
            0,

            aMinutos(
                horario.hora_fin
            )
            -
            aMinutos(
                horario.hora_inicio
            )
        );

    const existeTraslape = (
        inicioA,
        finA,
        inicioB,
        finB
    ) =>
        (
            aMinutos(
                inicioA
            )
            <
            aMinutos(
                finB
            )
        )
        &&
        (
            aMinutos(
                inicioB
            )
            <
            aMinutos(
                finA
            )
        );

    function determinarTurno(
        hora
    ) {
        const minutos =
            aMinutos(
                hora
            );

        if (
            minutos <
            720
        ) {
            return 'mañana';
        }

        if (
            minutos <
            1080
        ) {
            return 'tarde';
        }

        return 'noche';
    }

    // =========================================================
    // DÍAS
    // =========================================================

    function diaANumero(
        valor
    ) {
        if (
            valor === null
            ||
            valor === undefined
            ||
            valor === ''
        ) {
            return 0;
        }

        const numero =
            Number(
                valor
            );

        if (
            Number.isInteger(
                numero
            )
            &&
            numero >= 1
            &&
            numero <= 7
        ) {
            return numero;
        }

        const normal =
            normalizarTexto(
                valor
            );

        return (
            DIAS.find(
                (dia) =>
                    normalizarTexto(
                        dia.api
                    ) ===
                    normal
                    ||
                    normalizarTexto(
                        dia.texto
                    ) ===
                    normal
            )?.numero
            ||
            0
        );
    }

    const diaATextoApi = (valor) =>
        DIAS.find(
            (dia) =>
                dia.numero ===
                diaANumero(
                    valor
                )
        )?.api
        ||
        normalizarTexto(
            valor
        );

    const diaATexto = (valor) =>
        DIAS.find(
            (dia) =>
                dia.numero ===
                diaANumero(
                    valor
                )
        )?.texto
        ||
        String(
            valor ||
            ''
        );

    // =========================================================
    // RESPUESTAS API
    // =========================================================

    function extraerLista(
        payload
    ) {
        if (
            Array.isArray(
                payload
            )
        ) {
            return payload;
        }

        if (
            Array.isArray(
                payload?.data
            )
        ) {
            return payload.data;
        }

        if (
            Array.isArray(
                payload
                    ?.data
                    ?.data
            )
        ) {
            return payload
                .data
                .data;
        }

        return [];
    }

    function extraerMeta(
        payload
    ) {
        if (
            payload?.meta
        ) {
            return payload.meta;
        }

        if (
            payload?.data
            &&
            !Array.isArray(
                payload.data
            )
            &&
            payload.data.last_page
        ) {
            return {
                current_page:
                    payload
                        .data
                        .current_page,

                last_page:
                    payload
                        .data
                        .last_page,

                total:
                    payload
                        .data
                        .total,
            };
        }

        return null;
    }

    async function cargarTodasLasPaginas(
        url,
        params = {}
    ) {
        const primera =
            await window
                .axios
                .get(
                    url,
                    {
                        params: {
                            ...params,

                            per_page:
                                100,

                            page:
                                1,
                        },
                    }
                );

        const lista = [
            ...extraerLista(
                primera.data
            ),
        ];

        const ultima =
            Number(
                extraerMeta(
                    primera.data
                )?.last_page
                ||
                1
            );

        for (
            let pagina = 2;
            pagina <= ultima;
            pagina++
        ) {
            const respuesta =
                await window
                    .axios
                    .get(
                        url,
                        {
                            params: {
                                ...params,

                                per_page:
                                    100,

                                page:
                                    pagina,
                            },
                        }
                    );

            lista.push(
                ...extraerLista(
                    respuesta.data
                )
            );
        }

        return lista;
    }

    function obtenerMensajeError(
        error,
        fallback = 'Ocurrió un error.'
    ) {
        const data =
            error
                ?.response
                ?.data;

        if (
            data?.message
        ) {
            return data.message;
        }

        if (
            typeof data?.error ===
            'string'
        ) {
            return data.error;
        }

        if (
            data?.errors
            &&
            typeof data.errors ===
            'object'
        ) {
            return (
                Object
                    .values(
                        data.errors
                    )
                    .flat()[0]
                ||
                fallback
            );
        }

        return fallback;
    }

    // =========================================================
    // MENSAJES
    // =========================================================

    function mostrarMensaje(
        texto,
        tipo = 'ok'
    ) {
        if (!mensajeEl) {
            return;
        }

        const estilos = {
            ok:
                'border-emerald-200 bg-emerald-50 text-emerald-700',

            error:
                'border-red-200 bg-red-50 text-red-700',

            info:
                'border-blue-200 bg-blue-50 text-blue-700',

            warning:
                'border-amber-200 bg-amber-50 text-amber-800',
        };

        mensajeEl.className =
            `
                fixed
                bottom-5
                right-5
                z-[100]
                max-w-md
                rounded-2xl
                border
                p-4
                text-sm
                font-medium
                shadow-2xl
                ${estilos[tipo] || estilos.info}
            `;

        mensajeEl.textContent =
            texto;

        mensajeEl
            .classList
            .remove(
                'hidden'
            );

        clearTimeout(
            mostrarMensaje.timer
        );

        mostrarMensaje.timer =
            setTimeout(
                () => {
                    mensajeEl
                        .classList
                        .add(
                            'hidden'
                        );
                },
                4500
            );
    }

    // =========================================================
    // PERMISOS
    // =========================================================

    function puedeEditarHorario() {
        let rol =
            '';

        try {
            const usuario =
                JSON.parse(
                    localStorage.getItem(
                        'nextlevel_usuario'
                    )
                    ||
                    '{}'
                );

            rol =
                usuario?.rol
                ||
                usuario?.role
                ||
                '';
        } catch (_) {
            rol =
                '';
        }

        rol =
            String(
                rol
                ||
                localStorage.getItem(
                    'nextlevel_rol'
                )
                ||
                'administrador'
            )
                .trim()
                .toLowerCase();

        return [
            'administrador',
            'director',
        ].includes(
            rol
        );
    }

    if (
        modoEdicionEl
        &&
        !puedeEditarHorario()
    ) {
        modoEdicionEl.innerHTML =
            `
                <span
                    class="
                        h-2
                        w-2
                        rounded-full
                        bg-slate-400
                    "
                ></span>

                Solo lectura
            `;

        modoEdicionEl.className =
            `
                inline-flex
                shrink-0
                items-center
                gap-2
                rounded-full
                bg-slate-100
                px-3
                py-1.5
                text-xs
                font-semibold
                text-slate-600
            `;
    }

    // =========================================================
    // NOMBRES
    // =========================================================

    function nombreProfesor(
        profesor
    ) {
        if (!profesor) {
            return (
                'Profesor no disponible'
            );
        }

        if (
            profesor.nombre_completo
        ) {
            return (
                profesor.nombre_completo
            );
        }

        const nombre =
            profesor.nombre
            ||
            profesor.nombres
            ||
            '';

        const apellidos = [
            profesor.apellido_paterno,
            profesor.apellido_materno,
            profesor.apellido,
        ]
            .filter(
                Boolean
            )
            .join(
                ' '
            );

        return (
            `${nombre} ${apellidos}`
                .replace(
                    /\s+/g,
                    ' '
                )
                .trim()
            ||
            'Profesor'
        );
    }

    const nombreAula = (aula) =>
        aula?.nombre
        ||
        aula?.nombre_aula
        ||
        aula?.codigo
        ||
        'Aula no disponible';

    const nombreCurso = (curso) =>
        curso?.nombre
        ||
        curso?.nombre_curso
        ||
        curso?.codigo
        ||
        'Curso no disponible';

    function nombreGrado(
        grado
    ) {
        if (!grado) {
            return 'Sin grado';
        }

        return (
            grado.nombre_completo
            ||
            grado.nombre
            ||
            `${grado.grado || ''} ${grado.seccion || ''}`
                .trim()
            ||
            'Grado'
        );
    }

    function datosClase(
        bloque
    ) {
        return {
            profesor:
                nombreProfesor(
                    bloque.profesor
                ),

            aula:
                nombreAula(
                    bloque.aula
                ),

            grado:
                nombreGrado(
                    bloque.grado
                ),

            curso:
                nombreCurso(
                    bloque.curso
                ),
        };
    }

    // =========================================================
    // SELECTS PERSONALIZADOS
    // =========================================================

    function iconoFiltro(
        tipo
    ) {
        const iconos = {
            turno: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>
            </svg>`,
            profesor:
                `
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.9"
                    >
                        <circle
                            cx="12"
                            cy="7"
                            r="4"
                        />

                        <path
                            d="M20 21a8 8 0 0 0-16 0"
                        />
                    </svg>
                `,

            aula:
                `
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.9"
                    >
                        <rect
                            x="3"
                            y="4"
                            width="18"
                            height="16"
                            rx="2"
                        />

                        <path
                            d="
                                M7 8h3
                                M14 8h3
                                M7 12h3
                                M14 12h3
                            "
                        />
                    </svg>
                `,

            grado:
                `
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.9"
                    >
                        <path
                            d="m2 10 10-5 10 5-10 5Z"
                        />

                        <path
                            d="M6 12v5c3 2 9 2 12 0v-5"
                        />
                    </svg>
                `,

            curso:
                `
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.9"
                    >
                        <path
                            d="
                                M4 19.5
                                A2.5 2.5 0 0 1 6.5 17
                                H20
                            "
                        />

                        <path
                            d="
                                M6.5 2
                                H20
                                v20
                                H6.5
                                A2.5 2.5 0 0 1 4 19.5
                                v-15
                                A2.5 2.5 0 0 1 6.5 2Z
                            "
                        />
                    </svg>
                `,
        };

        return (
            iconos[tipo]
            ||
            iconos.curso
        );
    }

    const wrapperFiltro = (select) =>
        select
            ? document.querySelector(
                `[data-horario-select="${select.id}"]`
            )
            : null;

    function cerrarFiltro(
        wrapper
    ) {
        wrapper
            ?.classList
            .remove(
                'open'
            );

        wrapper
            ?.querySelector(
                '.horario-custom-trigger'
            )
            ?.setAttribute(
                'aria-expanded',
                'false'
            );
    }

    function cerrarTodosFiltros(
        excepto = null
    ) {
        document
            .querySelectorAll(
                '[data-horario-select]'
            )
            .forEach(
                (wrapper) => {
                    if (
                        wrapper !==
                        excepto
                    ) {
                        cerrarFiltro(
                            wrapper
                        );
                    }
                }
            );
    }

    function renderOpcionesFiltro(
        wrapper,
        busqueda = ''
    ) {
        const select =
            $(
                wrapper
                    .dataset
                    .horarioSelect
            );

        const container =
            wrapper.querySelector(
                '.horario-custom-options'
            );

        if (
            !select
            ||
            !container
        ) {
            return;
        }

        const query =
            normalizarTexto(
                busqueda
            );

        const opciones =
            Array
                .from(
                    select.options
                )
                .filter(
                    (option) =>
                        normalizarTexto(
                            option.textContent
                        ).includes(
                            query
                        )
                );

        if (
            !opciones.length
        ) {
            container.innerHTML =
                `
                    <div
                        class="
                            horario-custom-empty
                        "
                    >
                        No se encontraron resultados
                    </div>
                `;

            return;
        }

        container.innerHTML =
            opciones
                .map(
                    (option) =>
                        `
                            <button
                                type="button"
                                class="
                                    horario-custom-option
                                    ${
                                        String(
                                            select.value
                                        ) ===
                                        String(
                                            option.value
                                        )
                                            ? 'selected'
                                            : ''
                                    }
                                "
                                data-value="${esc(
                                    option.value
                                )}"
                            >
                                <span
                                    class="
                                        horario-option-icon
                                    "
                                >
                                    ${iconoFiltro(
                                        wrapper
                                            .dataset
                                            .icon
                                    )}
                                </span>

                                <span
                                    class="
                                        horario-option-text
                                    "
                                >
                                    ${esc(
                                        option.textContent
                                    )}
                                </span>

                                <svg
                                    class="
                                        horario-option-check
                                    "
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2.2"
                                >
                                    <path
                                        d="m5 12 4 4L19 6"
                                    />
                                </svg>
                            </button>
                        `
                )
                .join(
                    ''
                );

        container
            .querySelectorAll(
                '.horario-custom-option'
            )
            .forEach(
                (button) => {
                    button.addEventListener(
                        'click',
                        () => {
                            select.value =
                                button
                                    .dataset
                                    .value;

                            select.dispatchEvent(
                                new Event(
                                    'change',
                                    {
                                        bubbles:
                                            true,
                                    }
                                )
                            );

                            cerrarFiltro(wrapper);
                            wrapper.querySelector('.horario-custom-trigger')?.focus();
                        }
                    );
                }
            );
    }

    function actualizarCustomFiltro(
        select
    ) {
        if (!select) {
            return;
        }

        const wrapper =
            wrapperFiltro(
                select
            );

        if (!wrapper) {
            return;
        }

        const trigger =
            wrapper.querySelector(
                '.horario-custom-trigger'
            );

        const texto =
            wrapper.querySelector(
                '.horario-custom-text'
            );

        if (
            !trigger
            ||
            !texto
        ) {
            return;
        }

        trigger.disabled = select.disabled;
        if (select.disabled || wrapper.closest('[hidden]')) cerrarFiltro(wrapper);

        texto.textContent =
            select.options[
                select.selectedIndex
            ]?.textContent
            ||
            wrapper
                .dataset
                .placeholder
            ||
            'Seleccionar';

        renderOpcionesFiltro(
            wrapper
        );
    }

    function construirCustomFiltro(
        wrapper
    ) {
        if (
            !wrapper
            ||
            wrapper.dataset.ready ===
            'true'
        ) {
            return;
        }

        const select =
            $(
                wrapper
                    .dataset
                    .horarioSelect
            );

        if (!select) {
            return;
        }

        const label =
            wrapper
                .dataset
                .label
            ||
            'Filtro';

        const placeholder =
            wrapper
                .dataset
                .placeholder
            ||
            'Seleccionar';

        const icono =
            wrapper
                .dataset
                .icon
            ||
            'curso';

        wrapper.innerHTML =
            `
                <button
                    type="button"
                    class="
                        horario-custom-trigger
                    "
                    aria-expanded="false"
                >
                    <span
                        class="
                            horario-custom-icon
                        "
                    >
                        ${iconoFiltro(
                            icono
                        )}
                    </span>

                    <span
                        class="
                            horario-custom-content
                        "
                    >
                        <span
                            class="
                                horario-custom-small
                            "
                        >
                            ${esc(
                                label
                            )}
                        </span>

                        <span
                            class="
                                horario-custom-text
                            "
                        >
                            ${esc(
                                placeholder
                            )}
                        </span>
                    </span>

                    <svg
                        class="
                            horario-custom-arrow
                        "
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                    >
                        <path
                            d="m6 9 6 6 6-6"
                        />
                    </svg>
                </button>

                <div
                    class="
                        horario-custom-menu
                    "
                >
                    <div
                        class="
                            horario-custom-search-wrap
                        "
                    >
                        <svg
                            class="
                                horario-custom-search-icon
                            "
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                        >
                            <circle
                                cx="11"
                                cy="11"
                                r="7"
                            />

                            <path
                                d="m20 20-3.5-3.5"
                            />
                        </svg>

                        <input
                            type="text"
                            class="
                                horario-custom-search
                            "
                            autocomplete="off"
                            placeholder="Buscar..."
                        >
                    </div>

                    <div
                        class="
                            horario-custom-options
                        "
                    ></div>
                </div>
            `;

        wrapper.dataset.ready =
            'true';

        const trigger =
            wrapper.querySelector(
                '.horario-custom-trigger'
            );

        const buscador =
            wrapper.querySelector(
                '.horario-custom-search'
            );

        trigger.addEventListener(
            'click',
            () => {
                if (
                    trigger.disabled
                ) {
                    return;
                }

                cerrarTodosFiltros(
                    wrapper
                );

                wrapper
                    .classList
                    .toggle(
                        'open'
                    );

                trigger.setAttribute(
                    'aria-expanded',

                    wrapper
                        .classList
                        .contains(
                            'open'
                        )
                        ? 'true'
                        : 'false'
                );

                if (
                    wrapper
                        .classList
                        .contains(
                            'open'
                        )
                ) {
                    buscador.value =
                        '';

                    renderOpcionesFiltro(
                        wrapper
                    );

                    setTimeout(
                        () => {
                            if (wrapper.hasAttribute('data-sin-busqueda')) {
                                const opcion = wrapper.querySelector('.horario-custom-option.selected')
                                    || wrapper.querySelector('.horario-custom-option');
                                opcion?.focus();
                            } else {
                                buscador.focus();
                            }
                        },
                        30
                    );
                }
            }
        );

        buscador.addEventListener(
            'input',
            () => {
                renderOpcionesFiltro(
                    wrapper,
                    buscador.value
                );
            }
        );

        wrapper.addEventListener(
            'keydown',
            (event) => {
                if (
                    event.key ===
                    'Escape'
                ) {
                    cerrarFiltro(
                        wrapper
                    );

                    trigger.focus();
                }
            }
        );

        actualizarCustomFiltro(
            select
        );
    }

    const jornadaVisual = $('form-jornada-visual');
    const actualizarSelectsJornada = () => jornadaVisual?.querySelectorAll('select').forEach(actualizarCustomFiltro);
    jornadaVisual?.addEventListener('selects-jornada-actualizados', actualizarSelectsJornada);
    jornadaVisual?.addEventListener('change', event => {
        if (event.target instanceof HTMLSelectElement) actualizarCustomFiltro(event.target);
    });

    const actualizarTodosCustomFiltros = () =>
        [
            filtroProfesor,
            filtroAula,
            filtroGrado,
            filtroCurso,
        ]
            .filter(
                Boolean
            )
            .forEach(
                actualizarCustomFiltro
            );

    document
        .querySelectorAll(
            '[data-horario-select]'
        )
        .forEach(
            construirCustomFiltro
        );

    document.addEventListener(
        'click',
        (event) => {
            if (
                !event.target.closest(
                    '[data-horario-select]'
                )
            ) {
                cerrarTodosFiltros();
            }
        }
    );

    // =========================================================
    // NORMALIZAR HORARIO
    // =========================================================

    function normalizarHorario(
        horario
    ) {
        return {
            ...horario,

            dia_numero:
                diaANumero(
                    horario.dia_semana
                ),

            hora_inicio:
                horaCorta(
                    horario.hora_inicio
                ),

            hora_fin:
                horaCorta(
                    horario.hora_fin
                ),
        };
    }

    // =========================================================
    // CARGAR DATOS
    // =========================================================

    async function cargarDatos({
        silencioso = false,
    } = {}) {
        if (
            cargando
        ) {
            recargaDatosPendiente = true;
            return;
        }

        const institucionConsulta = institucionActiva;
        const semanaConsulta = semanaInput?.value || '';
        recargaDatosPendiente = false;

        cargando =
            true;

        try {
            const [
                horarios,
                grados,
                disponibilidades,
                configuraciones,
                profesores,
            ] =
                await Promise.all([
                    cargarTodasLasPaginas(
                        API.horarios,
                        {
                            institucion:
                                institucionConsulta,
                            ...(semanaConsulta ? { semana_inicio: semanaConsulta } : {}),
                        }
                    ),

                    cargarTodasLasPaginas(
                        API.grados,
                        {
                            activo:
                                1,
                        }
                    ),

                    cargarTodasLasPaginas(
                        API.disponibilidades,
                        {
                            institucion:
                                institucionConsulta,
                        }
                    ),

                    cargarTodasLasPaginas(
                        API.configuraciones,
                        {
                            institucion:
                                institucionConsulta,
                        }
                    ),
                    cargarTodasLasPaginas(API.profesores, { institucion: institucionConsulta, estado: 'activo' }),
                ]);

            if (institucionConsulta !== institucionActiva || semanaConsulta !== (semanaInput?.value || '')) {
                return;
            }

            horariosCache =
                horarios.map(
                    normalizarHorario
                );

            profesoresCache = profesores;
            gradosCache =
                grados;

            disponibilidadesCache =
                disponibilidades;

            configuracionesHorarioCache =
                configuraciones;

            estadoCargaHorario = 'listo';
            render();
        } catch (error) {
            if (institucionConsulta !== institucionActiva || semanaConsulta !== (semanaInput?.value || '')) {
                return;
            }

            console.error(
                'Error cargando horarios:',
                error
            );

            estadoCargaHorario = 'error';
            horariosCache = [];
            disponibilidadesCache = [];

            profesoresCache = [];
            gradosCache =
                [];

            configuracionesHorarioCache =
                [];

            if (
                !silencioso
            ) {
                mostrarMensaje(
                    obtenerMensajeError(
                        error,
                        'No se pudieron cargar los horarios.'
                    ),
                    'error'
                );
            }

            render();
        } finally {
            cargando =
                false;

            if (recargaDatosPendiente || institucionConsulta !== institucionActiva || semanaConsulta !== (semanaInput?.value || '')) {
                await cargarDatos({ silencioso });
            }
        }
    }

    const buscarHorario = (id) =>
        horariosCache.find(
            (horario) =>
                String(
                    horario.id
                ) ===
                String(
                    id
                )
        );

    const horarioEsDeInstitucion = (
        horario
    ) =>
        normalizarInstitucion(
            horario.institucion
        ) ===
        institucionActiva;

    function gradoEsDeInstitucionActiva(
        grado
    ) {
        if (
            grado?.activo === false
            ||
            Number(
                grado?.activo
            ) === 0
        ) {
            return false;
        }

        const nivel =
            normalizarTexto(
                grado?.nivel
            );

        if (
            institucionActiva ===
            'academia'
        ) {
            return nivel === 'academia';
        }

        return [
            'primaria',
            'secundaria',
        ].includes(
            nivel
        );
    }

    // =========================================================
    // FILTROS
    // =========================================================

    function poblarSelect(
        select,
        opciones,
        textoDefault
    ) {
        if (!select) {
            return;
        }

        const actual =
            select.value
            ||
            'todos';

        select.innerHTML =
            `
                <option
                    value="todos"
                >
                    ${esc(
                        textoDefault
                    )}
                </option>
            `;

        opciones
            .sort(
                (a, b) =>
                    String(
                        a.texto
                    ).localeCompare(
                        String(
                            b.texto
                        ),
                        'es',
                        {
                            numeric:
                                true,
                        }
                    )
            )
            .forEach(
                (opcion) => {
                    const option =
                        document.createElement(
                            'option'
                        );

                    option.value =
                        String(
                            opcion.id
                        );

                    option.textContent =
                        opcion.texto;

                    select.appendChild(
                        option
                    );
                }
            );

        select.value =
            Array
                .from(
                    select.options
                )
                .some(
                    (option) =>
                        option.value ===
                        actual
                )
                ? actual
                : 'todos';

        actualizarCustomFiltro(
            select
        );
    }

    let catalogoAulas = [];
    let solicitudAulas = 0;

    async function cargarCatalogoAulas() {
        const institucion = institucionActiva;
        const solicitud = ++solicitudAulas;
        try {
            const { data } = await window.axios.get('/api/aulas', { params: { institucion, activo: 1 } });
            if (solicitud !== solicitudAulas || institucion !== institucionActiva || vistaActual !== 'aula') return;
            catalogoAulas = data.data;
            cargarFiltros(horariosCache.filter(horarioEsDeInstitucion));
        } catch {
            if (solicitud === solicitudAulas && vistaActual === 'aula') {
                mostrarMensaje('No se pudo cargar la lista de aulas. Vuelve a seleccionar «Por aula».', 'error');
            }
        }
    }

    function cargarFiltros(
        bloques
    ) {
        const profesores = new Map(profesoresCache.map(profesor => [
            String(profesor.id), { id: profesor.id, texto: nombreProfesor(profesor) },
        ]));

        const aulas = new Map(vistaActual === 'aula'
            ? catalogoAulas.map(aula => [String(aula.id), { id: aula.id, texto: nombreAula(aula) }])
            : []);

        const grados =
            new Map();

        const cursos =
            new Map();

        gradosCache
            .filter(
                gradoEsDeInstitucionActiva
            )
            .forEach(
                (grado) => {
                    grados.set(
                        String(
                            grado.id
                        ),
                        {
                            id:
                                grado.id,

                            texto:
                                nombreGrado(
                                    grado
                                ),
                        }
                    );
                }
            );

        bloques.forEach(
            (bloque) => {
                if (
                    bloque.profesor?.id !=
                    null
                ) {
                    profesores.set(
                        String(
                            bloque.profesor.id
                        ),
                        {
                            id:
                                bloque.profesor.id,

                            texto:
                                nombreProfesor(
                                    bloque.profesor
                                ),
                        }
                    );
                }

                if (
                    bloque.aula?.id !=
                    null
                ) {
                    aulas.set(
                        String(
                            bloque.aula.id
                        ),
                        {
                            id:
                                bloque.aula.id,

                            texto:
                                nombreAula(
                                    bloque.aula
                                ),
                        }
                    );
                }

                if (
                    bloque.grado?.id !=
                    null
                ) {
                    grados.set(
                        String(
                            bloque.grado.id
                        ),
                        {
                            id:
                                bloque.grado.id,

                            texto:
                                nombreGrado(
                                    bloque.grado
                                ),
                        }
                    );
                }

                if (
                    bloque.curso?.id !=
                    null
                ) {
                    cursos.set(
                        String(
                            bloque.curso.id
                        ),
                        {
                            id:
                                bloque.curso.id,

                            texto:
                                nombreCurso(
                                    bloque.curso
                                ),
                        }
                    );
                }
            }
        );

        poblarSelect(
            filtroProfesor,
            [
                ...profesores.values(),
            ],
            'Todos los profesores'
        );

        poblarSelect(
            filtroAula,
            [
                ...aulas.values(),
            ],
            'Todas las aulas'
        );

        poblarSelect(
            filtroGrado,
            [
                ...grados.values(),
            ],
            'Todos los grados'
        );

        poblarSelect(
            filtroCurso,
            [
                ...cursos.values(),
            ],
            'Todos los cursos'
        );

        actualizarTodosCustomFiltros();
    }

    function aplicarFiltros(
        bloques
    ) {
        return bloques.filter(
            (bloque) => {
                if (
                    filtroProfesor?.value !==
                    'todos'
                    &&
                    String(
                        bloque.profesor_id
                    ) !==
                    filtroProfesor.value
                ) {
                    return false;
                }

                if (
                    filtroAula?.value !==
                    'todos'
                    &&
                    String(
                        bloque.aula_id
                    ) !==
                    filtroAula.value
                ) {
                    return false;
                }

                if (
                    filtroGrado?.value !==
                    'todos'
                    &&
                    String(
                        bloque.grado_id
                    ) !==
                    filtroGrado.value
                ) {
                    return false;
                }

                if (
                    filtroCurso?.value !==
                    'todos'
                    &&
                    String(
                        bloque.curso_id
                    ) !==
                    filtroCurso.value
                ) {
                    return false;
                }

                return true;
            }
        );
    }

    function limpiarFiltros() {
        [
            filtroProfesor,
            filtroAula,
            filtroGrado,
            filtroCurso,
        ]
            .filter(
                Boolean
            )
            .forEach(
                (filtro) => {
                    filtro.value =
                        'todos';
                }
            );

        actualizarTodosCustomFiltros();
    }

    // =========================================================
    // DISPONIBILIDAD
    // =========================================================

    function profesorDisponible(
        bloque,
        dia,
        horaInicio,
        horaFin
    ) {
        if (
            !disponibilidadesCache.length
        ) {
            return true;
        }

        const diaApi =
            diaATextoApi(
                dia
            );

        const rangos =
            disponibilidadesCache.filter(
                (item) => {
                    const profesorId =
                        item.profesor_id
                        ??
                        item.profesorId;

                    const institucion =
                        normalizarInstitucion(
                            item.institucion
                        );

                    const diaItem =
                        diaATextoApi(
                            item.dia_semana
                            ??
                            item.dia
                        );

                    const tipo =
                        normalizarTexto(
                            item.tipo
                            ||
                            'disponible'
                        );

                    const activo =
                        item.activo ===
                        undefined
                            ? true
                            : Boolean(
                                item.activo
                            );

                    return (
                        String(
                            profesorId
                        ) ===
                        String(
                            bloque.profesor_id
                        )
                        &&
                        institucion ===
                        normalizarInstitucion(
                            bloque.institucion
                        )
                        &&
                        diaItem ===
                        diaApi
                        &&
                        tipo !==
                        'no_disponible'
                        &&
                        activo
                    );
                }
            );

        if (
            !rangos.length
        ) {
            return false;
        }

        return rangos.some(
            (rango) => {
                const inicio =
                    horaCorta(
                        rango.hora_inicio
                        ??
                        rango.horaInicio
                    );

                const fin =
                    horaCorta(
                        rango.hora_fin
                        ??
                        rango.horaFin
                    );

                return (
                    inicio
                    &&
                    fin
                    &&
                    aMinutos(
                        horaInicio
                    ) >=
                    aMinutos(
                        inicio
                    )
                    &&
                    aMinutos(
                        horaFin
                    ) <=
                    aMinutos(
                        fin
                    )
                );
            }
        );
    }

    function nivelHorario(
        bloque
    ) {
        const nivel =
            bloque.grado?.nivel
            ||
            bloque.nivel
            ||
            bloque.curso?.nivel
            ||
            (
                normalizarInstitucion(
                    bloque.institucion
                ) ===
                'academia'
                    ? 'academia'
                    : ''
            );

        return normalizarTexto(
            nivel
        );
    }

    function turnoHorario(
        bloque
    ) {
        return normalizarTexto(
            bloque.turno
            ||
            determinarTurno(
                bloque.hora_inicio
            )
        );
    }

    function configuracionParaHorario(
        bloque
    ) {
        const institucion =
            normalizarInstitucion(
                bloque.institucion
                ||
                institucionActiva
            );

        const nivel =
            nivelHorario(
                bloque
            );

        const turno =
            turnoHorario(
                bloque
            );

        return configuracionesHorarioCache
            .filter(
                (config) => {
                    const configInstitucion =
                        normalizarInstitucion(
                            config.institucion
                        );

                    const configNivel =
                        normalizarTexto(
                            config.nivel
                        );

                    const configTurno =
                        normalizarTexto(
                            config.turno
                        );

                    return (
                        configInstitucion ===
                        institucion
                        &&
                        (
                            !nivel
                            ||
                            configNivel ===
                            nivel
                            ||
                            configNivel ===
                            'todos'
                        )
                        &&
                        (
                            configTurno ===
                            turno
                            ||
                            configTurno ===
                            'completo'
                        )
                    );
                }
            )
            .sort(
                (a, b) =>
                    Number(
                        b.año_academico
                        ||
                        0
                    )
                    -
                    Number(
                        a.año_academico
                        ||
                        0
                    )
            )[0]
            ||
            null;
    }

    function recesosParaBloque(
        bloque
    ) {
        const config =
            configuracionParaHorario(
                bloque
            );

        return (
            config?.bloques
            ||
            []
        )
            .filter(
                (item) =>
                    item.tipo ===
                    'receso'
            )
            .map(
                (item) => ({
                    nombre:
                        item.nombre
                        ||
                        'Receso',

                    hora_inicio:
                        horaCorta(
                            item.hora_inicio
                        ),

                    hora_fin:
                        horaCorta(
                            item.hora_fin
                        ),
                })
            )
            .filter(
                (item) =>
                    item.hora_inicio
                    &&
                    item.hora_fin
            );
    }

    function recesosParaGrupo(
        grupo
    ) {
        const mapa =
            new Map();

        const bloques = grupo.bloques.length || !grupo.grado
            ? grupo.bloques
            : [{ grado: grupo.grado, turno: grupo.grado.turno || 'mañana' }];
        bloques.forEach(
            (bloque) => {
                recesosParaBloque(
                    bloque
                ).forEach(
                    (receso) => {
                        const clave =
                            `${receso.hora_inicio}-${receso.hora_fin}-${receso.nombre}`;

                        mapa.set(
                            clave,
                            receso
                        );
                    }
                );
            }
        );

        return [
            ...mapa.values(),
        ].sort(
            (a, b) =>
                aMinutos(
                    a.hora_inicio
                )
                -
                aMinutos(
                    b.hora_inicio
                )
        );
    }

    function recesosVisiblesGrupo(grupo) {
        return grupo.recesosTurno ?? (grupo.tipo === 'grado' ? recesosParaGrupo(grupo) : []);
    }

    function horarioChocaConReceso(
        bloque,
        horaInicio,
        horaFin
    ) {
        return recesosParaBloque(
            bloque
        ).find(
            (receso) =>
                existeTraslape(
                    horaInicio,
                    horaFin,
                    receso.hora_inicio,
                    receso.hora_fin
                )
        );
    }

    // =========================================================
    // VALIDAR MOVIMIENTO
    // =========================================================

    function validarMovimiento(
        bloque,
        dia,
        horaInicio,
        horaFin
    ) {
        if (reorganizando) {
            if (!opcionesMovimiento || String(opcionesMovimiento.id) !== String(bloque.id)) {
                return { valido: false, mensaje: 'Consultando espacios disponibles… Mantén la clase y mueve el puntero cuando termine.' };
            }
            const opcion = opcionesMovimiento.items.find(b => diaANumero(b.dia_semana) === Number(dia)
                && b.hora_inicio === horaInicio && b.hora_fin === horaFin);
            return { opcion, valido: Boolean(opcion?.disponible), mensaje: opcion?.intercambio_id ? 'Intercambiar con ' + opcion.curso_destino : opcion?.disponible ? 'Horario disponible.'
                : opcion?.motivo || 'No hay un bloque lectivo de esta duración disponible aquí.' };
        }
        const datos = datosClase(bloque);
        if (
            aMinutos(
                horaFin
            ) <=
            aMinutos(
                horaInicio
            )
        ) {
            return {
                valido:
                    false,

                mensaje:
                    'La hora de fin debe ser posterior a la hora de inicio.',
            };
        }

        if (
            aMinutos(
                horaInicio
            ) <
            TIMELINE.inicio
            ||
            aMinutos(
                horaFin
            ) >
            TIMELINE.finMaximo
        ) {
            return {
                valido:
                    false,

                mensaje:
                    'La clase debe mantenerse entre las 07:00 y las 20:00.',
            };
        }

        if (
            !profesorDisponible(
                bloque,
                dia,
                horaInicio,
                horaFin
            )
        ) {
            return {
                valido:
                    false,

                mensaje:
                    `${datos.profesor} no está disponible el ${diaATexto(
                        dia
                    )} de ${horaInicio} a ${horaFin}.`,
            };
        }

        const receso =
            horarioChocaConReceso(
                bloque,
                horaInicio,
                horaFin
            );

        if (
            receso
        ) {
            return {
                valido:
                    false,

                mensaje:
                    `No se puede poner una clase durante el receso (${receso.hora_inicio} - ${receso.hora_fin}).`,
            };
        }

        for (
            const otro of
            horariosCache
        ) {
            if (
                String(
                    otro.id
                ) ===
                String(
                    bloque.id
                )
            ) {
                continue;
            }

            if (
                normalizarInstitucion(
                    otro.institucion
                ) !==
                normalizarInstitucion(
                    bloque.institucion
                )
            ) {
                continue;
            }

            if (
                diaANumero(
                    otro.dia_semana
                ) !==
                Number(
                    dia
                )
            ) {
                continue;
            }

            if (
                !existeTraslape(
                    horaInicio,
                    horaFin,
                    otro.hora_inicio,
                    otro.hora_fin
                )
            ) {
                continue;
            }

            const datosOtro =
                datosClase(
                    otro
                );

            if (
                String(
                    otro.profesor_id
                ) ===
                String(
                    bloque.profesor_id
                )
            ) {
                return {
                    valido:
                        false,

                    mensaje:
                        `${datos.profesor} ya tiene ${datosOtro.curso} de ${otro.hora_inicio} a ${otro.hora_fin}.`,
                };
            }

            if (
                bloque.aula_id
                &&
                String(
                    otro.aula_id
                ) ===
                String(
                    bloque.aula_id
                )
            ) {
                return {
                    valido:
                        false,

                    mensaje:
                        `${datos.aula} ya está ocupada por ${datosOtro.curso} de ${otro.hora_inicio} a ${otro.hora_fin}.`,
                };
            }

            if (
                bloque.grado_id
                &&
                String(
                    otro.grado_id
                ) ===
                String(
                    bloque.grado_id
                )
            ) {
                return {
                    valido:
                        false,

                    mensaje:
                        `${datos.grado} ya tiene ${datosOtro.curso} de ${otro.hora_inicio} a ${otro.hora_fin}.`,
                };
            }
        }

        return {
            valido:
                true,

            mensaje:
                'Horario disponible.',
        };
    }

    // =========================================================
    // CONFLICTOS
    // =========================================================

    function tienenConflicto(
        bloqueA,
        bloqueB
    ) {
        if (
            diaANumero(
                bloqueA.dia_semana
            ) !==
            diaANumero(
                bloqueB.dia_semana
            )
        ) {
            return false;
        }

        if (
            !existeTraslape(
                bloqueA.hora_inicio,
                bloqueA.hora_fin,
                bloqueB.hora_inicio,
                bloqueB.hora_fin
            )
        ) {
            return false;
        }

        const mismoProfesor =
            String(
                bloqueA.profesor_id
            ) ===
            String(
                bloqueB.profesor_id
            );

        const mismaAula =
            bloqueA.aula_id
            &&
            bloqueB.aula_id
            &&
            String(
                bloqueA.aula_id
            ) ===
            String(
                bloqueB.aula_id
            );

        const mismoGrado =
            bloqueA.grado_id
            &&
            bloqueB.grado_id
            &&
            String(
                bloqueA.grado_id
            ) ===
            String(
                bloqueB.grado_id
            );

        return Boolean(
            mismoProfesor
            ||
            mismaAula
            ||
            mismoGrado
        );
    }

    function detectarConflictosExistentes(
        bloques
    ) {
        for (
            let i = 0;
            i < bloques.length;
            i++
        ) {
            for (
                let j = i + 1;
                j < bloques.length;
                j++
            ) {
                if (
                    tienenConflicto(
                        bloques[i],
                        bloques[j]
                    )
                ) {
                    return true;
                }
            }
        }

        return false;
    }

    // =========================================================
    // ESTADÍSTICAS
    // =========================================================

    function actualizarEstadisticas(
        bloques
    ) {
        if (
            statProfesores
        ) {
            statProfesores.textContent =
                new Set(
                    bloques
                        .map(
                            (item) =>
                                item.profesor_id
                        )
                        .filter(
                            Boolean
                        )
                ).size;
        }

        if (
            statAulas
        ) {
            statAulas.textContent =
                new Set(
                    bloques
                        .map(
                            (item) =>
                                item.aula_id
                        )
                        .filter(
                            Boolean
                        )
                ).size;
        }

        if (
            statClases
        ) {
            statClases.textContent =
                bloques.length;
        }

        const conflicto =
            detectarConflictosExistentes(
                bloques
            );

        if (
            statEstado
        ) {
            statEstado.textContent =
                conflicto
                    ? 'Revisar horarios'
                    : 'Sin conflictos';
        }

        if (
            statEstadoPunto
        ) {
            statEstadoPunto.style.background =
                conflicto
                    ? '#F59E0B'
                    : '#10B981';
        }
    }

    // =========================================================
    // AGRUPAR
    // =========================================================

    const getAgrupaPor = () => vistaActual;

    function agruparBloques(
        bloques
    ) {
        const grupos =
            new Map();

        const tipo =
            getAgrupaPor();

        bloques.forEach(
            (bloque) => {
                let id;
                let nombre;
                let clave;

                if (
                    tipo ===
                    'profesor'
                ) {
                    id =
                        bloque.profesor_id;

                    nombre =
                        nombreProfesor(
                            bloque.profesor
                        );

                    clave =
                        `prof-${id}`;
                } else if (
                    tipo ===
                    'aula'
                ) {
                    id =
                        bloque.aula_id;

                    nombre =
                        nombreAula(
                            bloque.aula
                        );

                    clave =
                        `aula-${id}`;
                } else {
                    id =
                        bloque.grado_id;

                    nombre =
                        nombreGrado(
                            bloque.grado
                        );

                    clave =
                        `grado-${id}`;
                }

                if (!id) {
                    return;
                }

                if (
                    !grupos.has(
                        clave
                    )
                ) {
                    grupos.set(
                        clave,
                        {
                            clave,
                            id,
                            tipo,
                            nombre,
                            grado: tipo === 'grado' ? gradosCache.find(grado => String(grado.id) === String(id)) || bloque.grado : null,
                            bloques: [],
                        }
                    );
                }

                grupos
                    .get(
                        clave
                    )
                    .bloques
                    .push(
                        bloque
                    );
            }
        );

        return [
            ...grupos.values(),
        ];
    }

    // =========================================================
    // TÍTULO SEGÚN VISTA
    // =========================================================

    function actualizarTituloVista() {
        const configuracion = {
            profesor: [
                'Horario por profesor',
                'Consulta las clases asignadas a cada profesor.',
            ],

            aula: [
                'Horario por aula',
                'Consulta las clases programadas en cada aula.',
            ],

            grado: [
                'Horario por grado',
                'Consulta las clases correspondientes a cada grado o sección.',
            ],
        };

        const actual =
            configuracion[
                vistaActual
            ]
            ||
            configuracion.profesor;

        if (
            tituloEl
        ) {
            tituloEl.textContent =
                actual[0];
        }

        if (
            subtituloEl
        ) {
            subtituloEl.textContent =
                actual[1];
        }
    }

    // =========================================================
    // COLORES
    // =========================================================

    const COLORES = [
        {
            bg:
                '#ECFDF5',

            border:
                '#A7F3D0',

            titulo:
                '#065F46',

            acento:
                '#10B981',
        },

        {
            bg:
                '#EEF2FF',

            border:
                '#C7D2FE',

            titulo:
                '#312E81',

            acento:
                '#4F46E5',
        },

        {
            bg:
                '#EFF6FF',

            border:
                '#BFDBFE',

            titulo:
                '#1E3A8A',

            acento:
                '#2563EB',
        },

        {
            bg:
                '#FFF7ED',

            border:
                '#FED7AA',

            titulo:
                '#9A3412',

            acento:
                '#EA580C',
        },

        {
            bg:
                '#F5F3FF',

            border:
                '#DDD6FE',

            titulo:
                '#5B21B6',

            acento:
                '#7C3AED',
        },
    ];

    const cacheColor =
        new Map();

    function colorCurso(
        nombre
    ) {
        const key =
            nombre
            ||
            'Curso';

        if (
            !cacheColor.has(
                key
            )
        ) {
            cacheColor.set(
                key,

                COLORES[
                    cacheColor.size
                    %
                    COLORES.length
                ]
            );
        }

        return (
            cacheColor.get(
                key
            )
        );
    }

    // =========================================================
    // ESTILOS DE TIMELINE
    // =========================================================

    function inyectarEstilosTimeline() {
        $(
            'nextlevel-horario-timeline-styles'
        )
            ?.remove();

        const style =
            document.createElement(
                'style'
            );

        style.id =
            'nextlevel-horario-timeline-styles';

        style.textContent =
            `

            /* ================================================
               SCROLL HORIZONTAL
            ================================================= */

            .horario-timeline-scroll{
                width:100%;
                container-type:inline-size;
                overflow-x:auto;
                overflow-y:hidden;
                scrollbar-width:thin;
                scrollbar-color:#CBD5E1 transparent;
                overscroll-behavior-x:contain;
            }

            .horario-timeline-scroll::-webkit-scrollbar{
                height:9px;
            }

            .horario-timeline-scroll::-webkit-scrollbar-thumb{
                border-radius:999px;
                background:#CBD5E1;
            }

            .horario-timeline-scroll::-webkit-scrollbar-track{
                background:#F8FAFC;
            }

            /* ================================================
               GRID
            ================================================= */

            .horario-timeline-grid{
                width:100%;
                min-width:934px;
                --horario-ancho-eje:94px;
                background:#FFFFFF;
            }

            .horario-timeline-head,
            .horario-timeline-body{
                display:grid;
            }

            /* ================================================
               CABECERA
            ================================================= */

            .horario-timeline-head{
                position:sticky;
                top:0;
                z-index:35;
                border-bottom:1px solid #DCE4EE;
                background:#F8FAFC;
            }

            .horario-timeline-head-time{
                position:sticky;
                left:0;
                z-index:46;
                display:flex;
                min-height:70px;
                align-items:center;
                justify-content:center;
                border-right:1px solid #DCE4EE;
                background:#F8FAFC;
                color:#64748B;
                font-size:10px;
                font-weight:900;
                letter-spacing:.08em;
                text-transform:uppercase;
            }

            .horario-timeline-head-day{
                display:flex;
                min-height:70px;
                flex-direction:column;
                align-items:center;
                justify-content:center;
                border-right:1px solid #DCE4EE;
                background:#F8FAFC;
                margin:4px 4px 0;
                border:1px solid rgba(148,163,184,.14);
                border-bottom:0;
                border-radius:14px 14px 0 0;
                padding:0 12px;
            }

            .horario-timeline-head-day:last-child{
                border-right:0;
            }

            .horario-timeline-head-day strong{
                color:#0F2749;
                font-size:13px;
                font-weight:900;
                line-height:1.1;
            }

            /* ================================================
               COLUMNA HORA
            ================================================= */

            .horario-timeline-axis{
                position:sticky;
                left:0;
                z-index:25;
                border-right:1px solid #DCE4EE;
                background:#FFFFFF;
            }

            .horario-timeline-axis-label{
                position:absolute;
                left:0;
                right:0;
                transform:translateY(-50%);
                padding-right:16px;
                color:#8A99B0;
                font-size:9px;
                font-weight:700;
                text-align:right;
                line-height:1;
                white-space:nowrap;
                pointer-events:none;
            }

            .horario-timeline-axis-label.major{
                color:#0F2749;
                font-size:11px;
                font-weight:900;
            }

            /* ================================================
               COLUMNAS
            ================================================= */

            .horario-timeline-day{
                position:relative;
                min-width:0;
                border-right:1px solid #E2E8F0;
                background:#FFFFFF;
            }

            /*
             * La retícula empieza DESPUÉS del padding.
             * Así 07:00 nunca queda pegado ni oculto.
             */

            .horario-timeline-day::before{
                content:"";
                position:absolute;
                top:var(--timeline-padding-top);
                right:0;
                bottom:0;
                left:0;

                background-image:
                    repeating-linear-gradient(
                        to bottom,
                        transparent 0,
                        transparent calc(
                            var(--timeline-step) - 1px
                        ),
                        #EEF2F7 calc(
                            var(--timeline-step) - 1px
                        ),
                        #EEF2F7 var(--timeline-step)
                    ),

                    repeating-linear-gradient(
                        to bottom,
                        transparent 0,
                        transparent calc(
                            var(--timeline-hour) - 1px
                        ),
                        rgba(15,39,73,.10) calc(
                            var(--timeline-hour) - 1px
                        ),
                        rgba(15,39,73,.10) var(--timeline-hour)
                    );

                pointer-events:none;
            }

            .horario-timeline-day:last-child{
                border-right:0;
            }

            .horario-timeline-day.drag-over{
                background-color:rgba(27,58,107,.025);
                outline:2px dashed rgba(27,58,107,.45);
                outline-offset:-3px;
            }

            .horario-timeline-day.drag-invalid{
                background-color:rgba(219,8,8,.035);
                outline-color:rgba(219,8,8,.65);
            }

            /* ================================================
               SIN CLASES
            ================================================= */

            .horario-timeline-empty{
                position:absolute;
                top:${TIMELINE.paddingSuperior + 18}px;
                left:50%;
                transform:translateX(-50%);
                color:#CBD5E1;
                font-size:9px;
                font-weight:900;
                letter-spacing:.08em;
                text-transform:uppercase;
                white-space:nowrap;
                pointer-events:none;
            }

            .horario-timeline-receso{
                position:absolute;
                left:8px;
                right:8px;
                z-index:4;
                display:flex;
                align-items:center;
                justify-content:center;
                border:1px dashed #FCA5A5;
                border-radius:12px;
                background:rgba(254,226,226,.74);
                color:#B91C1C;
                font-size:10px;
                font-weight:900;
                letter-spacing:.02em;
                text-transform:uppercase;
                pointer-events:none;
                box-shadow:0 3px 10px rgba(185,28,28,.05);
            }

            /* ================================================
               POSICIÓN CLASE
            ================================================= */

            .horario-timeline-item{
                position:absolute;
                z-index:8;
                min-width:0;
                padding:0 4px;
            }

            .horario-timeline-item:hover{
                z-index:30;
            }

            /* ================================================
               CARD
            ================================================= */

            .horario-clase-timeline{
                position:relative;
                display:flex;
                width:100%;
                height:100%;
                align-items:flex-start;
                border:1px solid;
                border-radius:14px;

                box-shadow:
                    0 4px 14px
                    rgba(15,39,73,.08);

                transition:
                    transform .15s ease,
                    box-shadow .15s ease;
            }

            .horario-clase-timeline:hover{
                transform:translateY(-1px);

                box-shadow:
                    0 10px 24px
                    rgba(15,39,73,.14);
            }

            .horario-card-accent{
                width:5px;
                flex:0 0 5px;
                align-self:stretch;
            }

            .horario-card-content{
                display:flex;
                min-width:0;
                flex:1;
                flex-direction:column;
                justify-content:flex-start;
                gap:3px;

                padding:
                    11px
                    43px
                    10px
                    42px;
            }

            .horario-grupo-cabecera{
                display:flex;
                flex-wrap:wrap;
                min-width:0;
                align-items:center;
                gap:14px;
            }

            .horario-grupo-icono{
                display:flex;
                width:52px;
                height:52px;
                flex:0 0 52px;
                align-items:center;
                justify-content:center;
                border-radius:16px;
                background:linear-gradient(145deg,#6366F1,#4F46E5);
                color:#FFFFFF;
                box-shadow:0 8px 18px rgba(79,70,229,.22);
            }

            .horario-grupo-icono svg{
                width:27px;
                height:27px;
            }

            .horario-grupo-titulo{
                min-width:0;
            }

            .horario-grupo-titulo h3{
                overflow:hidden;
                color:#0F2749;
                font-size:20px;
                font-weight:900;
                line-height:1.15;
                text-overflow:ellipsis;
                white-space:nowrap;
            }

            .horario-grupo-titulo p{
                margin-top:5px;
                color:#7186A5;
                font-size:13px;
                font-weight:700;
            }

            .horario-timeline-head-time{
                gap:8px;
                color:#0F2749;
                font-size:12px;
                letter-spacing:0;
            }

            .horario-card-title{
                color:inherit;
                font-size:11px;
                font-weight:900;
                line-height:1.18;
                overflow:hidden;

                display:-webkit-box;
                -webkit-box-orient:vertical;
                -webkit-line-clamp:2;

                word-break:normal;
            }

            .horario-card-secondary{
                color:inherit;
                font-size:9px;
                font-weight:800;
                line-height:1.15;
                overflow:hidden;
                text-overflow:ellipsis;
                white-space:nowrap;
            }

            .horario-card-third{
                color:#64748B;
                font-size:8.5px;
                font-weight:650;
                line-height:1.15;
                overflow:hidden;
                text-overflow:ellipsis;
                white-space:nowrap;
            }

            .horario-card-time{
                display:inline-flex;
                width:max-content;
                max-width:100%;
                align-items:center;
                justify-content:center;

                margin-top:auto;

                border:
                    1px solid
                    rgba(148,163,184,.28);

                border-radius:8px;

                background:
                    rgba(255,255,255,.96);

                padding:
                    4px
                    8px;

                color:#0F2749;
                font-size:8.5px;
                font-weight:900;
                line-height:1;
                white-space:nowrap;

                box-shadow:
                    0 2px 5px
                    rgba(15,39,73,.04);
            }

            /* ================================================
               ELIMINAR
            ================================================= */

            .horario-clase-timeline
            .btn-eliminar-horario{
                position:absolute;
                top:8px;
                right:8px;

                display:flex;

                width:30px;
                height:30px;

                align-items:center;
                justify-content:center;

                border:1px solid #FECACA;
                border-radius:9px;

                background:
                    rgba(255,255,255,.97);

                color:#DB0808;

                box-shadow:
                    0 3px 8px
                    rgba(219,8,8,.08);

                transition:
                    background .15s ease,
                    transform .15s ease;
            }

            .horario-clase-timeline
            .btn-eliminar-horario:hover{
                background:#FFF1F2;
                transform:scale(1.04);
            }

            /* ================================================
               DRAG
            ================================================= */

            .horario-clase.dragging{
                opacity:.42;
            }

            .horario-drop-preview{
                position:absolute;
                z-index:50;

                left:5px;
                right:5px;

                height:3px;

                border-radius:999px;
                background:#10B981;

                pointer-events:none;
            }

            .horario-drop-preview.invalid{
                background:#DB0808;
            }

            .horario-drop-preview-label{
                position:absolute;
                top:-14px;
                right:2px;
                max-width:100%;
                overflow-wrap:anywhere;

                border-radius:999px;
                background:#0F2749;

                padding:
                    4px
                    8px;

                color:#FFFFFF;

                font-size:8px;
                font-weight:900;

                white-space:normal;

                box-shadow:
                    0 3px 10px
                    rgba(15,39,73,.18);
            }

            .horario-drop-preview.invalid
            .horario-drop-preview-label{
                background:#DB0808;
            }

            .horario-timeline-head-time,
            .horario-timeline-head-day{
                min-height:48px;
                padding:0 12px;
            }
            .horario-timeline-head-time{
                justify-content:flex-end;
                text-transform:none;
                font-weight:700;
            }
            .horario-timeline-head-day{
                align-items:flex-start;
                margin:0;
                border:0;
                border-right:1px solid #DCE4EE;
                border-radius:0;
            }
            .horario-timeline-head-day strong{font-size:14px;font-weight:800;}

            .horario-timeline-axis{background:#F8FAFC;}
            .horario-timeline-axis-label,
            .horario-card-time,
            .horario-timeline-receso{font-variant-numeric:tabular-nums;}
            .horario-timeline-axis-label{color:#64748B;font-size:11px;font-weight:600;}
            .horario-timeline-axis-label.major{font-size:13px;font-weight:800;}
            .horario-timeline-day::before{
                background-image:
                    repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--timeline-hour) - 1px), #DCE4EE calc(var(--timeline-hour) - 1px), #DCE4EE var(--timeline-hour)),
                    repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--timeline-step) - 1px), #EEF2F7 calc(var(--timeline-step) - 1px), #EEF2F7 var(--timeline-step));
            }
            .horario-timeline-empty{
                left:12px;
                transform:none;
                color:#64748B;
                font-size:11px;
                font-weight:600;
                letter-spacing:0;
                text-transform:none;
            }
            .horario-timeline-receso{
                inset-inline:5px;
                flex-direction:column;
                align-items:flex-start;
                padding-inline:6px;
                border-radius:6px;
                color:#991B1B;
                font-size:10px;
                font-weight:600;
                line-height:1.15;
                letter-spacing:0;
                text-align:left;
                text-transform:none;
                box-shadow:none;
            }
            .horario-timeline-receso strong{font-weight:800;}
            .horario-clase-timeline,
            .horario-clase-timeline:hover{
                border-radius:8px;
                box-shadow:none;
                transform:none;
            }
            .horario-clase-timeline[draggable="true"]{cursor:grab;}
            .horario-card-accent{flex:0 0 1px;}
            .horario-card-content{gap:3px;padding:7px;overflow-wrap:anywhere;}
            .horario-clase-timeline.con-espacio .horario-card-content{align-self:safe center;}
            .horario-card-title,
            .horario-card-secondary{
                display:block;
                overflow:visible;
                overflow-wrap:anywhere;
                white-space:normal;
                flex-shrink:0;
            }
            .horario-card-title{font-size:13px;font-weight:800;line-height:1.12;}
            .horario-card-secondary{font-size:11px;font-weight:600;line-height:1.15;}
            .horario-clase-timeline .btn-eliminar-horario{top:auto;right:3px;bottom:3px;width:24px;height:24px;}
            .horario-clase-timeline:has(.btn-eliminar-horario) .horario-card-time{padding-right:24px;}
            .horario-card-third{display:flex;flex-wrap:wrap;gap:1px 5px;color:inherit;font-size:10px;white-space:normal;}
            .horario-card-location{min-width:0;overflow-wrap:anywhere;}
            .horario-card-recovery-label{font-weight:800;}
            .horario-clase-timeline.es-recuperacion{border-style:dashed;}
            .horario-card-time{
                display:flex;
                gap:5px;
                justify-content:flex-start;
                margin-top:2px;
                width:auto;
                border:0;
                padding:0;
                background:none;
                box-shadow:none;
                font-size:10px;
                line-height:1.15;
            }
            .horario-card-day{display:none;}
            .horario-timeline-scroll:focus-visible{outline:2px solid #4F46E5;outline-offset:-2px;}
            .horario-turno-titulo{position:sticky;left:0;width:max-content;}
            .horario-leyenda{
                display:flex;
                flex-wrap:wrap;
                gap:6px 16px;
                padding:8px 12px;
                border-top:1px solid #DCE4EE;
                color:#475569;
                font-size:11px;
            }
            .horario-leyenda span{display:inline-flex;align-items:center;gap:6px;}
            .horario-leyenda span::before{
                content:"";
                width:12px;
                height:10px;
                border:1px solid #64748B;
                border-radius:2px;
                background:#EEF2FF;
            }
            .horario-leyenda .leyenda-libre::before{background:#FFFFFF;}
            .horario-leyenda .leyenda-receso::before{border-style:dashed;background:#FEE2E2;}
            .horario-leyenda .leyenda-recuperacion::before{border-style:dashed;background:#EFF6FF;}
            @container (max-width:760px){
                .horario-timeline-grid{--horario-ancho-eje:62px;min-width:1294px;}
                .horario-timeline-axis-label{padding-right:10px;}
                .horario-card-day{display:inline;}
            }
        `;

        document.head.appendChild(
            style
        );
    }

    // =========================================================
    // RANGO GLOBAL
    // =========================================================

    function referenciasDelGrupo(grupo) {
        if (grupo.referenciasTurno) return grupo.referenciasTurno;
        if (grupo.tipo === 'profesor') return window.referenciasProfesores?.[grupo.id] || [];
        if (grupo.tipo !== 'grado') return [];
        const grado = grupo.grado || grupo.bloques[0]?.grado;
        const preferencia = window.preferenciasHorario?.find(p => p.nivel === grado?.nivel);
        const turnosConClase = new Set(grupo.bloques.map(bloque => aMinutos(bloque.hora_inicio) < 720 ? 'mañana' : 'tarde'));
        if (grado?.turno) turnosConClase.add(grado.turno);
        const turno = turnosConClase.size === 1 ? [...turnosConClase][0] : 'completo';
        return grado?.horas_referencia ?? referenciasDelNivel(preferencia, turno);
    }

    function rangoTimeline(grupo, paddingSuperior, pxPorMinuto) {
        const referencias = referenciasDelGrupo(grupo).flatMap(hora => hora.split(' - ')).map(aMinutos);
        const intervalos = [...grupo.bloques, ...recesosVisiblesGrupo(grupo)]
            .map(bloque => [aMinutos(bloque.hora_inicio), aMinutos(bloque.hora_fin)])
            .sort(([inicioA], [inicioB]) => inicioA - inicioB);
        const limites = grupo.bloques.length && !reorganizando ? intervalos.flat() : [...referencias, ...intervalos.flat()];
        const desde = limites.length ? Math.min(...limites, ...(reorganizando ? [TIMELINE.inicio] : [])) : TIMELINE.inicio;
        const finContenido = limites.length ? Math.max(...limites) : desde + 60;
        const hasta = Math.max(desde + 1, finContenido, reorganizando ? TIMELINE.finMaximo : desde);

        // Comprimir solo pausas largas entre clases o recesos de todo el turno.
        // El modo de reorganización conserva una escala lineal para el arrastre.
        const pausas = [];
        if (!reorganizando && grupo.bloques.length && ['grado', 'profesor'].includes(grupo.tipo)) {
            let cubiertoHasta = desde;
            for (const [inicio, fin] of intervalos) {
                if (inicio - cubiertoHasta >= 30) pausas.push([cubiertoHasta, inicio]);
                cubiertoHasta = Math.max(cubiertoHasta, fin);
            }
        }

        const posicion = minuto => {
            const reduccion = pausas.reduce((total, [inicio, fin]) => {
                const recorrido = Math.max(0, Math.min(minuto, fin) - inicio);
                return total + recorrido * (pxPorMinuto - 24 / (fin - inicio));
            }, 0);
            return paddingSuperior + (minuto - desde) * pxPorMinuto - reduccion;
        };

        return { pxPorMinuto, desde, hasta, paddingSuperior, posicion, pausas, alto: posicion(hasta) };
    }

    // =========================================================
    // DATOS CARD
    // =========================================================

    function datosTarjeta(
        bloque
    ) {
        const datos =
            datosClase(
                bloque
            );

        if (
            getAgrupaPor() ===
            'profesor'
        ) {
            return {
                principal:
                    datos.curso,

                secundario:
                    datos.aula,

                tercero:
                    datos.grado,
            };
        }

        if (
            getAgrupaPor() ===
            'aula'
        ) {
            return {
                principal:
                    datos.curso,

                secundario:
                    datos.profesor,

                tercero:
                    datos.grado,
            };
        }

        return {
            principal:
                datos.curso,

            secundario:
                datos.profesor,

            tercero:
                datos.aula,
        };
    }

    // =========================================================
    // SUPERPOSICIONES
    // =========================================================

    function calcularDistribucionDia(
        bloques
    ) {
        const elementos = [
            ...bloques,
        ]
            .map(
                (bloque) => ({
                    bloque,

                    inicio:
                        aMinutos(
                            bloque.hora_inicio
                        ),

                    fin:
                        aMinutos(
                            bloque.hora_fin
                        ),

                    lane:
                        0,

                    totalLanes:
                        1,
                })
            )
            .filter(
                (item) =>
                    item.inicio >
                    0
                    &&
                    item.fin >
                    item.inicio
            )
            .sort(
                (a, b) =>
                    a.inicio -
                    b.inicio
                    ||
                    a.fin -
                    b.fin
            );

        let grupoActual =
            [];

        let finalGrupo =
            -1;

        const cerrarGrupo = () => {
            if (
                !grupoActual.length
            ) {
                return;
            }

            const total =
                Math.max(
                    1,

                    ...grupoActual.map(
                        (item) =>
                            item.lane +
                            1
                    )
                );

            grupoActual.forEach(
                (item) => {
                    item.totalLanes =
                        total;
                }
            );

            grupoActual =
                [];

            finalGrupo =
                -1;
        };

        elementos.forEach(
            (item) => {
                if (
                    grupoActual.length
                    &&
                    item.inicio >=
                    finalGrupo
                ) {
                    cerrarGrupo();
                }

                const ocupados =
                    new Set(
                        grupoActual
                            .filter(
                                (existente) =>
                                    existente.fin >
                                    item.inicio
                            )
                            .map(
                                (existente) =>
                                    existente.lane
                            )
                    );

                let lane =
                    0;

                while (
                    ocupados.has(
                        lane
                    )
                ) {
                    lane++;
                }

                item.lane =
                    lane;

                grupoActual.push(
                    item
                );

                finalGrupo =
                    Math.max(
                        finalGrupo,
                        item.fin
                    );
            }
        );

        cerrarGrupo();

        return elementos;
    }

    function calcularLanesDia(
        grupo,
        diaNumero
    ) {
        const distribucion =
            calcularDistribucionDia(
                grupo.bloques.filter(
                    (bloque) =>
                        diaANumero(
                            bloque.dia_semana
                        ) ===
                        diaNumero
                )
            );

        return distribucion.length
            ? Math.max(
                1,

                ...distribucion.map(
                    (item) =>
                        item.totalLanes
                )
            )
            : 1;
    }

    function anchoDia(
        lanes
    ) {
        if (
            lanes <=
            1
        ) {
            return (
                TIMELINE.anchoDia
            );
        }

        return Math.min(
            TIMELINE.anchoDiaMax,

            TIMELINE.anchoDia
            +
            (
                lanes -
                1
            )
            *
            TIMELINE.anchoCarril
        );
    }

    function plantillaColumnas(
        grupo
    ) {
        const columnas =
            DIAS.map(
                (dia) => {
                    const ancho =
                        anchoDia(
                            calcularLanesDia(
                                grupo,
                                dia.numero
                            )
                        );

                    return calcularLanesDia(grupo, dia.numero) <= 1
                        ? 'minmax(0, 1fr)'
                        : `minmax(${ancho}px, 1fr)`;
                }
            );

        return (
            `var(--horario-ancho-eje, ${TIMELINE.anchoHora}px) `
            +
            columnas.join(
                ' '
            )
        );
    }

    // =========================================================
    // CARD DE CLASE
    // =========================================================

    function tarjetaHorario(bloque) {
        const datos =
            datosTarjeta(
                bloque
            );

        const color =
            colorCurso(
                datos.principal
            );

        const eliminar =
            puedeArrastrar() && !bloque.recuperacion_id
                ? `
                    <button
                        type="button"
                        class="
                            btn-eliminar-horario
                        "
                        data-eliminar-horario-id="${esc(
                            bloque.id
                        )}"
                        draggable="false"
                        title="Eliminar clase del horario semanal" aria-label="Eliminar clase del horario semanal"
                    >
                        <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                        >
                            <path
                                d="M3 6h18"
                            />

                            <path
                                d="M8 6V4h8v2"
                            />

                            <path
                                d="M19 6l-1 14H6L5 6"
                            />

                            <path
                                d="
                                    M10 11v5
                                    M14 11v5
                                "
                            />
                        </svg>
                    </button>
                `
                : '';

        return `
            <article
                class="
                    horario-clase
                    horario-clase-timeline
                    ${bloque.recuperacion_id ? 'es-recuperacion' : ''}
                "
                draggable="${
                    puedeArrastrar() && !bloque.recuperacion_id
                        ? 'true'
                        : 'false'
                }"
                data-horario-id="${esc(
                    bloque.id
                )}"
                style="
                    background:${color.bg};
                    border-color:${color.border};
                    color:${color.titulo};
                "
                title="${esc(
                    `${datos.principal} | ${datos.secundario} | ${datos.tercero} | ${bloque.hora_inicio} - ${bloque.hora_fin}`
                )}"
            >
                <div
                    class="
                        horario-card-accent
                    "
                    style="
                        background:${color.acento};
                    "
                ></div>

                ${eliminar}

                <div
                    class="
                        horario-card-content
                    "
                >
                    <div
                        class="
                            horario-card-title
                        "
                    >
                        ${esc(datos.principal)}
                    </div>

                    <div
                        class="
                            horario-card-secondary
                        "
                    >
                        ${esc(
                            datos.secundario
                        )}
                    </div>

                    <div
                        class="
                            horario-card-third
                        "
                    >
                        ${bloque.recuperacion_id ? '<span class="horario-card-recovery-label">Recuperación</span>' : ''}
                        <span class="horario-card-location">${esc(datos.tercero)}</span>
                    </div>

                    <div
                        class="
                            horario-card-time
                        "
                    >
                        <span class="horario-card-day">${esc(DIAS.find(dia => dia.numero === diaANumero(bloque.dia_semana))?.texto || '')}</span>
                        <span>${esc(bloque.hora_inicio)}–${esc(bloque.hora_fin)}</span>
                    </div>
                </div>
            </article>
        `;
    }

    // =========================================================
    // EJE HORARIO
    // =========================================================

    function crearEtiquetasTiempo(
        rango, grupo, limites
    ) {
        const dentroDePausa = minuto => rango.pausas.some(([inicio, fin]) => minuto > inicio && minuto < fin);
        const etiquetas = [];

        for (let minuto = rango.desde; minuto < rango.hasta; minuto += 60) {
            const inicio = rango.posicion(minuto);
            const fin = rango.posicion(Math.min(minuto + 60, rango.hasta));
            if (fin - inicio < 22 || dentroDePausa(minuto)) continue;
            etiquetas.push(
                `<span class="horario-timeline-axis-label major" style="top:${(inicio + fin) / 2}px">${aTexto(minuto)}</span>`
            );
        }

        let referencias = referenciasDelGrupo(grupo);
        if (!grupo.bloques.length && !referencias.length) return '';
        if (!referencias.length) {
            if (!grupo.bloques.length) return '';
            const intervalos = grupo.bloques.map(b => ({inicio: aMinutos(b.hora_inicio), fin: aMinutos(b.hora_fin)}));
            const limites = [...new Set(intervalos.flatMap(b => [b.inicio, b.fin]))].sort((a, b) => a - b);
            referencias = limites.slice(0, -1).flatMap((inicio, indice) => {
                const fin = limites[indice + 1];
                return intervalos.some(b => b.inicio <= inicio && b.fin >= fin)
                    ? [`${aTexto(inicio)} - ${aTexto(fin)}`] : [];
            });
        }
        if (referencias?.length && referencias.every(hora => hora.includes(' - '))) {
            const filas = referencias.map(hora => {
                const [inicio, fin] = hora.split(' - ').map(aMinutos);
                return { inicio: Math.max(inicio, rango.desde), fin: Math.min(fin, rango.hasta), hora: hora.replace(' - ', '–') };
            }).filter(fila => fila.fin > fila.inicio &&
                !rango.pausas.some(([inicio, fin]) => fila.inicio >= inicio && fila.fin <= fin)
            ).sort((a, b) => a.inicio - b.inicio);
            if (!filas.length) return '';

            for (const fila of filas) {
                for (const minuto of [fila.inicio, fila.fin]) {
                    if (minuto > rango.desde && minuto < rango.hasta && !dentroDePausa(minuto)) limites.push(minuto);
                }
            }

            if (!['grado', 'profesor'].includes(grupo.tipo)) {
                return filas.map(fila => {
                    const top = rango.posicion(fila.inicio);
                    const alto = rango.posicion(fila.fin) - top;
                    return alto < 22 ? '' : `<div class="horario-timeline-reference-row" style="top:${top}px;height:${alto}px">${esc(fila.hora)}</div>`;
                }).join('');
            }

            const margen = 4;
            const paso = 36;
            if (filas.length * paso + margen * 2 > rango.alto) {
                return `<div class="horario-referencias-desplazables" tabindex="0" aria-label="Referencias visuales de hora">${filas.map(fila =>
                    `<div class="horario-referencia-hora">${esc(fila.hora)}</div>`).join('')}</div>`;
            }

            // Mantener las etiquetas cerca de su intervalo, con espacio entre cuadros.
            let siguiente = margen;
            return filas.map((fila, indice) => {
                const centro = (rango.posicion(fila.inicio) + rango.posicion(fila.fin)) / 2;
                const maximo = rango.alto - margen - (filas.length - indice) * paso;
                const top = Math.min(maximo, Math.max(siguiente, centro - paso / 2));
                siguiente = top + paso;
                return `<div class="horario-timeline-reference-row horario-referencia-hora" style="top:${top}px;height:${paso - 4}px">${esc(fila.hora)}</div>`;
            }).join('');
        }
        if (referencias?.length) return referencias.map(hora => {
            const partes = hora.split(' - ');
            const inicio = aMinutos(partes[0]);
            return {hora: partes.join('–'), minuto: partes[1] ? (inicio + aMinutos(partes[1])) / 2 : inicio};
        }).filter(m => m.minuto >= rango.desde && m.minuto <= rango.hasta && !dentroDePausa(m.minuto))
            .map(m => `<span class="horario-timeline-axis-label major" style="top:${Math.max(12, Math.min(rango.alto - 12, rango.posicion(m.minuto)))}px">${esc(m.hora)}</span>`).join('');
        return etiquetas.join(
            ''
        );
    }

    function horaCortaReferencia(hora) { return aTexto(aMinutos(hora)); }

    // =========================================================
    // RENDER DÍA
    // =========================================================

    function guiasTimeline(rango, limites, bloques = []) {
        const visibles = limites.filter(minuto => !bloques.some(bloque =>
            aMinutos(bloque.hora_inicio) < minuto && minuto < aMinutos(bloque.hora_fin)
        ));
        if (!visibles.length) return 'none';
        const paradas = visibles.map(minuto => {
            const y = rango.posicion(minuto);
            return `transparent ${Math.max(0, y - 1)}px, #dce4ee ${Math.max(0, y - 1)}px ${y}px, transparent ${y}px`;
        });
        return `linear-gradient(to bottom, ${paradas.join(', ')})`;
    }

    function renderDiaTimeline(
        grupo,
        dia,
        rango,
        limites
    ) {
        const bloquesDia =
            grupo.bloques.filter(
                (bloque) =>
                    diaANumero(
                        bloque.dia_semana
                    ) ===
                    dia.numero
            );

        const recesosGrupo = recesosVisiblesGrupo(grupo);
        const guias = grupo.tipo === 'profesor' ? 'none' : guiasTimeline(rango, limites, [...bloquesDia, ...recesosGrupo]);
        const recesos =
            recesosGrupo
                .map(
                    (receso) => {
                        const inicio =
                            aMinutos(
                                receso.hora_inicio
                            );

                        const fin =
                            aMinutos(
                                receso.hora_fin
                            );

                        if (
                            fin <= rango.desde
                            ||
                            inicio >= rango.hasta
                        ) {
                            return '';
                        }

                        const top = rango.posicion(Math.max(inicio, rango.desde));
                        const finVisible = rango.posicion(Math.min(fin, rango.hasta));
                        const alto = Math.max(0, finVisible - top - 4);

                        return `
                            <div
                                class="horario-timeline-receso"
                                style="
                                    top:${top + 2}px;
                                    height:${alto}px;
                                "
                            >
                                <strong>${esc(receso.nombre)}</strong>
                                <span>${esc(receso.hora_inicio)}–${esc(receso.hora_fin)}</span>
                            </div>
                        `;
                    }
                )
                .join(
                    ''
                );

        const items =
            calcularDistribucionDia(
                bloquesDia
            )
                .map(
                    (item) => {
                        const top = rango.posicion(item.inicio);
                        const alto = rango.posicion(item.fin) - top - 6;

                        const porcentaje =
                            100 /
                            item.totalLanes;

                        const left =
                            item.lane
                            *
                            porcentaje;

                        return `
                            <div
                                class="
                                    horario-timeline-item
                                "
                                data-duracion="${item.fin - item.inicio}"
                                style="
                                    top:${top + 3}px;
                                    height:${alto}px;
                                    left:calc(
                                        ${left}% + 4px
                                    );
                                    width:calc(
                                        ${porcentaje}% - 8px
                                    );
                                "
                            >
                                ${tarjetaHorario(item.bloque)}
                            </div>
                        `;
                    }
                )
                .join(
                    ''
                );

        return `
            <div
                class="
                    horario-timeline-day
                    horario-dropzone
                "
                data-grupo="${esc(
                    grupo.clave
                )}"
                data-dia="${dia.numero}"
                data-rango-desde="${rango.desde}"
                data-rango-hasta="${rango.hasta}"
                data-px-minuto="${rango.pxPorMinuto}"
                data-padding-superior="${rango.paddingSuperior}"
                style="
                    height:${rango.alto}px;

                    --horario-guias-dia:${guias};
                "
            >
                ${
                    bloquesDia.length || !grupo.bloques.length || grupo.esContinuacion
                        ? ''
                        : `
                            <span
                                class="
                                    horario-timeline-empty
                                "
                            >
                                Sin clases
                            </span>
                        `
                }

                ${recesos}

                ${items}
            </div>
        `;
    }

    // =========================================================
    // RENDER GRUPO
    // =========================================================

    function seccionesPorTurno(grupo) {
        if (reorganizando) return [grupo];

        const referencias = referenciasDelGrupo(grupo);
        const recesos = recesosVisiblesGrupo(grupo);
        const esTarde = hora => aMinutos(hora.split(' - ')[0]) >= 720;
        const turnos = [false, true].map(tarde => ({
            ...grupo,
            tituloTurno: tarde ? 'Tarde' : 'Mañana',
            bloques: grupo.bloques.filter(bloque => esTarde(horaCortaReferencia(bloque.hora_inicio)) === tarde),
            referenciasTurno: referencias.filter(hora => esTarde(hora) === tarde),
            recesosTurno: recesos.filter(receso => esTarde(receso.hora_inicio) === tarde),
        })).filter(turno => turno.bloques.length || turno.referenciasTurno.length || turno.recesosTurno.length);

        return turnos.length === 2 || turnos[0]?.tituloTurno === 'Tarde' ? turnos : [grupo];
    }
    function renderCuadricula(grupoCompleto, pxPorMinuto, turno, indice) {
        const grupo = { ...turno, esContinuacion: indice > 0 };
        const usaFilas = grupo.tipo === 'grado' || grupo.tipo === 'profesor';
        const rango = rangoTimeline(grupo, usaFilas ? 0 : TIMELINE.paddingSuperior, pxPorMinuto);

        const limitesEje = [];
        const mostrarHoras = !grupo.esContinuacion || grupo.referenciasTurno.length > 0;
        const eje = mostrarHoras ? crearEtiquetasTiempo(rango, grupo, limitesEje) : '';
        const limites = [...new Set(limitesEje)].sort((a, b) => a - b);
        const guias = grupo.tipo === 'profesor' ? 'none' : guiasTimeline(rango, limites);
        const columnas = plantillaColumnas(grupoCompleto);

        const headers =
            DIAS
                .map(
                    (dia) =>
                        `
                            <div
                                class="
                                    horario-timeline-head-day
                                "
                            >
                                <strong>
                                    ${dia.texto}
                                </strong>

                            </div>
                        `
                )
                .join(
                    ''
                );

        const dias =
            DIAS
                .map(
                    (dia) =>
                        renderDiaTimeline(
                            grupo,
                            dia,
                            rango,
                            limites
                        )
                )
                .join(
                    ''
                );

        return `
                <div role="region" aria-label="${grupo.tituloTurno || 'Cuadrícula semanal'}">
                    ${grupo.tituloTurno ? `<div class="border-y border-slate-200 bg-slate-50"><h4 class="horario-turno-titulo px-5 py-2 text-sm font-bold text-slate-800">${grupo.tituloTurno}</h4></div>` : ''}
                    <div
                        class="
                            horario-timeline-grid
                        "
                        style="--horario-guias:${guias}"
                    >
                        ${grupo.esContinuacion ? '' : `
                        <div
                            class="
                                horario-timeline-head
                            "
                            style="
                                grid-template-columns:
                                    ${columnas};
                            "
                        >
                            <div
                                class="
                                    horario-timeline-head-time
                                "
                            >
                                Hora
                                ${usaFilas ? `<button type="button" class="editar-horas-visuales" data-editar-profesor="${grupoCompleto.tipo === 'profesor' ? esc(grupoCompleto.id) : ''}" data-editar-nombre="${esc(grupoCompleto.nombre)}" data-editar-grado="${grupoCompleto.tipo === 'grado' ? esc(grupoCompleto.id) : ''}" data-editar-turno="${esc((grupoCompleto.grado || grupoCompleto.bloques[0]?.grado)?.turno || '')}" data-editar-horas-propias="${esc(JSON.stringify(grupoCompleto.grado?.horas_referencia ?? null))}" data-editar-horas-nivel="${esc(grupoCompleto.grado?.nivel || grupoCompleto.bloques[0]?.grado?.nivel || '')}" data-editar-horas-rangos="${esc(JSON.stringify([...new Set(grupoCompleto.bloques.map(b => `${horaCortaReferencia(b.hora_inicio)} - ${horaCortaReferencia(b.hora_fin)}`))].sort()))}">Editar</button>` : ''}
                            </div>

                            ${headers}
                        </div>
                        `}

                        <div
                            class="
                                horario-timeline-body
                            "
                            style="
                                grid-template-columns:
                                    ${columnas};
                            "
                        >
                            <div
                                class="
                                    horario-timeline-axis
                                "
                                style="
                                    height:${rango.alto}px;
                                "
                            >
                                ${eje}
                            </div>

                            ${dias}
                        </div>
                    </div>
                </div>
        `;
    }

    function renderTablaGrupo(grupo, pxPorMinuto = TIMELINE.pxPorMinuto) {
        return `
            <section
                class="
                    horario-card
                    overflow-hidden
                    rounded-2xl
                    border
                    border-slate-200
                    bg-white
                    shadow-sm
                "
                data-grupo-card="${esc(
                    grupo.clave
                )}"
            >
                <div
                    class="
                        horario-grupo-cabecera

                        border-b
                        border-slate-200
                        px-5
                        py-4
                    "
                >
                    <span
                        class="horario-grupo-icono"
                        aria-hidden="true"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M3 6.5 12 2l9 4.5v5.2c0 4.7-3.8 8.8-9 10.3-5.2-1.5-9-5.6-9-10.3z" />
                            <path d="m8 11 4 2 4-2" />
                            <path d="M12 13v6" />
                        </svg>
                    </span>

                    <div class="horario-grupo-titulo">
                        <h3
                        >
                            ${esc(
                                grupo.nombre
                            )}
                        </h3>

                        <p
                        >
                            ${grupo.bloques.length}

                            ${
                                grupo.bloques.length ===
                                1
                                    ? 'clase programada'
                                    : 'clases programadas'
                            }
                        </p>
                    </div>

                    <div
                        class="
                            ml-auto
                            flex
                            flex-wrap
                            items-center
                            gap-2
                        "
                    >
                        <span
                            class="
                                rounded-full
                                px-3
                                py-1.5
                                text-[11px]
                                font-semibold
                            "
                            style="
                                background:#F1F5F9;
                                color:#1B3A6B;
                            "
                        >
                            ${
                                institucionActiva ===
                                'colegio'
                                    ? 'Colegio'
                                    : 'Academia'
                            }
                        </span>

                        ${reorganizando ? `<button type="button" class="horario-export-btn" data-terminar-reorganizacion>Terminar reorganización</button>` : ''}
                        ${puedeEditarHorario() && getAgrupaPor() === 'grado' && !reorganizando && grupo.bloques.length ? `<button type="button" class="horario-export-btn" data-reorganizar>Reorganizar horario</button>` : ''}
                        ${puedeEditarHorario() && !reorganizando && grupo.bloques.length ? `<button type="button" class="horario-export-btn" data-recuperar-grupo="${esc(grupo.clave)}">Reprogramar clase</button>` : ''}
                        ${grupo.bloques.length || grupo.tipo === 'aula' ? `
                        <button
                            type="button"
                            class="
                                horario-export-btn
                                btn-exportar-grupo
                            "
                            data-exportar-grupo="${esc(
                                grupo.clave
                            )}"
                            data-formato="excel"
                        >
                            Excel
                        </button>

                        <button
                            type="button"
                            class="
                                horario-export-btn
                                btn-exportar-grupo
                            "
                            data-exportar-grupo="${esc(
                                grupo.clave
                            )}"
                            data-formato="imagen"
                        >
                            Imagen
                        </button>

                        <button
                            type="button"
                            class="
                                horario-export-btn
                                horario-export-btn-pdf
                                btn-exportar-grupo
                            "
                            data-exportar-grupo="${esc(
                                grupo.clave
                            )}"
                            data-formato="pdf"
                        >
                            PDF
                        </button>
                        ` : ''}
                    </div>
                </div>

                ${grupo.tipo === 'aula' ? `<div data-horas-libres-aula="${esc(grupo.id)}"></div>` : ''}
                <div class="horario-leyenda">
                    <span>Clase</span>
                    ${grupo.tipo === 'grado' ? '<span class="leyenda-receso">Receso</span>' : ''}
                    <span class="leyenda-recuperacion">Recuperación</span>
                </div>
                <div class="horario-timeline-scroll" tabindex="0" role="region" aria-label="Horario de ${esc(grupo.nombre)}">
                    ${seccionesPorTurno(grupo).map((turno, indice) => renderCuadricula(grupo, pxPorMinuto, turno, indice)).join('')}
                </div>
            </section>
        `;
    }

    // =========================================================
    // RENDER GENERAL
    // =========================================================

    document.addEventListener('preferencias-horario-actualizadas', () => cargarDatos({ silencioso: true }));
    document.addEventListener('referencias-horario-cargadas', () => render());
    document.addEventListener('referencias-grados-actualizadas', () => cargarDatos());

    contenedor.addEventListener('click', event => {
        if (event.target.closest('[data-limpiar-filtros]')) {
            btnReset?.click();
            return;
        }
        if (!event.target.closest('[data-reintentar-horarios]')) return;
        estadoCargaHorario = 'cargando';
        render();
        cargarDatos();
    });

    function render() {
        if (estadoCargaHorario !== 'listo') {
            gruposVisibles = [];
            const huboError = estadoCargaHorario === 'error';
            contenedor.innerHTML = `
                <div class="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
                    <p role="status" class="font-semibold text-slate-800">${huboError ? 'No se pudieron cargar los horarios' : 'Cargando horarios…'}</p>
                    ${huboError ? '<button type="button" class="horario-export-btn mt-4" data-reintentar-horarios>Volver a intentar</button>' : ''}
                </div>
            `;
            return;
        }
        const institucionales =
            horariosCache.filter(
                horarioEsDeInstitucion
            );

        cargarFiltros(
            institucionales
        );

        if (gradoInicial) {
            if ([...filtroGrado.options].some(opcion => opcion.value === gradoInicial)) {
                filtroGrado.value = gradoInicial;
                actualizarCustomFiltro(filtroGrado);
            }
            gradoInicial = null;
        }

        const filtrados =
            aplicarFiltros(
                institucionales
            );

        actualizarEstadisticas(
            filtrados
        );

        actualizarTituloVista();
        document.dispatchEvent(new CustomEvent('vista-jornada-visual', { detail: {
            vista: vistaActual,
            profesor: filtroProfesor.value,
            profesores: profesoresCache.map(profesor => ({ id: profesor.id, nombre: nombreProfesor(profesor) })),
        } }));

        const catalogos = {
            profesor: [profesoresCache, filtroProfesor, nombreProfesor, 'prof'],
            grado: [gradosCache.filter(gradoEsDeInstitucionActiva), filtroGrado, nombreGrado, 'grado'],
            aula: [catalogoAulas, filtroAula, nombreAula, 'aula'],
        };
        const [catalogo, filtro, nombre, prefijo] = catalogos[vistaActual] || [];
        const seleccionado = catalogo?.find(item => String(item.id) === filtro?.value);

        if (!filtrados.length && !seleccionado) {
            gruposVisibles =
                [];

            const hayFiltros = [filtroProfesor, filtroAula, filtroGrado, filtroCurso]
                .some(filtro => filtro && filtro.value !== 'todos');
            contenedor.innerHTML =
                `
                    <div
                        class="
                            rounded-2xl
                            border
                            border-dashed
                            border-slate-300
                            bg-slate-50
                            px-6
                            py-14
                            text-center
                        "
                    >
                        <h3
                            class="
                                font-bold
                                text-slate-800
                            "
                        >
                            ${hayFiltros ? 'Sin clases para estos filtros' : 'No hay clases programadas'}
                        </h3>

                        <p
                            class="
                                mt-2
                                text-sm
                                text-slate-500
                            "
                        >
                            ${hayFiltros ? 'Quita los filtros para ver el resto de clases.' : 'Puedes programar una clase desde Asignaciones.'}
                        </p>
                        ${hayFiltros ? '<button type="button" class="horario-export-btn mt-3" data-limpiar-filtros>Quitar filtros</button>' : '<a class="horario-export-btn mt-3 inline-flex" href="/asignaciones#nueva-asignacion">Ir a Asignaciones</a>'}
                        ${reorganizando ? `<button type="button" class="horario-export-btn mt-3" data-terminar-reorganizacion>Terminar reorganización</button>` : ''}
                    </div>
                `;

            return;
        }

        gruposVisibles =
            agruparBloques(
                filtrados
            );

        if (!gruposVisibles.length && seleccionado) {
            gruposVisibles = [{
                id: seleccionado.id,
                clave: `${prefijo}-${seleccionado.id}`,
                tipo: vistaActual,
                nombre: nombre(seleccionado),
                grado: vistaActual === 'grado' ? seleccionado : null,
                bloques: [],
            }];
        }
        contenedor.innerHTML =
            gruposVisibles
                .map(
                    grupo => renderTablaGrupo(grupo)
                )
                .join(
                    ''
                );

        // Medir al ancho real antes de ajustar el eje y los destinos del arrastre.
        [...contenedor.querySelectorAll('[data-grupo-card]')].forEach((panel, indice) => {
            const escala = [...panel.querySelectorAll('[data-duracion]')].reduce((minima, tarjeta) => {
                const duracion = Number(tarjeta.dataset.duracion);
                return duracion > 0 ? Math.max(minima, (tarjeta.querySelector('.horario-card-content').offsetHeight + 8) / duracion) : minima;
            }, TIMELINE.pxPorMinuto);

            if (escala > TIMELINE.pxPorMinuto) {
                panel.outerHTML = renderTablaGrupo(gruposVisibles[indice], escala);
            }
        });
        const tarjetas = [...contenedor.querySelectorAll('.horario-clase-timeline')];
        const tarjetasConEspacio = tarjetas.filter(tarjeta =>
            tarjeta.clientHeight - tarjeta.querySelector('.horario-card-content').offsetHeight >= 32
        );
        tarjetasConEspacio.forEach(tarjeta => tarjeta.classList.add('con-espacio'));
        contenedor.querySelectorAll('[data-horas-libres-aula]').forEach(panel => {
            panel.replaceWith(controlHorasLibres(panel.dataset.horasLibresAula, institucionActiva,
                semanaInput?.value || fechaActualHorario()));
        });

        activarDragDrop();
    }

    // =========================================================
    // MODAL ELIMINAR
    // =========================================================

    function abrirModalEliminarHorario(
        id
    ) {
        const bloque =
            buscarHorario(
                id
            );

        if (!bloque) {
            mostrarMensaje(
                'No se encontró la clase.',
                'error'
            );

            return;
        }

        horarioAEliminarId =
            bloque.id;

        const datos =
            datosClase(
                bloque
            );

        if (
            eliminarHorarioProfesor
        ) {
            eliminarHorarioProfesor.textContent =
                datos.profesor;
        }

        if (
            eliminarHorarioCurso
        ) {
            eliminarHorarioCurso.textContent =
                datos.curso;
        }

        if (
            eliminarHorarioDia
        ) {
            eliminarHorarioDia.textContent =
                diaATexto(
                    bloque.dia_semana
                );
        }

        if (
            eliminarHorarioHora
        ) {
            eliminarHorarioHora.textContent =
                `${bloque.hora_inicio} - ${bloque.hora_fin}`;
        }

        if (
            eliminarHorarioAula
        ) {
            eliminarHorarioAula.textContent =
                datos.aula;
        }

        eliminarHorarioModal
            ?.classList
            .remove(
                'hidden'
            );

        document.body
            .classList
            .add(
                'overflow-hidden'
            );
    }

    function cerrarModalEliminarHorario() {
        horarioAEliminarId =
            null;

        eliminarHorarioModal
            ?.classList
            .add(
                'hidden'
            );

        document.body
            .classList
            .remove(
                'overflow-hidden'
            );
    }

    // =========================================================
    // ELIMINAR REAL
    // =========================================================

    async function eliminarHorarioSeleccionado() {
        if (!puedeArrastrar() || confirmEliminarHorario?.disabled) return;
        if (
            horarioAEliminarId ===
            null
        ) {
            return;
        }

        const id =
            horarioAEliminarId;

        if (
            confirmEliminarHorario
        ) {
            confirmEliminarHorario.disabled =
                true;
        }

        try {
            await window
                .axios
                .delete(
                    `${API.horarios}/${id}`,
                    {
                        data: {
                            motivo:
                                'Eliminación manual desde módulo Horarios',
                        },
                    }
                );

            cerrarModalEliminarHorario();

            mostrarMensaje(
                'Horario eliminado correctamente.'
            );

            await cargarDatos({
                silencioso:
                    true,
            });
        } catch (error) {
            mostrarMensaje(
                obtenerMensajeError(
                    error,
                    'No se pudo eliminar el horario.'
                ),
                'error'
            );
        } finally {
            if (
                confirmEliminarHorario
            ) {
                confirmEliminarHorario.disabled =
                    false;
            }
        }
    }

    // =========================================================
    // CLAVE DE GRUPO
    // =========================================================

    function claveGrupoBloque(
        bloque
    ) {
        if (
            getAgrupaPor() ===
            'profesor'
        ) {
            return (
                `prof-${bloque.profesor_id}`
            );
        }

        if (
            getAgrupaPor() ===
            'aula'
        ) {
            return (
                `aula-${bloque.aula_id}`
            );
        }

        return (
            `grado-${bloque.grado_id}`
        );
    }

    // =========================================================
    // MOVER CLASE REAL
    // =========================================================

    async function moverClase(
        id,
        dia,
        horaInicio
    ) {
        if (!puedeArrastrar()) return false;
        const bloque =
            buscarHorario(
                id
            );

        if (!bloque) {
            mostrarMensaje(
                'No se encontró la clase que deseas mover.',
                'error'
            );

            return false;
        }

        const duracion =
            duracionMinutos(
                bloque
            );

        if (
            duracion <=
            0
        ) {
            mostrarMensaje(
                'La duración de la clase no es válida.',
                'error'
            );

            return false;
        }

        const horaFin =
            aTexto(
                aMinutos(
                    horaInicio
                )
                +
                duracion
            );

        const validacion =
            validarMovimiento(
                bloque,
                dia,
                horaInicio,
                horaFin
            );

        if (
            !validacion.valido
        ) {
            mostrarMensaje(
                validacion.mensaje,
                'error'
            );

            return false;
        }

        if (diaANumero(bloque.dia_semana) === Number(dia) && bloque.hora_inicio === horaInicio) return false;
        const intercambio = validacion.opcion?.intercambio_id;
        guardandoMovimiento = true;
        try {
            const accion = intercambio ? 'Intercambiar clases' : 'Guardar cambio';
            if (!await confirmar(
                datosClase(bloque).curso + '\nDe: ' + diaATexto(diaANumero(bloque.dia_semana)) + ' ' + bloque.hora_inicio + '–' + bloque.hora_fin
            + '\nA: ' + diaATexto(dia) + ' ' + horaInicio + '–' + horaFin
            + '\nAula: ' + datosClase(bloque).aula
            + (intercambio ? '\n\n' + validacion.opcion.curso_destino + ' pasará al bloque de origen.' : '\n\nSe modificará el horario habitual.'), accion
            )) return false;
            const respuesta = await window.axios.post(API.horarios + '/' + bloque.id + '/mover', {
                dia_semana: diaCanonico(diaATextoApi(dia)), hora_inicio: horaInicio, hora_fin: horaFin,
                ...(intercambio ? { intercambio_id: intercambio } : {}),
                origen: { dia_semana: diaCanonico(bloque.dia_semana), hora_inicio: bloque.hora_inicio, hora_fin: bloque.hora_fin },
            });

            if (intercambio) {
                await cargarDatos({ silencioso: true });
                mostrarMensaje('Las dos clases se intercambiaron correctamente.');
                return true;
            }

            const actualizado =
                respuesta
                    .data
                    ?.data;

            if (
                actualizado
            ) {
                const indice =
                    horariosCache.findIndex(
                        (horario) =>
                            String(
                                horario.id
                            ) ===
                            String(
                                bloque.id
                            )
                    );

                if (
                    indice !==
                    -1
                ) {
                    horariosCache[
                        indice
                    ] =
                        normalizarHorario(
                            actualizado
                        );
                }
            } else {
                await cargarDatos({
                    silencioso:
                        true,
                });
            }

            render();

            mostrarMensaje(
                `Clase movida al ${diaATexto(
                    dia
                )} de ${horaInicio} a ${horaFin}.`
            );

            return true;
        } catch (error) {
            mostrarMensaje(
                obtenerMensajeError(
                    error,
                    'No se pudo mover la clase.'
                ),
                'error'
            );

            return false;
        } finally {
            guardandoMovimiento = false;
            opcionesMovimiento = null;
            solicitudMovimiento++;
            render();
        }
    }

    // =========================================================
    // DRAG PREVIEW
    // =========================================================

    function quitarPreviewDrop(
        zona
    ) {
        zona
            ?.querySelector(
                '.horario-drop-preview'
            )
            ?.remove();

        zona
            ?.classList
            .remove(
                'drag-over',
                'drag-invalid'
            );

        if (
            zona
        ) {
            delete zona
                .dataset
                .horaPreview;
        }
    }

    const limpiarTodosPreviewDrop = () =>
        contenedor
            .querySelectorAll(
                '.horario-dropzone'
            )
            .forEach(
                quitarPreviewDrop
            );

    function minutoDesdeEvento(
        zona,
        event,
        bloque
    ) {
        const tarjeta = event.target.closest('.horario-clase[data-horario-id]');
        const destino = tarjeta && buscarHorario(tarjeta.dataset.horarioId);
        if (destino && String(destino.id) !== String(bloque.id)) {
            return aMinutos(destino.hora_inicio);
        }

        const rect =
            zona
                .getBoundingClientRect();

        const desde =
            Number(
                zona
                    .dataset
                    .rangoDesde
            );

        const hasta =
            Number(
                zona
                    .dataset
                    .rangoHasta
            );

        const pxMinuto =
            Number(
                zona
                    .dataset
                    .pxMinuto
                ||
                TIMELINE.pxPorMinuto
            );

        const paddingSuperior =
            Number(
                zona
                    .dataset
                    .paddingSuperior
                ||
                TIMELINE.paddingSuperior
            );

        const duracion =
            duracionMinutos(
                bloque
            );

        const y =
            Math.max(
                0,

                Math.min(
                    rect.height,

                    event.clientY
                    -
                    rect.top
                )
            );

        let minuto =
            desde
            +
            Math.max(
                0,

                y -
                paddingSuperior
            )
            /
            pxMinuto;

        minuto =
            Math.round(
                minuto /
                TIMELINE.pasoMovimiento
            )
            *
            TIMELINE.pasoMovimiento;

        if (opcionesMovimiento && String(opcionesMovimiento.id) === String(bloque.id)) {
            const cercanos = opcionesMovimiento.items.filter(b => diaANumero(b.dia_semana) === Number(zona.dataset.dia))
                .map(b => aMinutos(b.hora_inicio)).sort((a, b) => Math.abs(a - minuto) - Math.abs(b - minuto));
            if (cercanos.length && Math.abs(cercanos[0] - minuto) <= 15) minuto = cercanos[0];
        }
        return Math.max(
            desde,

            Math.min(
                Math.max(
                    desde,

                    hasta -
                    duracion
                ),

                minuto
            )
        );
    }

    function mostrarPreviewDrop(
        zona,
        minuto,
        bloque,
        valido
    ) {
        quitarPreviewDrop(
            zona
        );

        const desde =
            Number(
                zona
                    .dataset
                    .rangoDesde
            );

        const pxMinuto =
            Number(
                zona
                    .dataset
                    .pxMinuto
                ||
                TIMELINE.pxPorMinuto
            );

        const paddingSuperior =
            Number(
                zona
                    .dataset
                    .paddingSuperior
                ||
                TIMELINE.paddingSuperior
            );

        const top =
            paddingSuperior
            +
            (
                minuto -
                desde
            )
            *
            pxMinuto;

        const horaInicio =
            aTexto(
                minuto
            );

        const horaFin =
            aTexto(
                minuto
                +
                duracionMinutos(
                    bloque
                )
            );

        const preview =
            document.createElement(
                'div'
            );

        preview.className =
            `
                horario-drop-preview
                ${
                    valido
                        ? ''
                        : 'invalid'
                }
            `;

        preview.style.top =
            `${top}px`;

        preview.style.height = `${duracionMinutos(bloque) * pxMinuto}px`;
        preview.style.background = valido ? 'rgba(16,185,129,.16)' : 'rgba(219,8,8,.12)';
        preview.style.border = `2px dashed ${valido ? '#059669' : '#DB0808'}`;
        preview.style.borderRadius = '10px';
        const motivo = validarMovimiento(bloque, Number(zona.dataset.dia), horaInicio, horaFin).mensaje;

        preview.innerHTML =
            `
                <span
                    class="
                        horario-drop-preview-label
                    "
                >
                    ${esc(
                        horaInicio
                    )}

                    -

                    ${esc(
                        horaFin
                    )}
                    · ${esc(motivo)}
                </span>
            `;

        zona.appendChild(
            preview
        );

        zona.dataset.horaPreview =
            horaInicio;

        zona
            .classList
            .add(
                'drag-over'
            );

        zona
            .classList
            .toggle(
                'drag-invalid',
                !valido
            );
    }

    // =========================================================
    // DRAG & DROP
    // =========================================================

    function activarDragDrop() {
        if (
            !puedeArrastrar()
        ) {
            return;
        }

        contenedor
            .querySelectorAll(
                '.horario-clase'
            )
            .forEach(
                (clase) => {
                    clase.addEventListener(
                        'dragstart',
                        (event) => {
                            if (
                                event.target.closest(
                                    '.btn-eliminar-horario'
                                )
                            ) {
                                event.preventDefault();

                                return;
                            }

                            if (!puedeArrastrar() || clase.draggable !== true) { event.preventDefault(); return; }
                            bloqueArrastradoId = clase.dataset.horarioId;
                            opcionesMovimiento = null;
                            const solicitud = ++solicitudMovimiento;
                            const idConsulta = bloqueArrastradoId;
                            mostrarMensaje('Comprobando destinos disponibles para esta clase…');
                            consultaMovimientoPendiente = window.axios.get(API.horarios + '/' + idConsulta + '/opciones-movimiento')
                                .then(({data}) => {
                                    if (solicitud !== solicitudMovimiento) return;
                                    opcionesMovimiento = { id: idConsulta, items: data.data };
                                }).catch(() => {
                                    if (solicitud === solicitudMovimiento) mostrarMensaje('No se pudieron comprobar los destinos. Suelta la clase y vuelve a intentarlo.', 'error');
                                });

                            clase
                                .classList
                                .add(
                                    'dragging'
                                );

                            event.dataTransfer.effectAllowed =
                                'move';

                            event
                                .dataTransfer
                                .setData(
                                    'text/plain',
                                    bloqueArrastradoId
                                );
                        }
                    );

                    clase.addEventListener(
                        'dragend',
                        () => {
                            bloqueArrastradoId =
                                null;

                            clase
                                .classList
                                .remove(
                                    'dragging'
                                );

                            limpiarTodosPreviewDrop();
                        }
                    );
                }
            );

        contenedor
            .querySelectorAll(
                '.horario-dropzone'
            )
            .forEach(
                (zona) => {
                    zona.addEventListener(
                        'dragover',
                        (event) => {
                            event.preventDefault();

                            const id =
                                bloqueArrastradoId
                                ||
                                event
                                    .dataTransfer
                                    .getData(
                                        'text/plain'
                                    );

                            const bloque =
                                buscarHorario(
                                    id
                                );

                            if (!bloque) {
                                return;
                            }

                            if (
                                zona
                                    .dataset
                                    .grupo !==
                                claveGrupoBloque(
                                    bloque
                                )
                            ) {
                                quitarPreviewDrop(
                                    zona
                                );

                                zona
                                    .classList
                                    .add(
                                        'drag-over',
                                        'drag-invalid'
                                    );

                                event.dataTransfer.dropEffect =
                                    'none';

                                return;
                            }

                            const dia =
                                Number(
                                    zona
                                        .dataset
                                        .dia
                                );

                            const minuto =
                                minutoDesdeEvento(
                                    zona,
                                    event,
                                    bloque
                                );

                            const horaInicio =
                                aTexto(
                                    minuto
                                );

                            const horaFin =
                                aTexto(
                                    minuto
                                    +
                                    duracionMinutos(
                                        bloque
                                    )
                                );

                            const validacion =
                                validarMovimiento(
                                    bloque,
                                    dia,
                                    horaInicio,
                                    horaFin
                                );

                            mostrarPreviewDrop(
                                zona,
                                minuto,
                                bloque,
                                validacion.valido
                            );

                            event.dataTransfer.dropEffect =
                                (validacion.valido || !opcionesMovimiento)
                                    ? 'move'
                                    : 'none';
                        }
                    );

                    zona.addEventListener(
                        'dragleave',
                        (event) => {
                            if (
                                event.relatedTarget
                                &&
                                zona.contains(
                                    event.relatedTarget
                                )
                            ) {
                                return;
                            }

                            quitarPreviewDrop(
                                zona
                            );
                        }
                    );

                    zona.addEventListener(
                        'drop',
                        async (
                            event
                        ) => {
                            event.preventDefault();

                            const id =
                                event
                                    .dataTransfer
                                    .getData(
                                        'text/plain'
                                    )
                                ||
                                bloqueArrastradoId;

                            const bloque =
                                buscarHorario(
                                    id
                                );

                            if (!bloque) {
                                limpiarTodosPreviewDrop();

                                return;
                            }

                            if (
                                zona
                                    .dataset
                                    .grupo !==
                                claveGrupoBloque(
                                    bloque
                                )
                            ) {
                                limpiarTodosPreviewDrop();

                                mostrarMensaje(
                                    'Solo puedes cambiar el día y la hora dentro del mismo profesor, aula o grado.',
                                    'error'
                                );

                                return;
                            }

                            // A quick drop can arrive before the server's options.
                            // Retain the pointer position before dragend clears the preview.
                            const posicionDrop = { clientY: event.clientY };
                            const solicitudDrop = solicitudMovimiento;
                            await consultaMovimientoPendiente;
                            if (solicitudDrop !== solicitudMovimiento || !puedeArrastrar()) return;

                            const dia =
                                Number(
                                    zona
                                        .dataset
                                        .dia
                                );

                            const horaInicio =
                                aTexto(
                                    minutoDesdeEvento(
                                        zona,
                                        posicionDrop,
                                        bloque
                                    )
                                );

                            const horaFin =
                                aTexto(
                                    aMinutos(
                                        horaInicio
                                    )
                                    +
                                    duracionMinutos(
                                        bloque
                                    )
                                );

                            const validacion =
                                validarMovimiento(
                                    bloque,
                                    dia,
                                    horaInicio,
                                    horaFin
                                );

                            limpiarTodosPreviewDrop();

                            if (
                                !validacion.valido
                            ) {
                                mostrarMensaje(
                                    validacion.mensaje,
                                    'error'
                                );

                                return;
                            }

                            await moverClase(
                                id,
                                dia,
                                horaInicio
                            );
                        }
                    );
                }
            );
    }

    // =========================================================
    // EXPORTACIONES REALES
    // =========================================================

    function obtenerFiltrosExportacion(grupo = null) {
        const params = {
            institucion: institucionActiva,
        };
        if (semanaInput?.value) params.semana_inicio = semanaInput.value;

        const filtros = {
            profesor_id: filtroProfesor,
            aula_id: filtroAula,
            grado_id: filtroGrado,
            curso_id: filtroCurso,
        };

        Object.entries(filtros).forEach(([campo, select]) => {
            if (select?.value && select.value !== 'todos') {
                params[campo] = select.value;
            }
        });

        const campoGrupo = {
            profesor: 'profesor_id',
            aula: 'aula_id',
            grado: 'grado_id',
        }[grupo?.tipo];

        if (campoGrupo) {
            params[campoGrupo] = grupo.id;
            params.tipo_consulta = grupo.tipo;
        }

        return params;
    }

    function tituloExportacion(
        grupo = null
    ) {
        const institucion =
            institucionActiva ===
            'colegio'
                ? 'Colegio'
                : 'Academia';

        if (
            grupo
        ) {
            return (
                `Horario de ${grupo.nombre} - ${institucion}`
            );
        }

        return (
            `${
                tituloEl?.textContent
                ||
                'Horario Académico'
            } - ${institucion}`
        );
    }

    const nombreSeguroArchivo = (
        valor
    ) =>
        normalizarTexto(
            valor
        )
            .replace(
                /[^a-z0-9]+/g,
                '_'
            )
            .replace(
                /^_+|_+$/g,
                ''
            )
        ||
        'horario';

    function descargarBlob(
        blob,
        nombre
    ) {
        const url =
            URL.createObjectURL(
                blob
            );

        const enlace =
            document.createElement(
                'a'
            );

        enlace.href =
            url;

        enlace.download =
            nombre;

        document.body.appendChild(
            enlace
        );

        enlace.click();

        enlace.remove();

        setTimeout(
            () => {
                URL.revokeObjectURL(
                    url
                );
            },
            1200
        );
    }

    // =========================================================
    // PDF DESDE Laravel / exports/horario-pdf.blade.php
    // =========================================================

    async function exportarPdf(
        bloques,
        nombre,
        grupo = null
    ) {
        if (
            !bloques.length
        ) {
            mostrarMensaje(
                'No hay datos para exportar.',
                'info'
            );

            return;
        }

        try {
            mostrarMensaje(
                'Generando PDF...',
                'info'
            );

            const respuesta =
                await window
                    .axios
                    .get(
                        API.exportPdf,
                        {
                            params: {
                                ...obtenerFiltrosExportacion(
                                    grupo
                                ),

                                titulo:
                                    tituloExportacion(
                                        grupo
                                    ),
                            },

                            responseType:
                                'blob',
                        }
                    );

            const blob =
                new Blob(
                    [
                        respuesta.data,
                    ],
                    {
                        type:
                            'application/pdf',
                    }
                );

            descargarBlob(
                blob,

                `${
                    nombreSeguroArchivo(
                        nombre
                        ||
                        grupo?.nombre
                        ||
                        'horario'
                    )
                }.pdf`
            );

            mostrarMensaje(
                'PDF descargado correctamente.'
            );
        } catch (error) {
            console.error(
                'Error exportando PDF:',
                error
            );

            mostrarMensaje(
                obtenerMensajeError(
                    error,
                    'No se pudo generar el PDF.'
                ),
                'error'
            );
        }
    }

    // =========================================================
    // IMAGEN DESDE Laravel / exports/horario-imagen.blade.php
    // =========================================================

    async function exportarImagenGrupo(
        grupo
    ) {
        if (
            !grupo
                ?.bloques
                ?.length
        ) {
            mostrarMensaje(
                'No hay datos para generar la imagen.',
                'info'
            );

            return;
        }

        if (
            typeof html2canvas ===
            'undefined'
        ) {
            mostrarMensaje(
                'No se cargó la librería para generar la imagen.',
                'error'
            );

            return;
        }

        let iframe =
            null;

        try {
            mostrarMensaje(
                'Generando imagen...',
                'info'
            );

            const respuesta =
                await window
                    .axios
                    .get(
                        API.exportImagen,
                        {
                            params: {
                                ...obtenerFiltrosExportacion(
                                    grupo
                                ),

                                titulo:
                                    tituloExportacion(
                                        grupo
                                    ),
                            },
                        }
                    );

            const html =
                respuesta
                    .data
                    ?.data
                    ?.html;

            if (!html) {
                throw new Error(
                    'El servidor no devolvió el HTML de exportación.'
                );
            }

            /*
             * El HTML se carga en un iframe aislado.
             *
             * Esto evita que html2canvas lea
             * colores oklch de Tailwind.
             */
            iframe =
                document.createElement(
                    'iframe'
                );

            iframe.setAttribute(
                'aria-hidden',
                'true'
            );

            Object.assign(
                iframe.style,
                {
                    position:
                        'fixed',

                    left:
                        '-12000px',

                    top:
                        '0',

                    width:
                        '1680px',

                    height:
                        '2200px',

                    opacity:
                        '0',

                    pointerEvents:
                        'none',

                    border:
                        '0',
                }
            );

            document.body.appendChild(
                iframe
            );

            const documento =
                iframe.contentDocument
                ||
                iframe
                    .contentWindow
                    .document;

            documento.open();

            documento.write(
                html
            );

            documento.close();

            await new Promise(
                (resolve) =>
                    setTimeout(
                        resolve,
                        300
                    )
            );

            if (
                documento.fonts?.ready
            ) {
                await documento
                    .fonts
                    .ready
                    .catch(
                        () => {}
                    );
            }

            const elemento =
                documento.getElementById(
                    'horario-container'
                )
                ||
                documento.body;

            const ancho =
                Math.max(
                    1680,
                    elemento.scrollWidth,
                    documento
                        .body
                        .scrollWidth
                );

            const alto =
                Math.max(
                    900,
                    elemento.scrollHeight,
                    documento
                        .body
                        .scrollHeight
                );

            iframe.style.width =
                `${ancho}px`;

            iframe.style.height =
                `${alto}px`;

            await new Promise(
                (resolve) =>
                    iframe.contentWindow
                        .requestAnimationFrame(
                            resolve
                        )
            );

            const rect =
                elemento.getBoundingClientRect();

            const anchoCaptura =
                Math.ceil(
                    Math.max(
                        rect.width,
                        elemento.scrollWidth
                    )
                );

            const altoCaptura =
                Math.ceil(
                    Math.max(
                        rect.height,
                        elemento.scrollHeight
                    )
                );

            const canvas =
                await html2canvas(
                    elemento,
                    {
                        scale:
                            2,

                        foreignObjectRendering: true,

                        backgroundColor:
                            '#FFFFFF',

                        logging:
                            false,

                        useCORS:
                            true,

                        width:
                            anchoCaptura,

                        height:
                            altoCaptura,

                        windowWidth:
                            anchoCaptura,

                        windowHeight:
                            altoCaptura,
                    }
                );

            const blob =
                await new Promise(
                    (resolve) =>
                        canvas.toBlob(
                            resolve,
                            'image/png',
                            1
                        )
                );

            if (!blob) {
                throw new Error(
                    'No se pudo construir la imagen PNG.'
                );
            }

            descargarBlob(
                blob,

                `${
                    nombreSeguroArchivo(
                        `horario_${grupo.nombre}`
                    )
                }.png`
            );

            mostrarMensaje(
                'Imagen descargada correctamente.'
            );
        } catch (error) {
            console.error(
                'Error generando imagen:',
                error
            );

            mostrarMensaje(
                obtenerMensajeError(
                    error,
                    'No se pudo generar la imagen.'
                ),
                'error'
            );
        } finally {
            iframe?.remove();
        }
    }

    // =========================================================
    // EXCEL
    // =========================================================

    function ordenarBloquesExportacion(
        bloques
    ) {
        return [
            ...bloques,
        ].sort(
            (a, b) =>
                diaANumero(
                    a.dia_semana
                )
                -
                diaANumero(
                    b.dia_semana
                )
                ||
                aMinutos(
                    a.hora_inicio
                )
                -
                aMinutos(
                    b.hora_inicio
                )
        );
    }

    async function exportarExcel(
        bloques,
        nombre = null,
        grupo = null
    ) {
        if (
            !bloques.length
        ) {
            mostrarMensaje(
                'No hay datos para exportar.',
                'info'
            );

            return;
        }

        const nombreArchivo =
            nombre
                ? nombreSeguroArchivo(
                    `horario_${nombre}_${institucionActiva}`
                )
                : `horarios_${institucionActiva}`;

        try {
            mostrarMensaje(
                'Generando Excel...',
                'info'
            );

            const respuesta =
                await window
                    .axios
                    .get(
                        API.exportExcel,
                        {
                            params: {
                                ...obtenerFiltrosExportacion(
                                    grupo
                                ),

                                titulo:
                                    tituloExportacion(
                                        grupo
                                    ),
                            },

                            responseType:
                                'blob',
                        }
                    );

            const blob =
                new Blob(
                    [
                        respuesta.data,
                    ],
                    {
                        type:
                            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    }
                );

            descargarBlob(
                blob,

                `${nombreArchivo}.xlsx`
            );

            mostrarMensaje(
                'Excel descargado correctamente.'
            );
        } catch (error) {
            console.error(
                'Error exportando Excel:',
                error
            );

            mostrarMensaje(
                obtenerMensajeError(
                    error,
                    'No se pudo generar el Excel.'
                ),
                'error'
            );
        }
    }

    // =========================================================
    // EVENTOS EN CONTENEDOR
    // =========================================================

    contenedor.addEventListener(
        'click',
        async (
            event
        ) => {
            const recuperar = event.target.closest('[data-recuperar-grupo]');
            if (recuperar) {
                const grupo = gruposVisibles.find(item => item.clave === recuperar.dataset.recuperarGrupo);
                if (grupo) window.dispatchEvent(new CustomEvent('abrir-recuperacion', { detail: { horarios: grupo.bloques.filter(h => !h.recuperacion_id) } }));
                return;
            }
            const botonEliminar =
                event.target.closest(
                    '.btn-eliminar-horario'
                );

            if (
                botonEliminar
            ) {
                event.preventDefault();

                event.stopPropagation();

                if (!puedeArrastrar()) return;
                abrirModalEliminarHorario(
                    botonEliminar
                        .dataset
                        .eliminarHorarioId
                );

                return;
            }

            const botonExportar =
                event.target.closest(
                    '.btn-exportar-grupo'
                );

            if (!botonExportar) {
                return;
            }

            event.preventDefault();

            const grupo =
                gruposVisibles.find(
                    (item) =>
                        item.clave ===
                        botonExportar
                            .dataset
                            .exportarGrupo
                );

            if (!grupo) {
                mostrarMensaje(
                    'No se encontró el horario.',
                    'error'
                );

                return;
            }

            const contenidoOriginal =
                botonExportar.innerHTML;

            botonExportar.disabled =
                true;

            botonExportar.textContent =
                'Generando...';

            try {
                const formato =
                    botonExportar
                        .dataset
                        .formato;

                if (
                    formato ===
                    'excel'
                ) {
                    await exportarExcel(
                        grupo.bloques,

                        grupo.nombre,

                        grupo
                    );
                } else if (
                    formato ===
                    'pdf'
                ) {
                    await exportarPdf(
                        grupo.bloques,

                        `horario_${grupo.nombre}_${institucionActiva}`,

                        grupo
                    );
                } else {
                    await exportarImagenGrupo(
                        grupo
                    );
                }
            } finally {
                botonExportar.disabled =
                    false;

                botonExportar.innerHTML =
                    contenidoOriginal;
            }
        }
    );

    // =========================================================
    // MODAL
    // =========================================================

    closeEliminarHorarioModal
        ?.addEventListener(
            'click',
            cerrarModalEliminarHorario
        );

    cancelEliminarHorarioModal
        ?.addEventListener(
            'click',
            cerrarModalEliminarHorario
        );

    eliminarHorarioOverlay
        ?.addEventListener(
            'click',
            cerrarModalEliminarHorario
        );

    confirmEliminarHorario
        ?.addEventListener(
            'click',
            eliminarHorarioSeleccionado
        );

    // =========================================================
    // INSTITUCIÓN
    // =========================================================

    tabsInstitucion.forEach(
        (tab) =>
            tab.addEventListener(
                'click',
                () => {
                    if (guardandoMovimiento || confirmEliminarHorario?.disabled || institucionActiva === tab.dataset.institucion) return;
                    institucionActiva =
                        tab
                            .dataset
                            .institucion;

                    gradoInicial = null;
                    mostrarVistaActiva();

                    limpiarFiltros();

                    cerrarTodosFiltros();


                    catalogoAulas = [];
                    if (reorganizando) cambiarReorganizacion(false);
                    else cargarDatos();
                    if (vistaActual === 'aula') void cargarCatalogoAulas();
                }
            )
    );

    // =========================================================
    // VISTAS
    // =========================================================

    vistaBotones.forEach(
        (boton) =>
            boton.addEventListener(
                'click',
                () => {
                    if (guardandoMovimiento || confirmEliminarHorario?.disabled) return;
                    vistaActual =
                        boton
                            .dataset
                            .vista;

                    if (vistaActual !== 'grado') cambiarReorganizacion(false);

                    gradoInicial = null;
                    mostrarVistaActiva();

                    limpiarFiltros();

                    render();
                    if (vistaActual === 'aula') void cargarCatalogoAulas();
                }
            )
    );

    // =========================================================
    // FILTROS
    // =========================================================

    [
        filtroProfesor,
        filtroAula,
        filtroGrado,
        filtroCurso,
    ]
        .filter(
            Boolean
        )
        .forEach(
            (filtro) =>
                filtro.addEventListener(
                    'change',
                    () => {
                        actualizarCustomFiltro(
                            filtro
                        );

                        render();
                    }
                )
        );

    btnReset
        ?.addEventListener(
            'click',
            () => {
                limpiarFiltros();

                cerrarTodosFiltros();

                render();
            }
        );

    // =========================================================
    // ACTUALIZACIÓN
    // =========================================================

    window.addEventListener(
        'focus',
        () =>
            cargarDatos({
                silencioso:
                    true,
            })
    );

    // =========================================================
    // INICIO
    // =========================================================

    inyectarEstilosTimeline();
    mostrarVistaActiva();
    window.addEventListener('agenda-cambiada', () => cargarDatos());

    actualizarTodosCustomFiltros();


    render();
    cargarDatos();
});
