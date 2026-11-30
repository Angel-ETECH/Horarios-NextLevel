import { avisar } from './avisos.js';
export async function cargarPreferenciasHorario() {
    const response = await fetch('/api/publico/referencias-horario', {headers: {Accept: 'application/json'}});
    if (!response.ok) throw new Error('No se pudo cargar la configuración.');
    const payload = await response.json();
    window.preferenciasHorario = payload.data;
    document.dispatchEvent(new Event('referencias-horario-cargadas'));
    return payload.data;
}

document.addEventListener('DOMContentLoaded', async () => {
    const form = document.getElementById('form-preferencias-horario');
    if (!form) return;
    async function cargarProfesores() {
        const {data} = await window.axios.get('/api/referencias-profesores');
        window.referenciasProfesores = data.data;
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
        if (!profesorHoras && !['primaria', 'secundaria', 'academia'].includes(nivelHoras)) return;
        try {
            const preferencias = await cargarPreferenciasHorario();
            if (profesorHoras) await cargarProfesores();
            const configuradas = profesorHoras ? window.referenciasProfesores[profesorHoras] || [] : preferencias.find(p => p.nivel === nivelHoras)?.horas_referencia || [];
            const rangos = configuradas.length ? configuradas : JSON.parse(boton.dataset.editarHorasRangos || '[]');
            filasHoras.replaceChildren(); rangos.forEach(agregarRangoVisual);
            if (!rangos.length) agregarRangoVisual();
            document.getElementById('editar-horas-titulo').textContent = `Editar columna Hora · ${profesorHoras ? boton.dataset.editarNombre : nivelHoras[0].toUpperCase() + nivelHoras.slice(1)}`;
            errorHoras.textContent = ''; dialogoHoras.showModal();
        } catch { avisar('No se pudieron cargar las referencias. Vuelve a intentarlo.', 'error'); }
    });
    document.getElementById('editar-horas-agregar').onclick = () => agregarRangoVisual();
    document.getElementById('editar-horas-cancelar').onclick = () => dialogoHoras.close();
    document.getElementById('editar-horas-formulario').addEventListener('submit', async event => {
        event.preventDefault(); const boton = document.getElementById('editar-horas-guardar'); boton.disabled = true; errorHoras.textContent = '';
        try {
            const rangos = Array.from(filasHoras.children, fila => Array.from(fila.querySelectorAll('input'), input => input.value.trim().padStart(5, '0')).join(' - '));
            const ruta = profesorHoras ? `/api/referencias-profesores/${profesorHoras}` : `/api/referencias-horario/${nivelHoras}/horas`;
            await window.axios.put(ruta, {horas_referencia: rangos});
            if (profesorHoras) await cargarProfesores();
            else { await cargarPreferenciasHorario(); mostrar(); }
            dialogoHoras.close();
        } catch (error) { errorHoras.textContent = Object.values(error.response?.data?.errors || {}).flat().join(' ') || 'No se pudieron guardar las referencias.'; }
        finally { boton.disabled = false; }
    });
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
        estado.textContent = '';
    }
    nivel.addEventListener('change', mostrar);
    document.getElementById('preferencias-agregar').onclick = () => agregar();
    form.addEventListener('submit', async event => {
        event.preventDefault(); guardar.disabled = true; estado.textContent = 'Comprobando clases y guardando…';
        const recesos = Array.from(lista.children, fila => Object.fromEntries(Array.from(fila.querySelectorAll('input'), input => [input.dataset.campo, input.value])));
        try {
            const response = await window.axios.put('/api/referencias-horario/' + nivel.value, {
                recesos,
            });
            estado.textContent = response.data.message;
            await cargarPreferenciasHorario();
            document.dispatchEvent(new Event('preferencias-horario-actualizadas'));
        } catch (error) {
            estado.textContent = Object.values(error.response?.data?.errors || {}).flat().join(' ') || 'No se pudo guardar la configuración.';
        } finally { guardar.disabled = false; }
    });
    cargarProfesores().catch(error => console.error('Error cargando referencias de profesores:', error));
    try { await cargarPreferenciasHorario(); mostrar(); guardar.disabled = false; }
    catch { estado.textContent = 'No se pudo cargar la configuración. Recarga la página para volver a intentarlo.'; }
});
