
<?php

class Compra
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    private function ejecutar(
        string $procedimiento,
        array $parametros = []
    ): array {
        $marcadores = implode(
            ',',
            array_fill(0, count($parametros), '?')
        );

        $stmt = $this->db->prepare(
            "CALL {$procedimiento}({$marcadores})"
        );

        $stmt->execute($parametros);

        $resultado = $stmt->fetchAll(PDO::FETCH_ASSOC);

        while ($stmt->nextRowset()) {
            // Limpiar resultados adicionales.
        }

        $stmt->closeCursor();

        return $resultado;
    }

    public function crearPendiente(
        int $idUsuario,
        int $idCurso,
        ?int $idNivel,
        string $concepto
    ): array {
        return $this->ejecutar(
            'SP_CrearCompraPendiente',
            [$idUsuario, $idCurso, $idNivel, $concepto]
        );
    }

    public function asignarSesion(
        int $idCompra,
        int $idUsuario,
        string $idSesion
    ): array {
        return $this->ejecutar(
            'SP_AsignarSesionStripe',
            [$idCompra, $idUsuario, $idSesion]
        );
    }

    public function consultarCompraStripe(
    int $idCompra,
    int $idUsuario
    ): array {
    return $this->ejecutar(
        'SP_ConsultarCompraStripe',
        [$idCompra, $idUsuario]
    );
    }

    public function confirmarPagada(
        int $idCompra,
        int $idUsuario,
        string $idSesion
    ): array {
        return $this->ejecutar(
            'SP_ConfirmarCompraPagada',
            [$idCompra, $idUsuario, $idSesion]
        );
    }

    
}
