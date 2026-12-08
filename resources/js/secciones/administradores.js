import { confirmar } from '../avisos';

const endpoint = '/api/administradores';

export async function iniciarAdministradores(cliente) {
    const enlace = document.querySelector('[data-enlace-administradores]');
    if (!enlace) return;
    const pagina = document.getElementById('gestion-administradores');
    const estado = pagina?.querySelector('[data-estado]');

    try {
        const { data } = await cliente.get(endpoint + '/acceso');
        if (!data.administrador_principal) {
            if (estado) estado.textContent = 'Esta sección está reservada al administrador principal.';
            return;
        }
    } catch {
        if (estado) estado.textContent = 'No se pudo comprobar el acceso. Vuelve a cargar la página.';
        return;
    }

    enlace.hidden = false;
    if (!pagina) return;
    const panel = pagina.querySelector('[data-panel]');
    const lista = pagina.querySelector('[data-lista]');
    const formulario = pagina.querySelector('[data-formulario]');
    const transferencia = pagina.querySelector('[data-transferencia]');
    const nuevo = pagina.querySelector('[data-nuevo]');
    let seleccionado;
    let origen;
    let ocupado = false;

    function cerrarFormularios() {
        formulario.hidden = true;
        transferencia.hidden = true;
        formulario.reset();
        transferencia.reset();
    }

    function abrir(form, cuenta, boton) {
        cerrarFormularios();
        seleccionado = cuenta;
        origen = boton;
        form.reset();
        form.querySelector('[data-error]').textContent = '';
        form.hidden = false;
    }

    function editar(cuenta, boton) {
        abrir(formulario, cuenta, boton);
        formulario.querySelector('h2').textContent = cuenta ? 'Editar administrador' : 'Agregar administrador';
        formulario.querySelector('[type=submit]').textContent = cuenta ? 'Guardar cambios' : 'Crear cuenta';
        formulario.elements.name.value = cuenta?.name ?? '';
        formulario.elements.email.value = cuenta?.email ?? '';
        formulario.elements.password.required = !cuenta;
        formulario.querySelector('[data-ayuda]').textContent = cuenta ? 'Déjala vacía para conservar la actual.' : 'Usa al menos 8 caracteres.';
        formulario.elements.name.focus();
    }

    function boton(texto, accion, color = 'text-slate-700') {
        const elemento = document.createElement('button');
        elemento.type = 'button';
        elemento.className = 'min-h-11 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#1b3a6b] ' + color;
        elemento.textContent = texto;
        elemento.addEventListener('click', () => { if (!ocupado) accion(elemento); });
        return elemento;
    }

    async function cargar(mensaje = '') {
        const { data } = await cliente.get(endpoint);
        lista.replaceChildren(...data.data.map(cuenta => {
            const fila = document.createElement('li');
            fila.className = 'flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5';
            fila.innerHTML = '<div class="min-w-0"><p class="break-words font-semibold text-slate-900"></p><p class="break-all text-sm text-slate-600"></p></div><div class="flex flex-wrap gap-2"></div>';
            const nombre = fila.querySelector('p');
            nombre.textContent = cuenta.name;
            if (cuenta.administrador_principal) {
                const rol = document.createElement('span');
                rol.className = 'ml-2 inline-block rounded-full bg-blue-50 px-2 py-1 align-middle text-xs font-semibold text-blue-800';
                rol.textContent = 'Principal';
                nombre.append(rol);
            }
            fila.querySelector('p + p').textContent = cuenta.email;
            const acciones = fila.lastElementChild;
            acciones.append(boton('Editar', elemento => editar(cuenta, elemento)));
            if (!cuenta.administrador_principal) {
                acciones.append(
                    boton('Transferir rol', elemento => {
                        abrir(transferencia, cuenta, elemento);
                        transferencia.querySelector('[data-destino]').textContent = cuenta.name + ' recibirá el control de esta sección. Tu cuenta pasará a ser administradora.';
                        transferencia.elements.password.focus();
                    }),
                    boton('Eliminar', () => ejecutar(null, async () => {
                        if (!await confirmar('Se eliminará la cuenta de ' + cuenta.name + ' y se cerrarán sus sesiones.', 'Eliminar')) return;
                        await cliente.delete(endpoint + '/' + cuenta.id);
                        await actualizarLista('Administrador eliminado.');
                    }), 'text-red-700')
                );
            }
            for (const control of acciones.children) {
                control.setAttribute('aria-label', control.textContent + ' · ' + cuenta.name);
            }
            return fila;
        }));
        estado.textContent = mensaje;
        panel.hidden = false;
    }

    async function actualizarLista(mensaje) {
        cerrarFormularios();
        try {
            await cargar(mensaje);
            nuevo.focus();
        } catch {
            panel.hidden = true;
            estado.textContent = mensaje + ' Recarga la página para actualizar la lista.';
            estado.tabIndex = -1;
            estado.focus();
        }
    }

    async function ejecutar(form, accion) {
        if (ocupado) return;
        ocupado = true;
        const submit = form?.querySelector('[type=submit]');
        const feedback = form?.querySelector('[data-error]') ?? estado;
        if (submit) submit.disabled = true;
        feedback.textContent = '';
        try {
            await accion();
        } catch (error) {
            const datos = error.response?.data;
            feedback.textContent = Object.values(datos?.errors ?? {}).flat()[0] ?? datos?.message ?? 'No se pudo completar la acción.';
        } finally {
            ocupado = false;
            if (submit) submit.disabled = false;
        }
    }

    nuevo.addEventListener('click', () => { if (!ocupado) editar(null, nuevo); });
    pagina.querySelectorAll('[data-cancelar]').forEach(elemento => elemento.addEventListener('click', () => {
        if (ocupado) return;
        cerrarFormularios();
        origen?.focus();
    }));
    formulario.addEventListener('submit', event => {
        event.preventDefault();
        ejecutar(formulario, async () => {
            const datos = Object.fromEntries(new FormData(formulario));
            if (seleccionado) await cliente.put(endpoint + '/' + seleccionado.id, datos);
            else await cliente.post(endpoint, datos);
            await actualizarLista('Administrador guardado.');
        });
    });
    transferencia.addEventListener('submit', event => {
        event.preventDefault();
        ejecutar(transferencia, async () => {
            if (!await confirmar('¿Transferir el rol de administrador principal a ' + seleccionado.name + '?', 'Transferir rol')) return;
            await cliente.post(endpoint + '/' + seleccionado.id + '/transferir', { password: transferencia.elements.password.value });
            cerrarFormularios();
            lista.replaceChildren();
            enlace.hidden = true;
            panel.hidden = true;
            estado.textContent = 'Rol transferido correctamente. Tu cuenta sigue activa como administradora.';
            estado.tabIndex = -1;
            estado.focus();
        });
    });

    await ejecutar(null, () => cargar());
}
