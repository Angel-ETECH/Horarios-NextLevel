                                @php
                                    $aulaNombre = trim((string) ($item->aula->nombre ?? ''));
                                    $aulaTexto = $aulaNombre !== ''
                                        ? preg_replace('/^\s*aula\s+/i', '', $aulaNombre)
                                        : 'No asignada';
                                    $nivelTexto = strtolower((string) ($item->grado->nombre_completo ?? $item->curso->nombre ?? ''));
                                    $institucionTexto = strtolower((string) ($item->institucion ?? $item->institucion_nombre ?? ''));
                                    $nivelCodigo = str_contains($nivelTexto, 'secundaria')
                                        ? 'SEC'
                                        : (str_contains($nivelTexto, 'academia') || $institucionTexto === 'academia' ? 'ACA' : 'PRI');
                                    $nivelClase = strtolower($nivelCodigo);
                                    $tone = $nivelCodigo === 'PRI' ? 0 : 3;
                                @endphp
                                <div class="class-card tone-{{ $tone }}">
                                    <span class="class-head">
                                        <span class="course">{{ $item->tipo === 'recuperacion' ? 'Recuperacion: ' : '' }}{{ $item->curso->nombre ?? 'Curso no especificado' }}</span>
                                        <span class="level-badge level-{{ $nivelClase }}">{{ $nivelCodigo }}</span>
                                    </span>
                                    <span class="grade">{{ $item->grado->nombre_completo ?? 'Grado no especificado' }}</span>
                                    <span class="grade" style="font-weight:700">{{ $formatearHora($item->hora_inicio) }}–{{ $formatearHora($item->hora_fin) }}</span>
                                    @unless($esProfesor)
                                        <span class="grade">{{ $item->profesor->nombre_completo ?? 'Profesor no especificado' }}</span>
                                    @endunless
                                    <span class="room">
                                        <span class="room-label">Aula</span>
                                        <span class="room-value">{{ $aulaTexto }}</span>
                                    </span>
                                </div>
