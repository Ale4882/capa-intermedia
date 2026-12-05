
<?php

class MensajeController extends Controller
{
    private Mensaje $mensaje;

    public function __construct(Mensaje $mensaje)
    {
        $this->mensaje = $mensaje;
    }

    private function usuarioActual(): int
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

        $rol = $_SESSION['usuario']['rol'];

        if (!in_array($rol, ['estudiante', 'instructor'], true)) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'No tienes permisos para utilizar la mensajería académica.'
            ], 403);

            exit;
        }

        return (int) $_SESSION['usuario']['id_usuario'];
    }

    public function contactos(): void
    {
        $idUsuario = $this->usuarioActual();

        try {
            $contactos = $this->mensaje->contactosPermitidos(
                $idUsuario
            );

            $this->responder([
                'exito' => true,
                'contactos' => $contactos
            ]);

        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->responder([
                'exito' => false,
                'mensaje' => 'No se pudieron consultar tus contactos.'
            ], 422);
        }
    }

    public function listar(): void
    {
        $idUsuario = $this->usuarioActual();

        try {
            $mensajes = $this->mensaje->mensajesUsuario(
                $idUsuario
            );

            $this->responder([
                'exito' => true,
                'mensajes' => $mensajes
            ]);

        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->responder([
                'exito' => false,
                'mensaje' => 'No se pudieron consultar tus mensajes.'
            ], 422);
        }
    }

    public function enviar(): void
    {
        $idUsuario = $this->usuarioActual();

        $datos = Request::json();

        $destinatario = trim(
            (string) ($datos['destinatario'] ?? '')
        );

        $asunto = trim(
            (string) ($datos['asunto'] ?? '')
        );

        $texto = trim(
            (string) ($datos['texto'] ?? '')
        );

        if ($destinatario === '') {
            $this->responder([
                'exito' => false,
                'mensaje' => 'Debes seleccionar un destinatario.'
            ], 400);

            return;
        }

        if ($texto === '') {
            $this->responder([
                'exito' => false,
                'mensaje' => 'Escribe un mensaje antes de enviarlo.'
            ], 400);

            return;
        }

        if (mb_strlen($destinatario) > 120) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El destinatario es demasiado largo.'
            ], 400);

            return;
        }

        if (mb_strlen($asunto) > 150) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El asunto no puede superar los 150 caracteres.'
            ], 400);

            return;
        }

        try {
            $resultado = $this->mensaje->enviarMensaje(
                $idUsuario,
                $destinatario,
                $asunto,
                $texto
            );

            $this->responder([
                'exito' => true,
                'mensaje' => 'Mensaje enviado correctamente.',
                'id_mensaje' => $resultado[0]['id_mensaje'] ?? null
            ], 201);

        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->responder([
                'exito' => false,
                'mensaje' => 'No se pudo enviar el mensaje. Comprueba que el destinatario pertenezca a uno de tus cursos.'
            ], 422);
        }
    }

    public function marcarLeido(int $idMensaje): void
    {
        $idUsuario = $this->usuarioActual();

        if ($idMensaje <= 0) {
            $this->responder([
                'exito' => false,
                'mensaje' => 'El identificador del mensaje no es válido.'
            ], 400);

            return;
        }

        try {
            $resultado = $this->mensaje->marcarLeido(
                $idMensaje,
                $idUsuario
            );

            $afectados = (int) (
                $resultado[0]['afectados'] ?? 0
            );

            $this->responder([
                'exito' => true,
                'mensaje' => $afectados > 0
                    ? 'Mensaje marcado como leído.'
                    : 'No se realizaron cambios.'
            ]);

        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->responder([
                'exito' => false,
                'mensaje' => 'No se pudo marcar el mensaje como leído.'
            ], 422);
        }
    }
}
