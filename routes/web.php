<?php

use Illuminate\Support\Facades\Route;

Route::view('/administradores', 'administradores.index')->name('administradores.pagina');


/*
|--------------------------------------------------------------------------
| DASHBOARD
|--------------------------------------------------------------------------
*/

Route::get('/', function () {
    return view('dashboard');
})->name('dashboard');


/*
|--------------------------------------------------------------------------
| PROFESORES
|--------------------------------------------------------------------------
*/

Route::get('/profesores', function () {
    return view('profesores.index');
})->name('profesores.index');


/*
|--------------------------------------------------------------------------
| CURSOS
|--------------------------------------------------------------------------
*/

Route::get('/cursos', function () {
    return view('cursos.index');
})->name('cursos.index');


/*
|--------------------------------------------------------------------------
| AULAS
|--------------------------------------------------------------------------
*/

Route::get('/aulas', function () {
    return view('aulas.index');
})->name('aulas.index');


/*
|--------------------------------------------------------------------------
| DISPONIBILIDADES
|--------------------------------------------------------------------------
*/

Route::get('/disponibilidades', function () {
    return view('disponibilidades.index');
})->name('disponibilidades.index');


/*
|--------------------------------------------------------------------------
| ASIGNACIONES
|--------------------------------------------------------------------------
*/

Route::get('/asignaciones', function () {
    return view('asignaciones.index');
})->name('asignaciones.index');


/*
|--------------------------------------------------------------------------
| HORARIOS
|--------------------------------------------------------------------------
*/

Route::get('/horarios', function () {
    return view('horarios.index');
})->name('horarios.index');


/*
|--------------------------------------------------------------------------
| LOGIN
|--------------------------------------------------------------------------
*/

Route::get('/login', function () {
    return view('login');
})->name('login');


/*
|--------------------------------------------------------------------------
| REGISTRO
|--------------------------------------------------------------------------
*/

Route::get('/registro', function () {
    return view('register');
})->name('register');


/*
|--------------------------------------------------------------------------
| RECUPERACIÓN DE CONTRASEÑA
|--------------------------------------------------------------------------
*/

Route::get('/forgot-password', function () {
    return view('forgot-password');
})->name('password.request');

Route::get('/reset-password', function () {
    return view('reset-password');
})->name('password.reset');


/*
|--------------------------------------------------------------------------
| CONSULTA PÚBLICA DE HORARIOS
|--------------------------------------------------------------------------
*/

Route::get('/consulta-horarios', function () {
    return view('horarios.consulta');
})->name('horarios.consulta');

Route::get('/historial', function () {
    return view('historial.index');
})->name('historial.index');

Route::get('/grados', function () {
    return view('grados.index');
})->name('grados.index');
