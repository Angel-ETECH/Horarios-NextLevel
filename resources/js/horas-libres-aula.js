export function controlHorasLibres(aula, institucion, semana) {
    const control = document.createElement('section');
    control.className = 'horas-libres-aula';
    control.innerHTML = '<button type="button" aria-expanded="false">Mostrar horas libres</button><div class="horas-libres-resultado" aria-live="polite" hidden></div>';
    const boton = control.querySelector('button');
    const resultado = control.querySelector('.horas-libres-resultado');
    let consulta;

    boton.addEventListener('click', async () => {
        if (boton.getAttribute('aria-expanded') === 'true') {
            consulta?.abort();
            boton.setAttribute('aria-expanded', 'false');
            boton.textContent = 'Mostrar horas libres';
            resultado.hidden = true;
            return;
        }

        consulta = new AbortController();
        const solicitud = consulta;
        boton.setAttribute('aria-expanded', 'true');
        boton.textContent = 'Ocultar horas libres';
        resultado.hidden = false;
        resultado.textContent = 'Consultando horas libres…';
        const limite = setTimeout(() => solicitud.abort(), 15000);
        try {
            const params = new URLSearchParams({ institucion, semana_inicio: semana });
            const response = await fetch(`/api/publico/horario/aula/${encodeURIComponent(aula)}/horas-libres?${params}`, {
                headers: { Accept: 'application/json' },
                signal: solicitud.signal,
            });
            if (!response.ok) throw new Error('No se pudo consultar el aula');
            const { data } = await response.json();
            if (solicitud !== consulta || resultado.hidden) return;
            if (!data.jornada_configurada) {
                resultado.textContent = 'Esta institución aún no tiene una jornada configurada para mostrar horas libres.';
                return;
            }

            const [ano, mes, dia] = data.semana_inicio.split('-');
            const titulo = document.createElement('h4');
            titulo.textContent = `Semana del ${dia}/${mes}/${ano}`;
            const nota = document.createElement('p');
            nota.textContent = 'Franjas de la jornada sin clases ni recuperaciones. En aulas compartidas se cuenta la ocupación de Colegio y Academia.';
            const lista = document.createElement('dl');
            data.dias.forEach(({ dia, franjas }) => {
                const fila = document.createElement('div');
                const diaEl = document.createElement('dt');
                diaEl.textContent = dia;
                const rangos = document.createElement('dd');
                if (!franjas.length) rangos.textContent = 'Sin horas libres';
                franjas.forEach(({ inicio, fin }) => {
                    const rango = document.createElement('span');
                    rango.textContent = `${inicio}–${fin}`;
                    rangos.append(rango);
                });
                fila.append(diaEl, rangos);
                lista.append(fila);
            });
            resultado.replaceChildren(titulo, nota, lista);
        } catch {
            if (solicitud !== consulta || resultado.hidden) return;
            resultado.textContent = 'No se pudieron consultar las horas libres. Cierra esta sección y vuelve a abrirla para intentarlo.';
        } finally {
            clearTimeout(limite);
        }
    });
    return control;
}
