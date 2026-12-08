import { avisar } from './avisos.js';
export async function cargarPreferenciasHorario() {
    const response = await fetch('/api/publico/referencias-horario', {headers: {Accept: 'application/json'}});
    if (!response.ok) throw new Error('No se pudo cargar la configuración.');
    const payload = await response.json();
    window.preferenciasHorario = payload.data;
    document.dispatchEvent(new Event('referencias-horario-cargadas'));
    return payload.data;
}

const minutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const textoHora = minuto => `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`;
const perteneceAlTurno = (rango, turno) => (rango.slice(0, 5) < '12:00') === (turno === 'manana');

export function referenciasDelNivel(preferencia, turno) {
    const turnos = turno === 'mañana' ? ['manana'] : turno === 'tarde' ? ['tarde']
        : turno === 'noche' ? [] : ['manana', 'tarde'];
    const jornadas = preferencia?.jornadas || {};
    if (!turnos.some(turno => jornadas[turno])) return preferencia?.horas_referencia || [];

    return turnos.flatMap(turno => {
        const jornada = jornadas[turno];
        if (!jornada) return [];
        const duracion = Number(jornada.duracion);
        if (!Number.isInteger(duracion) || duracion < 5 || duracion > 180) return [];
        const fin = minutos(jornada.fin);
        const rangos = [];
        for (let inicio = minutos(jornada.inicio); inicio < fin; inicio += duracion) {
            rangos.push(`${textoHora(inicio)} - ${textoHora(Math.min(inicio + duracion, fin))}`);
        }
        return rangos;
    }).sort();
}

