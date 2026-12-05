
<?php

class InscripcionController extends Controller
{
    private Inscripcion $inscripcion;

    public function __construct(Inscripcion $inscripcion)
    {
        $this->inscripcion = $inscripcion;
    }

    private function estudianteActual(): int
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }

        if (
            !isset($_SESSION['usuario']['id_usuario']) ||
            !isset($_SESSION['usuario']['rol'])
        ) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'Debes iniciar sesión.'
            ], 401);

            exit;
        }

        if ($_SESSION['usuario']['rol'] !== 'estudiante') {
            $this->responder([
                'exito' => false,
                'mensaje' => 'Esta operación es exclusiva para estudiantes.'
            ], 403);

            exit;
        }

        return (int) $_SESSION['usuario']['id_usuario'];
    }

    private function leerDatos(): array
    {
        $datos = json_decode(file_get_contents('php://input'), true);

        if (!is_array($datos)) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El cuerpo JSON es inválido.'
            ], 400);

            exit;
        }

        return $datos;
    }

    private function manejarError(Throwable $e, string $mensaje): void
    {
        error_log($e->getMessage());

        $this->responder([
            'exito' => false,
            'mensaje' => $mensaje
        ], 422);
    }

    // ======================================
    // INSCRIPCIONES
    // ======================================

    public function inscribirCurso(int $idCurso): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $resultado = $this->inscripcion->inscribirCursoGratis(
                $idUsuario,
                $idCurso
            );

            $this->responder([
                'exito' => true,
                'mensaje' => $resultado[0]['mensaje'] ??
                    'Inscripción realizada correctamente.'
            ], 201);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo realizar la inscripción al curso.'
            );
        }
    }

    public function inscribirNivel(int $idNivel): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $resultado = $this->inscripcion->inscribirNivelGratis(
                $idUsuario,
                $idNivel
            );

            $this->responder([
                'exito' => true,
                'mensaje' => $resultado[0]['mensaje'] ??
                    'Inscripción al nivel realizada correctamente.'
            ], 201);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo realizar la inscripción al nivel.'
            );
        }
    }

    public function misCursos(): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $cursos = $this->inscripcion->misCursos($idUsuario);

            $this->responder([
                'exito' => true,
                'cursos' => $cursos
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudieron consultar tus cursos.'
            );
        }
    }


