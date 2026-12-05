<?php

class ProfesorController
{
    private Profesor $profesor;

    public function __construct(Profesor $profesor)
    {
        $this->profesor = $profesor;
    }

    private function respuesta(int $codigo, array $datos): void
    {
        http_response_code($codigo);
        header('Content-Type: application/json; charset=utf-8');

        echo json_encode($datos, JSON_UNESCAPED_UNICODE);
        exit;
    }

    private function exigirProfesor(): int
    {
        if (empty($_SESSION['usuario']['id_usuario'])) {
            $this->respuesta(401, [
                'exito' => false,
                'mensaje' => 'Debes iniciar sesión.'
            ]);
        }

        if (($_SESSION['usuario']['rol'] ?? '') !== 'instructor') {
            $this->respuesta(403, [
                'exito' => false,
                'mensaje' => 'No tienes permisos de profesor.'
            ]);
        }

        return (int) $_SESSION['usuario']['id_usuario'];
    }

    public function resumen(): void
    {
        $idInstructor = $this->exigirProfesor();

        $this->respuesta(200, [
            'exito' => true,
            'resumen' => $this->profesor->resumen($idInstructor)
        ]);
    }

    public function actividad(): void
    {
        $idInstructor = $this->exigirProfesor();

        $this->respuesta(200, [
            'exito' => true,
            'actividad' => $this->profesor->actividad($idInstructor)
        ]);
    }

    public function reportes(): void
    {
        $idInstructor = $this->exigirProfesor();

        $this->respuesta(200, [
            'exito' => true,
            'reportes' => $this->profesor->reportes($idInstructor)
        ]);
    }
}