const estilos = {
    exito: ['Operación completada', '✓'],
    advertencia: ['Revisa los datos', '!'],
    error: ['No se pudo completar la acción', '×'],
    confirmar: ['Confirmar cambio', '?'],
    eliminar: ['Confirmar eliminación', '!'],
};

function presentar(mensaje, tipo, accion) {
    const [titulo, simbolo] = estilos[tipo];
    const dialogo = document.createElement('dialog');
    dialogo.className = 'aviso-sistema';
    dialogo.dataset.tipo = tipo;
    dialogo.setAttribute('aria-label', titulo);
    dialogo.innerHTML = `<form method="dialog"><header><span aria-hidden="true"></span><h2></h2></header><p></p><footer></footer></form>`;
    dialogo.querySelector('header span').textContent = simbolo;
    dialogo.querySelector('h2').textContent = titulo;
    const descripcion = dialogo.querySelector('p');
    descripcion.id = 'aviso-' + (++secuencia);
    descripcion.textContent = mensaje;
    dialogo.setAttribute('aria-describedby', descripcion.id);
    const pie = dialogo.querySelector('footer');
    function boton(texto, valor) {
        const elemento = document.createElement('button');
        elemento.value = valor;
        elemento.textContent = texto;
        pie.append(elemento);
        return elemento;
    }
    const cancelar = accion && boton('Cancelar', 'cancelar');
    const aceptar = boton(accion || 'Entendido', 'aceptar');
    (cancelar || aceptar).autofocus = true;
    document.body.append(dialogo);
    return new Promise(resolve => {
        dialogo.addEventListener('close', () => {
            dialogo.remove();
            resolve(dialogo.returnValue === 'aceptar');
        }, {once: true});
        dialogo.showModal();
    });
}

let secuencia = 0;
export function avisar(mensaje, tipo = 'advertencia') {
    return presentar(mensaje, tipo);
}
export function confirmar(mensaje, accion = 'Confirmar') {
    return presentar(mensaje, accion === 'Eliminar' ? 'eliminar' : 'confirmar', accion);
}

export function instalarIndicadorCarga(cliente) {
    const pendientes = new Set();
    let indicador;
    let demora;
    let huboError = false;
    let cambioGuardado = false;

    function ocultar(config, fallo = false) {
        if (!pendientes.delete(config)) return;
        huboError ||= fallo;
        cambioGuardado ||= !fallo && ['post', 'put', 'patch', 'delete'].includes(config.method);
        if (pendientes.size) return;
        clearTimeout(demora);
        const terminado = indicador;
        indicador = null;
        if (!terminado) return;
        if (huboError || !cambioGuardado) {
            terminado.remove();
            return;
        }
        terminado.classList.add('aviso-carga-listo');
        const marca = document.createElement('span');
        marca.className = 'aviso-carga-check';
        marca.setAttribute('aria-hidden', 'true');
        marca.textContent = '✓';
        terminado.querySelector('.aviso-carga-logo').append(marca);
        terminado.querySelector('strong').textContent = 'Listo';
        terminado.querySelector('p').textContent = 'Solicitud completada';
        setTimeout(() => terminado.remove(), 2200);
    }

    cliente.interceptors.request.use(config => {
        if (!pendientes.size) {
            huboError = false;
            cambioGuardado = false;
            document.querySelector('.aviso-carga-listo')?.remove();
            demora = setTimeout(() => {
                indicador = document.createElement('aside');
                indicador.className = 'aviso-carga';
                indicador.setAttribute('role', 'status');
                indicador.innerHTML = '<div class="aviso-carga-logo"><img src="/images/logo-next-level.png" alt=""></div><div><strong>Procesando solicitud</strong><p>Esperando la respuesta del servidor…</p></div>';
                document.body.append(indicador);
            }, 700);
        }
        pendientes.add(config);
        return config;
    });

    cliente.interceptors.response.use(response => {
        ocultar(response.config);
        return response;
    }, error => {
        ocultar(error.config, true);
        return Promise.reject(error);
    });
}
