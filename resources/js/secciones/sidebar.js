document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.getElementById('sidebar');
    const contenido = document.getElementById('contenido-panel');
    const abrir = document.getElementById('open-sidebar');
    const cerrar = document.getElementById('close-sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (!sidebar || !contenido || !abrir || !cerrar || !overlay) return;

    const escritorio = window.matchMedia('(min-width: 1024px)');
    let abierto = false;

    function actualizar() {
        const visible = escritorio.matches || abierto;
        sidebar.classList.toggle('-translate-x-full', !visible);
        sidebar.inert = !visible;
        overlay.classList.toggle('hidden', !abierto);
        contenido.inert = abierto;
        abrir.setAttribute('aria-expanded', String(abierto));
    }

    function cerrarMenu(devolverFoco = true) {
        if (!abierto) return;
        abierto = false;
        actualizar();
        if (devolverFoco) abrir.focus();
    }

    abrir.addEventListener('click', () => {
        if (escritorio.matches) return;
        abierto = true;
        actualizar();
        cerrar.focus();
    });
    cerrar.addEventListener('click', () => cerrarMenu());
    overlay.addEventListener('click', () => cerrarMenu());
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && abierto) cerrarMenu();
    });
    sidebar.addEventListener('click', event => {
        if (event.target.closest('.sidebar-link') && abierto) cerrarMenu();
    });
    escritorio.addEventListener('change', () => {
        const focoEnMenu = sidebar.contains(document.activeElement);
        abierto = false;
        actualizar();
        if (!escritorio.matches && focoEnMenu) abrir.focus();
    });
    actualizar();
});
