<style>
    .carga-pagina[hidden] { display: none; }
    .carga-pagina {
        position: fixed;
        inset: 0;
        z-index: 200;
        display: grid;
        place-items: center;
        visibility: visible;
        background: #edf3fa;
        color: #102948;
        font: 600 14px/1.4 system-ui, sans-serif;
    }
    .carga-pagina__tarjeta {
        display: grid;
        justify-items: center;
        gap: 12px;
        padding: 28px 40px;
        border: 1px solid #dbe6f3;
        border-radius: 20px;
        background: #fff;
        box-shadow: 0 16px 44px #10294819;
    }
    .carga-pagina__logo {
        position: relative;
        display: grid;
        place-items: center;
        width: 80px;
        height: 80px;
    }
    .carga-pagina__logo::before {
        content: '';
        position: absolute;
        inset: 0;
        border: 3px solid #e1ebf8;
        border-top-color: #1b3a6b;
        border-radius: 50%;
        animation: carga-pagina-giro 900ms linear infinite;
    }
    .carga-pagina__marca { font-size: 19px; }
    .carga-pagina__marca span { color: #db0808; }
    .carga-pagina__estado { color: #526681; }
    .carga-pagina:not([hidden]) ~ .aviso-carga { display: none; }
    @keyframes carga-pagina-giro { to { transform: rotate(1turn); } }
    @media (prefers-reduced-motion: reduce) {
        .carga-pagina__logo::before { animation: none; }
    }
</style>
<div id="carga-pagina" class="carga-pagina" role="status" hidden>
    <div class="carga-pagina__tarjeta">
        <div class="carga-pagina__logo">
            <img src="{{ asset('images/logo-next-level.png') }}" alt="" width="48" height="48">
        </div>
        <strong class="carga-pagina__marca">Next Level <span>School</span></strong>
        <span id="carga-pagina-estado" class="carga-pagina__estado">Cargando…</span>
    </div>
</div>
<script>
    (() => {
        const carga = document.getElementById('carga-pagina');
        const estado = document.getElementById('carga-pagina-estado');
        let respaldo;

        function ocultar() {
            clearTimeout(respaldo);
            carga.hidden = true;
        }

        function mostrar(mensaje) {
            clearTimeout(respaldo);
            estado.textContent = mensaje;
            carga.hidden = false;
            respaldo = setTimeout(ocultar, 8000);
        }

        const navegacion = performance.getEntriesByType('navigation')[0];
        const desdeDentro = document.referrer && new URL(document.referrer).origin === location.origin;
        if (navegacion?.type === 'navigate' && !desdeDentro) mostrar('Cargando…');
        document.addEventListener('DOMContentLoaded', ocultar, { once: true });
        window.addEventListener('pageshow', event => { if (event.persisted) ocultar(); });
        document.addEventListener('carga-pagina:mostrar', event => mostrar(event.detail));
        document.addEventListener('carga-pagina:ocultar', ocultar);
    })();
</script>
