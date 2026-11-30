<?php

namespace App\Services;

use App\Models\Aula;
use App\Models\ConfiguracionHorario;

class HorasLibresAulaService
{
    public function __construct(private HorarioCalendarioService $calendario)
    {
    }

    public function consultar(Aula $aula, string $institucion, string $fecha): array
    {
        $lunes = $this->calendario->inicioSemana($fecha);
        $jornadas = ConfiguracionHorario::activas()->porInstitucion($institucion)
            ->orderByDesc('año_academico')->orderByDesc('id')->get()
            ->unique(fn ($config) => $config->nivel.'|'.$config->turno)
            ->map(fn ($config) => [$this->minutos($config->hora_inicio->format('H:i')), $this->minutos($config->hora_fin->format('H:i'))])
            ->filter(fn ($tramo) => $tramo[1] > $tramo[0])
            ->sortBy(0);
        $ventanas = [];
        foreach ($jornadas as [$inicio, $fin]) {
            $ultima = array_key_last($ventanas);
            if ($ultima !== null && $inicio <= $ventanas[$ultima][1]) {
                $ventanas[$ultima][1] = max($ventanas[$ultima][1], $fin);
            } else {
                $ventanas[] = [$inicio, $fin];
            }
        }

        // Una clase de la otra institución también ocupa el aula compartida.
        $ocupadas = $ventanas ? $this->calendario->consultar([
            'aula_id' => $aula->id,
            'semana_inicio' => $lunes->toDateString(),
        ])->groupBy('dia_semana') : collect();
        $laborables = array_map('intval', config('horarios.general.dias_laborales', []));
        $dias = [];
        foreach (HorarioCalendarioService::DIAS as $numero => $dia) {
            if (!in_array($numero, $laborables, true)) {
                continue;
            }
            $libres = [];
            $clases = $ocupadas->get($dia, collect())->sortBy(fn ($h) => $h->hora_inicio->format('H:i'));
            foreach ($ventanas as [$inicio, $fin]) {
                $cursor = $inicio;
                foreach ($clases as $clase) {
                    $entrada = $this->minutos($clase->hora_inicio->format('H:i'));
                    $salida = $this->minutos($clase->hora_fin->format('H:i'));
                    if ($salida <= $cursor) {
                        continue;
                    }
                    if ($entrada >= $fin) {
                        break;
                    }
                    if ($entrada > $cursor) {
                        $libres[] = $this->tramo($cursor, $entrada);
                    }
                    $cursor = max($cursor, $salida);
                }
                if ($cursor < $fin) {
                    $libres[] = $this->tramo($cursor, $fin);
                }
            }
            $dias[] = ['dia' => $dia, 'franjas' => $libres];
        }

        return [
            'semana_inicio' => $lunes->toDateString(),
            'jornada_configurada' => $ventanas !== [] && $dias !== [],
            'dias' => $dias,
        ];
    }

    private function minutos(string $hora): int
    {
        [$h, $m] = explode(':', $hora);
        return (int) $h * 60 + (int) $m;
    }

    private function tramo(int $inicio, int $fin): array
    {
        return [
            'inicio' => sprintf('%02d:%02d', intdiv($inicio, 60), $inicio % 60),
            'fin' => sprintf('%02d:%02d', intdiv($fin, 60), $fin % 60),
        ];
    }
}
