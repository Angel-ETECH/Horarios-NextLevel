<?php
// database/seeders/ProfesorSeeder.php

namespace Database\Seeders;

use App\Models\Profesor;
use Illuminate\Database\Seeder;

class ProfesorSeeder extends Seeder
{
    public function run(): void
    {
        // Nombres identificables del listado GENERAL del Excel. Los datos de
        // contacto se completan con valores reservados para pruebas.
        $profesores = [
            ['Paulo Sergio', 'Acho', 'Guerra', 'Docencia general'],
            ['Lenny', 'Marquez', 'Saquiray', 'Álgebra, Razonamiento matemático y Química'],
            ['Javier Elvis', 'Alor', 'Pardo', 'Geografía y Cívica'],
            ['Julio Cesar', 'Becerra', 'Cabanillas', 'Razonamiento verbal y Lenguaje'],
            ['Alex', 'Ccanto', 'Sancho', 'Historia y Filosofía'],
            ['Roberto', 'Dominguez', null, 'Química'],
            ['Richard', 'Gallo', 'Perez', 'Geografía, Cívica y Economía'],
            ['Roger', 'Ingles', null, 'Inglés'],
            ['Nicson', 'Izquierdo', 'Melendez', 'Literatura'],
            ['Luis Saúl', 'Rodriguez', 'Mendoza', 'Física'],
            ['Angel Luis', 'Lucashevich', 'Sandoval', 'Biología'],
            ['Paul Albert', 'Mateo', 'Zorrilla', 'Razonamiento matemático y Aritmética'],
            ['Carlos', 'Monares', 'Wualde', 'Álgebra y Física'],
            ['Yddo Paul', 'Peralta', 'Ynuma', 'Física y Trigonometría'],
            ['Felix', 'Pormachi', 'Lliuyacc', 'Geometría y Física'],
            ['Javier G.', 'Pormachi', 'Lliuyacc', 'Razonamiento matemático y Trigonometría'],
            ['Jean Paul', 'Sandoval', 'Tello', 'Ajedrez, Educación física y Tutoría'],
            ['Alexander Antonio', 'Silva', 'Toratto', 'Aritmética y Razonamiento matemático'],
            ['Angel Luis', 'Toboada', 'Mendoza', 'Aritmética'],
            ['Miguel Angel', 'Torres', 'Garcia', 'Química y Álgebra'],
            ['Roy Anderson', 'Villareal', 'Mejia', 'Historia'],
            ['Docente', 'Irarica', 'Sanchez', 'Lenguaje y Biología'],
            ['Vianca', 'Comunicacion', null, 'Comunicación y Razonamiento verbal'],
            ['Docente', 'Religion', null, 'Educación religiosa'],
            ['Tomy', 'Prueba', null, 'Educación física'],
            ['Ciro', 'Prueba', null, 'Historia universal'],
            ['Ilasaka', 'Prueba', null, 'Razonamiento verbal'],
            ['Docente', 'Danzas', null, 'Danzas'],
            ['Cristian', 'Zevallos', 'Tavera', 'Docencia general'],
            ['Vicente', 'Albornoz', 'Minaya', 'Docencia general'],
            ['Yajaira', 'Almeida', 'Loarte', 'Docencia general'],
            ['Lledith', 'Paima', 'Paima', 'Docencia general'],
        ];

        foreach ($profesores as $indice => [$nombre, $apellidoPaterno, $apellidoMaterno, $especialidad]) {
            $numero = $indice + 1;

            Profesor::updateOrCreate(
                ['codigo' => 'PROF-'.str_pad((string) $numero, 3, '0', STR_PAD_LEFT)],
                [
                    'nombre' => $nombre,
                    'apellido_paterno' => $apellidoPaterno,
                    'apellido_materno' => $apellidoMaterno,
                    'email' => 'profesor'.str_pad((string) $numero, 3, '0', STR_PAD_LEFT).'@example.test',
                    'dni' => (string) (70000000 + $numero),
                    'especialidad' => $especialidad,
                    'carga_horaria_maxima' => 30,
                    'carga_horaria_actual' => 0,
                    'estado' => 'activo',
                    'institucion' => 'ambos',
                    'observaciones' => 'Registro de prueba basado en HORARIO_ACTUAL__0002.xlsx.',
                ]
            );
        }

        $this->command->info('✅ '.count($profesores).' profesores de prueba preparados');
    }
}