document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('form-preferencias-horario');
    if (!form) return;
    async function cargarProfesores() {
        const {data} = await window.axios.get('/api/referencias-profesores');
        window.referenciasProfesores = data.data;
        document.dispatchEvent(new Event('referencias-profesores-cargadas'));
        document.dispatchEvent(new Event('referencias-horario-cargadas'));
    }
    const nivel = document.getElementById('preferencias-nivel');

    const lista = document.getElementById('preferencias-recesos');
    const estado = document.getElementById('preferencias-estado');
    const guardar = document.getElementById('preferencias-guardar');
    const dialogoHoras = document.getElementById('editar-horas-dialogo');
    const filasHoras = document.getElementById('editar-horas-filas');
    const errorHoras = document.getElementById('editar-horas-error');
    let profesorHoras = '';
    let nivelHoras = '';
    let gradoHoras = '';

    const usarNivel = document.getElementById('editar-horas-usar-nivel');
    function agregarRangoVisual(valor = '') {
        const fila = document.createElement('div'); fila.className = 'flex items-end gap-2';
        const partes = valor.split(' - ');
        ['Inicio visual', 'Fin visual'].forEach((texto, indice) => {
            const label = document.createElement('label'); label.className = 'grid min-w-0 flex-1 gap-1 text-xs font-semibold'; label.textContent = texto;
            const input = document.createElement('input'); input.type = 'text'; input.inputMode = 'numeric';
            input.placeholder = 'HH:mm'; input.required = true; input.pattern = '([01]?[0-9]|2[0-3]):[0-5][0-9]'; input.value = partes[indice] || '';
            input.addEventListener('blur', () => {
                if (/^\d{1,2}:[0-5]\d$/.test(input.value.trim())) input.value = input.value.trim().padStart(5, '0');
            });
            input.className = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'; label.append(input); fila.append(label);
        });
        const quitar = document.createElement('button'); quitar.type = 'button'; quitar.textContent = 'Quitar';
        quitar.className = 'rounded-lg px-2 py-2 text-sm text-red-700'; quitar.onclick = () => fila.remove(); fila.append(quitar); filasHoras.append(fila);
    }
    document.addEventListener('click', async event => {
        const boton = event.target.closest('[data-editar-horas-nivel]');
        if (!boton) return;
        nivelHoras = boton.dataset.editarHorasNivel;
        profesorHoras = boton.dataset.editarProfesor;
        gradoHoras = boton.dataset.editarGrado;
        if (!profesorHoras && !['primaria', 'secundaria', 'academia'].includes(nivelHoras)) return;
        try {
            const preferencias = await cargarPreferenciasHorario();
            if (profesorHoras) await cargarProfesores();
            const personalizadas = JSON.parse(boton.dataset.editarHorasPropias || 'null');
            const configuradas = profesorHoras ? window.referenciasProfesores[profesorHoras] || []
                : personalizadas ?? referenciasDelNivel(preferencias.find(p => p.nivel === nivelHoras), boton.dataset.editarTurno);
            usarNivel.hidden = !gradoHoras || personalizadas === null;
            const rangos = configuradas.length ? configuradas : JSON.parse(boton.dataset.editarHorasRangos || '[]');
            filasHoras.replaceChildren(); rangos.forEach(agregarRangoVisual);
            if (!rangos.length) agregarRangoVisual();
            document.getElementById('editar-horas-titulo').textContent = `Editar columna Hora · ${boton.dataset.editarNombre}`;
            errorHoras.textContent = ''; dialogoHoras.showModal();
        } catch { avisar('No se pudieron cargar las referencias. Vuelve a intentarlo.', 'error'); }
    });
    usarNivel.onclick = async () => {
        usarNivel.disabled = true;
        try {
            await window.axios.put(`/api/referencias-grados/${gradoHoras}`, {usar_nivel: true});
            dialogoHoras.close();
            document.dispatchEvent(new Event('referencias-grados-actualizadas'));
        } catch { errorHoras.textContent = 'No se pudieron restaurar las horas del nivel.'; }
        finally { usarNivel.disabled = false; }
    };
    document.getElementById('editar-horas-agregar').onclick = () => agregarRangoVisual();
    document.getElementById('editar-horas-cancelar').onclick = () => dialogoHoras.close();
    document.getElementById('editar-horas-formulario').addEventListener('submit', async event => {
        event.preventDefault(); const boton = document.getElementById('editar-horas-guardar'); boton.disabled = true; errorHoras.textContent = '';
        try {
            const rangos = Array.from(filasHoras.children, fila => Array.from(fila.querySelectorAll('input'), input => input.value.trim().padStart(5, '0')).join(' - '));
            const ruta = profesorHoras ? `/api/referencias-profesores/${profesorHoras}` : `/api/referencias-grados/${gradoHoras}`;
            await window.axios.put(ruta, {horas_referencia: rangos});
            if (profesorHoras) await cargarProfesores();
            else document.dispatchEvent(new Event('referencias-grados-actualizadas'));
            dialogoHoras.close();
        } catch (error) { errorHoras.textContent = Object.values(error.response?.data?.errors || {}).flat().join(' ') || 'No se pudieron guardar las referencias.'; }
        finally { boton.disabled = false; }
    });
    const jornada = document.getElementById('form-jornada-visual');
    if (jornada) {
        const campos = jornada.elements;
        const aviso = jornada.querySelector('[role=status]');
        const panel = jornada.closest('details');
        const descripcion = panel.querySelector('[data-jornada-descripcion]');
        const descripcionGrado = descripcion.textContent;
        const boton = jornada.querySelector('[type=submit]');
        const vistaPrevia = jornada.querySelector('[data-jornada-vista-previa]');
        const listaPrevia = vistaPrevia.querySelector('ul');

        function mostrarVistaPrevia() {
            const { inicio, fin, duracion } = campos;
            const configuracion = { inicio: inicio.value, fin: fin.value, duracion: duracion.value };
            const turno = campos.turno.value;
            const rangos = inicio.value && fin.value && perteneceAlTurno(inicio.value, turno)
                ? referenciasDelNivel({ jornadas: { [turno]: configuracion } }, turno === 'manana' ? 'mañana' : 'tarde')
                : [];
            vistaPrevia.hidden = rangos.length === 0;
            const etiquetas = rangos.slice(0, 4).map(rango => rango.replace(' - ', '–'));
            if (rangos.length > etiquetas.length) etiquetas.push(`+${rangos.length - etiquetas.length} rangos`);
            listaPrevia.replaceChildren(...etiquetas.map(texto => {
                const item = document.createElement('li');
                item.className = 'rounded-md border border-slate-200 bg-white px-2.5 py-1';
                item.textContent = texto;
                return item;
            }));
        }
        let vista = '';
        let firma = '';
        let guardando = false;
        let editando = false;

        function jornadaProfesor() {
            const rangos = (window.referenciasProfesores?.[campos.profesor.value] || [])
                .filter(rango => perteneceAlTurno(rango, campos.turno.value)).sort()
                .map(rango => rango.split(' - '));
            if (!rangos.length) return;
            const duracion = minutos(rangos[0][1]) - minutos(rangos[0][0]);
            const regular = rangos.every(([inicio, fin], indice) =>
                (indice === 0 || inicio === rangos[indice - 1][1])
                && (indice === rangos.length - 1 ? minutos(fin) - minutos(inicio) <= duracion : minutos(fin) - minutos(inicio) === duracion)
            );
            return { inicio: rangos[0][0], fin: rangos.at(-1)[1], duracion: regular ? duracion : '' };
        }

        const cargarJornada = () => {
            editando = false;
            const actual = vista === 'profesor' ? jornadaProfesor()
                : window.preferenciasHorario?.find(p => p.nivel === campos.nivel.value)?.jornadas?.[campos.turno.value];
            for (const campo of ['inicio', 'fin', 'duracion']) campos[campo].value = actual?.[campo] ?? '';
            aviso.textContent = '';
            aviso.dataset.error = 'false';
            mostrarVistaPrevia();
        };
        const actualizarControles = () => {
            const profesor = vista === 'profesor';
            campos.nivel.disabled = profesor || guardando;
            campos.profesor.disabled = !profesor || guardando;
            campos.turno.disabled = guardando;
            for (const campo of ['inicio', 'fin', 'duracion']) campos[campo].disabled = guardando || (profesor && !campos.profesor.value);
            boton.disabled = guardando || (profesor && !campos.profesor.value);
            jornada.dispatchEvent(new Event('selects-jornada-actualizados', { bubbles: true }));
        };
        document.addEventListener('vista-jornada-visual', ({detail}) => {
            const nuevaFirma = JSON.stringify([detail.vista, detail.profesor, detail.profesores]);
            if (nuevaFirma === firma) return;
            const cambioVista = vista !== detail.vista;
            const profesorAnterior = campos.profesor.value;
            firma = nuevaFirma;
            vista = detail.vista;
            const profesor = vista === 'profesor';
            panel.hidden = !['grado', 'profesor'].includes(vista);
            if (cambioVista) panel.open = false;
            panel.querySelector('[data-jornada-titulo]').textContent = profesor ? 'Editar jornada visual del profesor' : 'Editar jornadas visuales';
            descripcion.textContent = profesor ? 'Ajusta la columna Hora de un docente. Sus clases mantienen su horario.' : descripcionGrado;
            campos.nivel.closest('[data-jornada-nivel]').hidden = profesor;
            campos.profesor.closest('[data-jornada-profesor]').hidden = !profesor;
            const seleccionado = detail.profesor || (cambioVista ? '' : campos.profesor.value);
            campos.profesor.replaceChildren(new Option('Selecciona un profesor', ''),
                ...detail.profesores.map(docente => new Option(docente.nombre, docente.id)));
            campos.profesor.value = seleccionado;
            actualizarControles();
            if (cambioVista || profesorAnterior !== campos.profesor.value || !editando) cargarJornada();
        });
        jornada.addEventListener('input', event => {
            if (!event.target.matches('input')) return;
            editando = true;
            aviso.textContent = '';
            mostrarVistaPrevia();
        });
        document.addEventListener('referencias-profesores-cargadas', () => {
            if (vista === 'profesor' && !guardando && !editando) cargarJornada();
        });
        campos.profesor.addEventListener('change', () => {
            actualizarControles();
            cargarJornada();
        });
        campos.nivel.addEventListener('change', cargarJornada);
        campos.turno.addEventListener('change', cargarJornada);
        function cargarJornadaInicial() {
            if (!Array.isArray(window.preferenciasHorario)) return;
            if (!editando) cargarJornada();
            document.removeEventListener('referencias-horario-cargadas', cargarJornadaInicial);
        }
        document.addEventListener('referencias-horario-cargadas', cargarJornadaInicial);
        cargarJornadaInicial();
        jornada.addEventListener('submit', async event => {
            event.preventDefault();
            if (boton.disabled) return;
            const datos = Object.fromEntries(new FormData(jornada));
            const vistaGuardada = vista;
            guardando = true;
            actualizarControles();
            aviso.dataset.error = 'false';
            aviso.textContent = 'Guardando jornada visual…';
            try {
                if (vistaGuardada === 'profesor') {
                    const { data: respuesta } = await window.axios.put(`/api/referencias-profesores/${datos.profesor}/jornadas/${datos.turno}`, datos);
                    window.referenciasProfesores ??= {};
                    window.referenciasProfesores[datos.profesor] = respuesta.data;
                } else {
                    const { data: respuesta } = await window.axios.put(`/api/referencias-horario/${datos.nivel}/jornadas/${datos.turno}`, datos);
                    const preferencia = window.preferenciasHorario?.find(p => p.nivel === datos.nivel);
                    if (preferencia) preferencia.jornadas = { ...preferencia.jornadas, [datos.turno]: respuesta.data };
                }
                document.dispatchEvent(new Event('referencias-horario-cargadas'));
                cargarJornada();
                aviso.textContent = 'Jornada visual guardada.';
            } catch (error) {
                aviso.dataset.error = 'true';
                aviso.textContent = Object.values(error.response?.data?.errors || {}).flat().join(' ') || 'No se pudo guardar la jornada visual.';
            } finally {
                guardando = false;
                actualizarControles();
            }
        });
    }

    const selector = document.getElementById('preferencias-selector');
    const botonNivel = document.getElementById('preferencias-nivel-boton');
    const opcionesNivel = document.getElementById('preferencias-nivel-opciones');
    const textoNivel = document.getElementById('preferencias-nivel-texto');
    const opciones = [...opcionesNivel.querySelectorAll('button')];
    function cerrarNiveles() { opcionesNivel.hidden = true; botonNivel.setAttribute('aria-expanded', 'false'); }
    botonNivel.addEventListener('click', () => {
        opcionesNivel.hidden = !opcionesNivel.hidden;
        botonNivel.setAttribute('aria-expanded', String(!opcionesNivel.hidden));
        if (!opcionesNivel.hidden) opciones.find(opcion => opcion.dataset.preferenciaNivel === nivel.value)?.focus();
    });
    opciones.forEach(opcion => opcion.addEventListener('click', () => {
        nivel.value = opcion.dataset.preferenciaNivel;
        textoNivel.textContent = opcion.textContent;
        nivel.dispatchEvent(new Event('change', {bubbles: true})); cerrarNiveles(); botonNivel.focus();
    }));
    selector.addEventListener('keydown', event => {
        if (event.key === 'Escape') { cerrarNiveles(); botonNivel.focus(); }
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault(); opcionesNivel.hidden = false; botonNivel.setAttribute('aria-expanded', 'true');
            const indice = opciones.indexOf(document.activeElement);
            opciones[(indice + (event.key === 'ArrowDown' ? 1 : opciones.length - 1)) % opciones.length].focus();
        }
    });
    document.addEventListener('click', event => { if (!selector.contains(event.target)) cerrarNiveles(); });
    function agregar(receso = {}) {
        const fila = document.createElement('div');
        fila.className = 'grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[minmax(0,1fr)_130px_130px_auto] sm:items-end';
        for (const [campo, tipo, label] of [['nombre', 'text', 'Nombre del receso'], ['hora_inicio', 'time', 'Inicio del receso'], ['hora_fin', 'time', 'Fin del receso']]) {
            const input = document.createElement('input');
            input.type = tipo; input.dataset.campo = campo; input.value = receso[campo] || '';
            input.setAttribute('aria-label', label); input.required = true;
            if (tipo === 'time') { input.type = 'text'; input.inputMode = 'numeric'; input.placeholder = 'HH:mm'; input.pattern = '([01][0-9]|2[0-3]):[0-5][0-9]'; }
            input.className = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F2749] focus-visible:outline-2 focus-visible:outline-[#1b3a6b]';
            const etiqueta = document.createElement('label'); etiqueta.className = 'grid gap-1.5 text-xs font-semibold text-slate-600';
            etiqueta.append(document.createTextNode(label), input); fila.append(etiqueta);
        }
        const quitar = document.createElement('button'); quitar.type = 'button'; quitar.textContent = 'Quitar';
        quitar.className = 'rounded-lg border border-red-200 bg-white px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50'; quitar.onclick = () => fila.remove(); fila.append(quitar); lista.append(fila);
    }
    function mostrar() {
        const data = window.preferenciasHorario.find(p => p.nivel === nivel.value);
        lista.replaceChildren(); data.recesos.forEach(agregar);
        estado.dataset.error = 'false';
        estado.textContent = '';
    }
    nivel.addEventListener('change', mostrar);
    const agregarReceso = document.getElementById('preferencias-agregar');
    agregarReceso.onclick = () => {
        agregar();
        lista.lastElementChild.querySelector('input').focus();
    };
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (guardar.disabled) return;
        const nivelGuardado = nivel.value;
        guardar.disabled = botonNivel.disabled = agregarReceso.disabled = true;
        const controles = [...lista.querySelectorAll('input, button')];
        controles.forEach(control => { control.disabled = true; });
        estado.dataset.error = 'false';
        estado.textContent = 'Comprobando clases y guardando…';
        const recesos = Array.from(lista.children, fila => Object.fromEntries(Array.from(fila.querySelectorAll('input'), input => [input.dataset.campo, input.value])));
        try {
            const response = await window.axios.put('/api/referencias-horario/' + nivelGuardado, {
                recesos,
            });
            const preferencia = window.preferenciasHorario.find(p => p.nivel === nivelGuardado);
            Object.assign(preferencia, response.data.data);
            mostrar();
            estado.textContent = response.data.message;
            document.dispatchEvent(new Event('preferencias-horario-actualizadas'));
        } catch (error) {
            estado.dataset.error = 'true';
            estado.textContent = Object.values(error.response?.data?.errors || {}).flat().join(' ') || 'No se pudo guardar la configuración.';
        } finally {
            guardar.disabled = botonNivel.disabled = agregarReceso.disabled = false;
            controles.forEach(control => { control.disabled = false; });
        }
    });
    cargarProfesores().catch(error => console.error('Error cargando referencias de profesores:', error));
    try { await cargarPreferenciasHorario(); mostrar(); guardar.disabled = false; }
    catch { estado.textContent = 'No se pudo cargar la configuración. Recarga la página para volver a intentarlo.'; }
});