public function kardex(): void
{
    $idUsuario = $this->estudianteActual();

    try {
        $inscripciones = $this->inscripcion->misCursos($idUsuario);

        $cursosUnicos = [];
        $kardex = [];

        // Evitar repetir un curso si el estudiante tiene más de una inscripción.
        foreach ($inscripciones as $inscripcion) {
            $idCurso = (int) ($inscripcion['id_curso'] ?? 0);

            if ($idCurso <= 0 || isset($cursosUnicos[$idCurso])) {
                continue;
            }

            $cursosUnicos[$idCurso] = true;

            $niveles = $this->inscripcion->progresoCurso(
                $idUsuario,
                $idCurso
            );

            $totalNiveles = count($niveles);
            $sumaPorcentajes = 0;
            $nivelesCompletados = 0;
            $ultimoNivel = null;
            $fechaFinalizacion = null;
            $ultimoAcceso = null;

            foreach ($niveles as $nivel) {
                $porcentajeNivel = (float) ($nivel['porcentaje'] ?? 0);
                $completado = (int) ($nivel['completado'] ?? 0) === 1;

                $sumaPorcentajes += $porcentajeNivel;

                if ($completado) {
                    $nivelesCompletados++;
                }

                // Identificar el nivel más avanzado en el que hay progreso.
                if (
                    $porcentajeNivel > 0 ||
                    $completado
                ) {
                    if (
                        $ultimoNivel === null ||
                        (int) ($nivel['orden'] ?? 0) >=
                        (int) ($ultimoNivel['orden'] ?? 0)
                    ) {
                        $ultimoNivel = $nivel;
                    }
                }

                $fechaNivel = $nivel['fecha_completado'] ?? null;

                if (
                    !empty($fechaNivel) &&
                    (
                        $fechaFinalizacion === null ||
                        $fechaNivel > $fechaFinalizacion
                    )
                ) {
                    $fechaFinalizacion = $fechaNivel;
                }

                $fechaAcceso = $nivel['fecha_ultimo_acceso'] ?? null;

                if (
                    !empty($fechaAcceso) &&
                    (
                        $ultimoAcceso === null ||
                        $fechaAcceso > $ultimoAcceso
                    )
                ) {
                    $ultimoAcceso = $fechaAcceso;
                }
            }

            $porcentaje = $totalNiveles > 0
                ? round($sumaPorcentajes / $totalNiveles, 2)
                : 0;

            $estadoInscripcion = strtolower(
                (string) ($inscripcion['estado'] ?? 'activa')
            );

            $completado = (
                $estadoInscripcion === 'completada' ||
                (
                    $totalNiveles > 0 &&
                    $nivelesCompletados === $totalNiveles
                )
            );

            $kardex[] = [
                'id_curso' => $idCurso,
                'titulo' => $inscripcion['titulo'] ?? 'Curso sin título',
                'descripcion' => $inscripcion['descripcion'] ?? '',
                'imagen' => $inscripcion['imagen'] ?? null,
                'fecha_inscripcion' => $inscripcion['fecha_inscripcion'] ?? null,
                'ultimo_nivel' => $ultimoNivel['titulo'] ?? null,
                'porcentaje' => $porcentaje,
                'niveles_completados' => $nivelesCompletados,
                'total_niveles' => $totalNiveles,
                'ultimo_acceso' => $ultimoAcceso,
                'fecha_finalizacion' => $completado
                    ? $fechaFinalizacion
                    : null,
                'estado' => $completado
                    ? 'completado'
                    : 'incompleto'
            ];
        }

        $totalCursos = count($kardex);
        $cursosCompletados = 0;

        foreach ($kardex as $curso) {
            if ($curso['estado'] === 'completado') {
                $cursosCompletados++;
            }
        }

        $this->responder([
            'exito' => true,
            'estadisticas' => [
                'total_cursos' => $totalCursos,
                'completados' => $cursosCompletados,
                'en_progreso' => $totalCursos - $cursosCompletados
            ],
            'cursos' => $kardex
        ]);

    } catch (Throwable $e) {
        $this->manejarError(
            $e,
            'No se pudo consultar el Kardex del estudiante.'
        );
    }
}


    public function validarAcceso(int $idNivel): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $resultado = $this->inscripcion->validarAcceso(
                $idUsuario,
                $idNivel
            );

            if (
                empty($resultado) ||
                (int) $resultado[0]['tiene_acceso'] !== 1
            ) {
                $this->responder([
                    'exito' => false,
                    'mensaje' => 'No tienes acceso a este nivel.'
                ], 403);

                return;
            }

            $this->responder([
                'exito' => true,
                'mensaje' => 'Tienes acceso a este nivel.',
                'nivel' => $resultado[0]
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo verificar el acceso al nivel.'
            );
        }
    }

    public function contenidos(int $idNivel): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $contenidos = $this->inscripcion->contenidosEstudiante(
                $idUsuario,
                $idNivel
            );

            $this->responder([
                'exito' => true,
                'contenidos' => $contenidos
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudieron consultar los contenidos. Verifica que tengas acceso al nivel.'
            );
        }
    }

    public function marcarContenidoCompletado(int $idContenido): void
    {
        $idUsuario = $this->estudianteActual();

        if ($idContenido <= 0) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El identificador del contenido no es válido.'
            ], 400);

            return;
        }

        try {
            $resultado = $this->inscripcion->marcarContenidoCompletado(
                $idUsuario,
                $idContenido
            );

            if (empty($resultado) || (int) $resultado[0]['exito'] !== 1) {
                $this->responder([
                    'exito' => false,
                    'mensaje' => 'No se pudo marcar el contenido como completado.'
                ], 422);

                return;
            }

            $this->responder([
                'exito' => true,
                'mensaje' => $resultado[0]['mensaje'],
                'progreso' => [
                    'id_nivel' => (int) $resultado[0]['id_nivel'],
                    'contenidos_completados' => (int) $resultado[0]['contenidos_completados'],
                    'contenidos_totales' => (int) $resultado[0]['contenidos_totales'],
                    'porcentaje' => (float) $resultado[0]['porcentaje'],
                    'completado' => (bool) $resultado[0]['completado']
                ]
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo marcar el contenido como completado. Verifica que tengas acceso a él.'
            );
        }
    }

    public function actualizarProgreso(int $idNivel): void
    {
        $idUsuario = $this->estudianteActual();
        $datos = $this->leerDatos();

        if (
            !isset($datos['porcentaje']) ||
            !is_numeric($datos['porcentaje'])
        ) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'Debes proporcionar un porcentaje válido.'
            ], 400);

            return;
        }

        $porcentaje = (float) $datos['porcentaje'];

        if ($porcentaje < 0 || $porcentaje > 100) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El porcentaje debe estar entre 0 y 100.'
            ], 400);

            return;
        }

        try {
            $resultado = $this->inscripcion->actualizarProgreso(
                $idUsuario,
                $idNivel,
                $porcentaje
            );

            $this->responder([
                'exito' => true,
                'mensaje' => $resultado[0]['mensaje'] ??
                    'Progreso actualizado correctamente.'
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo actualizar el progreso. Verifica que tengas acceso al nivel.'
            );
        }
    }

    public function progresoCurso(int $idCurso): void
    {
        $idUsuario = $this->estudianteActual();

        try {
            $progreso = $this->inscripcion->progresoCurso(
                $idUsuario,
                $idCurso
            );

            $this->responder([
                'exito' => true,
                'progreso' => $progreso
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo consultar el progreso del curso.'
            );
        }
    }

    // ======================================
    // DIPLOMAS
    // ======================================

    private function consultarDiplomaDelEstudiante(
        int $idUsuario,
        int $idCurso
    ): ?array {
        $resultado = $this->inscripcion->consultarDiploma(
            $idUsuario,
            $idCurso
        );

        return $resultado[0] ?? null;
    }

    private function rutaArchivoDiploma(int $idDiploma): string
    {
        return dirname(__DIR__) .
            DIRECTORY_SEPARATOR . 'storage' .
            DIRECTORY_SEPARATOR . 'diplomas' .
            DIRECTORY_SEPARATOR . 'diploma_' .
            $idDiploma . '.pdf';
    }

    private function crearArchivoDiploma(array $diploma): string
    {
        $idDiploma = (int) ($diploma['id_diploma'] ?? 0);

        if ($idDiploma <= 0) {
            throw new RuntimeException(
                'El procedimiento no devolvió un identificador de diploma válido.'
            );
        }

        $autoload = dirname(__DIR__) . '/vendor/autoload.php';

        if (!file_exists($autoload)) {
            throw new RuntimeException(
                'No se encontró la instalación de Dompdf.'
            );
        }

        require_once $autoload;

        $carpeta = dirname(__DIR__) .
            DIRECTORY_SEPARATOR . 'storage' .
            DIRECTORY_SEPARATOR . 'diplomas';

        if (
            !is_dir($carpeta) &&
            !mkdir($carpeta, 0775, true) &&
            !is_dir($carpeta)
        ) {
            throw new RuntimeException(
                'No se pudo crear la carpeta de diplomas.'
            );
        }

        $nombre = htmlspecialchars(
            (string) ($diploma['nombre_estudiante'] ?? ''),
            ENT_QUOTES,
            'UTF-8'
        );

        $curso = htmlspecialchars(
            (string) ($diploma['nombre_curso'] ?? ''),
            ENT_QUOTES,
            'UTF-8'
        );

        $instructor = htmlspecialchars(
            (string) ($diploma['nombre_instructor'] ?? ''),
            ENT_QUOTES,
            'UTF-8'
        );

        $codigo = htmlspecialchars(
            (string) ($diploma['codigo_certificado'] ?? ''),
            ENT_QUOTES,
            'UTF-8'
        );

        $fechaOriginal = $diploma['fecha_completado'] ?? date('Y-m-d');
        $marcaTiempo = strtotime((string) $fechaOriginal);
        $fecha = $marcaTiempo !== false
            ? date('d/m/Y', $marcaTiempo)
            : date('d/m/Y');

        $html = '
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <style>
                @page {
                    margin: 25px;
                }

                body {
                    font-family: DejaVu Sans, sans-serif;
                    color: #20243a;
                    text-align: center;
                    background: #ffffff;
                }

                .marco {
                    border: 5px double #7771c8;
                    padding: 42px 35px;
                    height: 475px;
                }

                .marca {
                    font-size: 17px;
                    letter-spacing: 5px;
                    color: #7771c8;
                    font-weight: bold;
                }

                .titulo {
                    margin-top: 28px;
                    font-size: 36px;
                    letter-spacing: 3px;
                    color: #292d49;
                }

                .subtitulo {
                    margin-top: 8px;
                    font-size: 15px;
                    color: #777777;
                }

                .nombre {
                    margin-top: 35px;
                    font-size: 30px;
                    color: #7771c8;
                    font-weight: bold;
                }

                .texto {
                    margin-top: 18px;
                    font-size: 14px;
                    line-height: 1.8;
                }

                .curso {
                    margin-top: 12px;
                    font-size: 23px;
                    font-weight: bold;
                    color: #292d49;
                }

                .pie {
                    margin-top: 42px;
                    font-size: 12px;
                    color: #666666;
                }

                .codigo {
                    margin-top: 12px;
                    font-size: 10px;
                    color: #7771c8;
                    letter-spacing: 1px;
                }

                .firma {
                    margin-top: 25px;
                    font-size: 12px;
                    color: #444444;
                }
            </style>
        </head>
        <body>
            <div class="marco">
                <div class="marca">√ NUMERA</div>

                <div class="titulo">DIPLOMA</div>
                <div class="subtitulo">CERTIFICADO DE FINALIZACIÓN</div>

                <div class="texto">
                    Se otorga el presente reconocimiento a
                </div>

                <div class="nombre">' . $nombre . '</div>

                <div class="texto">
                    Por haber completado satisfactoriamente el curso
                </div>

                <div class="curso">' . $curso . '</div>

                <div class="texto">
                    Impartido por: ' . $instructor . '
                </div>

                <div class="pie">
                    Fecha de finalización: ' . $fecha . '
                </div>

                <div class="codigo">
                    CÓDIGO DE CERTIFICADO: ' . $codigo . '
                </div>

                <div class="firma">
                    NUMERA · Plataforma de aprendizaje
                </div>
            </div>
        </body>
        </html>';

        $opciones = new \Dompdf\Options();
        $opciones->set('isRemoteEnabled', false);
        $opciones->set('defaultFont', 'DejaVu Sans');

        $dompdf = new \Dompdf\Dompdf($opciones);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper('letter', 'landscape');
        $dompdf->render();

        $ruta = $this->rutaArchivoDiploma($idDiploma);
        $contenido = $dompdf->output();

        if (file_put_contents($ruta, $contenido) === false) {
            throw new RuntimeException(
                'No se pudo guardar el archivo PDF del diploma.'
            );
        }

        return $ruta;
    }

    public function consultarDiploma(int $idCurso): void
    {
        $idUsuario = $this->estudianteActual();

        if ($idCurso <= 0) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El identificador del curso no es válido.'
            ], 400);

            return;
        }

        try {
            $diploma = $this->consultarDiplomaDelEstudiante(
                $idUsuario,
                $idCurso
            );

            $this->responder([
                'exito' => true,
                'tiene_diploma' => $diploma !== null,
                'diploma' => $diploma,
                'url_descarga' => $diploma !== null
                    ? 'estudiante/cursos/' . $idCurso . '/diploma/descargar'
                    : null
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo consultar el diploma.'
            );
        }
    }

    public function generarDiploma(int $idCurso): void
    {
        $idUsuario = $this->estudianteActual();

        if ($idCurso <= 0) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El identificador del curso no es válido.'
            ], 400);

            return;
        }

        try {
            // Evitar generar otro diploma si ya existe.
            $diploma = $this->consultarDiplomaDelEstudiante(
                $idUsuario,
                $idCurso
            );

            if ($diploma === null) {
                $codigo = 'NUM-' .
                    date('Y') . '-' .
                    strtoupper(bin2hex(random_bytes(6)));

                $this->inscripcion->generarDiploma(
                    $idUsuario,
                    $idCurso,
                    $codigo
                );

                // Recuperar el registro definitivo creado por el procedimiento.
                $diploma = $this->consultarDiplomaDelEstudiante(
                    $idUsuario,
                    $idCurso
                );
            }

            if ($diploma === null) {
                throw new RuntimeException(
                    'No se encontró el diploma después de generarlo.'
                );
            }

            $ruta = $this->crearArchivoDiploma($diploma);

            $this->responder([
                'exito' => true,
                'mensaje' => 'Tu diploma se generó correctamente.',
                'diploma' => $diploma,
                'archivo' => basename($ruta),
                'url_descarga' =>
                    'estudiante/cursos/' . $idCurso . '/diploma/descargar'
            ], 201);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo generar el diploma. Verifica que hayas completado todos los niveles del curso.'
            );
        }
    }

    public function descargarDiploma(int $idCurso): void
    {
        $idUsuario = $this->estudianteActual();

        if ($idCurso <= 0) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El identificador del curso no es válido.'
            ], 400);

            return;
        }

        try {
            // Consultar con el usuario de la sesión para comprobar propiedad.
            $diploma = $this->consultarDiplomaDelEstudiante(
                $idUsuario,
                $idCurso
            );

            if ($diploma === null) {
                $this->responder([
                    'exito' => false,
                    'mensaje' => 'No tienes un diploma disponible para este curso.'
                ], 404);

                return;
            }

            $ruta = $this->rutaArchivoDiploma(
                (int) $diploma['id_diploma']
            );

            // Si el PDF no existe, reconstruirlo desde los datos del diploma.
            if (!is_file($ruta)) {
                $ruta = $this->crearArchivoDiploma($diploma);
            }

            if (!is_file($ruta)) {
                throw new RuntimeException(
                    'El archivo del diploma no está disponible.'
                );
            }

            while (ob_get_level() > 0) {
                ob_end_clean();
            }

            $nombreArchivo = 'Diploma_NUMERA_' .
                (int) $diploma['id_diploma'] . '.pdf';

            header('Content-Type: application/pdf');
            header(
                'Content-Disposition: attachment; filename="' .
                $nombreArchivo . '"'
            );
            header('Content-Length: ' . filesize($ruta));
            header('X-Content-Type-Options: nosniff');

            readfile($ruta);
            exit;

        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->responder([
                'exito' => false,
                'mensaje' => 'No se pudo descargar el diploma.'
            ], 422);
        }
    }
}
