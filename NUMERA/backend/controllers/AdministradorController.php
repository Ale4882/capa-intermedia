<?php

class AdministradorController
{
    private Administrador $admin;

    public function __construct(Administrador $admin)
    {
        $this->admin = $admin;
    }

    private function respuesta(int $codigo, array $datos): void
    {
        http_response_code($codigo);
        header('Content-Type: application/json; charset=utf-8');

        echo json_encode($datos, JSON_UNESCAPED_UNICODE);
        exit;
    }

    private function datos(): array
    {
        $contenido = file_get_contents('php://input');
        $datos = json_decode($contenido, true);

        return is_array($datos) ? $datos : [];
    }

    private function idValido($id): bool
    {
        return filter_var($id, FILTER_VALIDATE_INT) !== false
            && (int)$id > 0;
    }

    private function errorBD(Throwable $error): void
    {
        $mensaje = $error->getMessage();

        if (
            str_contains($mensaje, 'Duplicate entry') ||
            str_contains($mensaje, '1062')
        ) {
            $this->respuesta(409, [
                'exito' => false,
                'mensaje' => 'Ya existe una categoría con ese nombre.'
            ]);
        }

        $this->respuesta(400, [
            'exito' => false,
            'mensaje' => $mensaje
        ]);
    }

    // =====================================
    // DASHBOARD
    // =====================================

    public function resumen(): void
    {
        try {
            $resumen = $this->admin->resumen();
            $usuarios = $this->admin->listarUsuarios();
            $categorias = $this->admin->listarCategorias();

            $this->respuesta(200, [
                'exito' => true,
                'resumen' => $resumen[0] ?? [],
                'usuarios_recientes' => array_slice($usuarios, 0, 5),
                'total_categorias' => count($categorias)
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    // =====================================
    // CATEGORÍAS
    // =====================================

    public function listarCategorias(): void
    {
        try {
            $this->respuesta(200, [
                'exito' => true,
                'categorias' => $this->admin->listarCategorias()
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    public function crearCategoria(): void
    {
        $datos = $this->datos();

        $nombre = trim($datos['nombre'] ?? '');
        $descripcion = trim($datos['descripcion'] ?? '');

        if ($nombre === '') {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'Escribe el nombre de la categoría.'
            ]);
        }

        if (mb_strlen($nombre) > 80 || mb_strlen($descripcion) > 255) {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El nombre admite 80 caracteres y la descripción 255.'
            ]);
        }

        try {
            $resultado = $this->admin->crearCategoria(
                $nombre,
                $descripcion !== '' ? $descripcion : null
            );

            $this->respuesta(201, [
                'exito' => true,
                'mensaje' => 'Categoría creada correctamente.',
                'resultado' => $resultado[0] ?? []
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    public function modificarCategoria($id): void
    {
        if (!$this->idValido($id)) {
            $this->respuesta(400, [
                'exito' => false,
                'mensaje' => 'Identificador de categoría inválido.'
            ]);
        }

        $datos = $this->datos();
        $nombre = trim($datos['nombre'] ?? '');
        $descripcion = trim($datos['descripcion'] ?? '');

        if ($nombre === '') {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El nombre de categoría es obligatorio.'
            ]);
        }

        if (mb_strlen($nombre) > 80 || mb_strlen($descripcion) > 255) {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El nombre admite 80 caracteres y la descripción 255.'
            ]);
        }

        try {
            $this->admin->modificarCategoria(
                (int)$id,
                $nombre,
                $descripcion !== '' ? $descripcion : null
            );

            $this->respuesta(200, [
                'exito' => true,
                'mensaje' => 'Categoría actualizada correctamente.'
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    public function cambiarEstadoCategoria($id): void
    {
        if (!$this->idValido($id)) {
            $this->respuesta(400, [
                'exito' => false,
                'mensaje' => 'Identificador de categoría inválido.'
            ]);
        }

        $datos = $this->datos();
        $activa = $datos['activa'] ?? null;

        if (!in_array($activa, [0, 1, '0', '1'], true)) {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El estado enviado no es válido.'
            ]);
        }

        try {
            $this->admin->cambiarEstadoCategoria((int)$id, (int)$activa);

            $this->respuesta(200, [
                'exito' => true,
                'mensaje' => (int)$activa === 1
                    ? 'Categoría activada.'
                    : 'Categoría desactivada.'
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    // =====================================
    // USUARIOS
    // =====================================

    public function listarUsuarios(): void
    {
        try {
            $this->respuesta(200, [
                'exito' => true,
                'usuarios' => $this->admin->listarUsuarios()
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    public function cambiarBloqueoUsuario($id): void
    {
        if (!$this->idValido($id)) {
            $this->respuesta(400, [
                'exito' => false,
                'mensaje' => 'Identificador de usuario inválido.'
            ]);
        }

        $idActual = (int)($_SESSION['usuario']['id_usuario'] ?? 0);

        if ((int)$id === $idActual) {
            $this->respuesta(403, [
                'exito' => false,
                'mensaje' => 'No puedes bloquear o desbloquear tu propia cuenta.'
            ]);
        }

        $datos = $this->datos();
        $bloqueado = $datos['bloqueado'] ?? null;

        if (!in_array($bloqueado, [0, 1, '0', '1'], true)) {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El estado de bloqueo no es válido.'
            ]);
        }

        try {
            $this->admin->cambiarBloqueoUsuario(
                (int)$id,
                (int)$bloqueado
            );

            $this->respuesta(200, [
                'exito' => true,
                'mensaje' => (int)$bloqueado === 1
                    ? 'Usuario bloqueado correctamente.'
                    : 'Usuario desbloqueado correctamente.'
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }

    public function cambiarEstadoUsuario($id): void
    {
        if (!$this->idValido($id)) {
            $this->respuesta(400, [
                'exito' => false,
                'mensaje' => 'Identificador de usuario inválido.'
            ]);
        }

        $idActual = (int)($_SESSION['usuario']['id_usuario'] ?? 0);

        if ((int)$id === $idActual) {
            $this->respuesta(403, [
                'exito' => false,
                'mensaje' => 'No puedes desactivar tu propia cuenta.'
            ]);
        }

        $datos = $this->datos();
        $activo = $datos['activo'] ?? null;

        if (!in_array($activo, [0, 1, '0', '1'], true)) {
            $this->respuesta(422, [
                'exito' => false,
                'mensaje' => 'El estado de cuenta no es válido.'
            ]);
        }

        try {
            $this->admin->cambiarEstadoUsuario((int)$id, (int)$activo);

            $this->respuesta(200, [
                'exito' => true,
                'mensaje' => (int)$activo === 1
                    ? 'Cuenta activada.'
                    : 'Cuenta desactivada.'
            ]);
        } catch (Throwable $e) {
            $this->errorBD($e);
        }
    }
}