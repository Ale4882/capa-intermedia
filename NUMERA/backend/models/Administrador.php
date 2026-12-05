<?php

class Administrador
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    private function ejecutar(string $sql, array $datos = []): array
    {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($datos);

        $resultado = $stmt->fetchAll(PDO::FETCH_ASSOC);

        while ($stmt->nextRowset()) {
            // Consumir resultados adicionales del procedimiento.
        }

        $stmt->closeCursor();

        return $resultado;
    }

    public function listarCategorias(): array
    {
        return $this->ejecutar("CALL SP_AdminListarCategorias()");
    }

    public function crearCategoria(string $nombre, ?string $descripcion): array
    {
        return $this->ejecutar(
            "CALL SP_AdminCrearCategoria(?, ?)",
            [$nombre, $descripcion]
        );
    }

    public function modificarCategoria(
        int $id,
        string $nombre,
        ?string $descripcion
    ): array {
        return $this->ejecutar(
            "CALL SP_AdminModificarCategoria(?, ?, ?)",
            [$id, $nombre, $descripcion]
        );
    }

    public function cambiarEstadoCategoria(int $id, int $activa): array
    {
        return $this->ejecutar(
            "CALL SP_AdminCambiarEstadoCategoria(?, ?)",
            [$id, $activa]
        );
    }

    public function listarUsuarios(): array
    {
        return $this->ejecutar("CALL SP_AdminListarUsuarios()");
    }

    public function cambiarBloqueoUsuario(int $id, int $bloqueado): array
    {
        return $this->ejecutar(
            "CALL SP_AdminCambiarBloqueoUsuario(?, ?)",
            [$id, $bloqueado]
        );
    }

    public function cambiarEstadoUsuario(int $id, int $activo): array
    {
        return $this->ejecutar(
            "CALL SP_AdminCambiarEstadoUsuario(?, ?)",
            [$id, $activo]
        );
    }

    public function resumen(): array
    {
        return $this->ejecutar("CALL SP_ReporteAdminResumen()");
    }
}