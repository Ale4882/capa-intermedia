
<?php

class Mensaje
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

    public function contactosPermitidos(int $idUsuario): array
    {
        return $this->ejecutar(
            'SP_ContactosMensajes',
            [$idUsuario]
        );
    }

    public function mensajesUsuario(int $idUsuario): array
    {
        return $this->ejecutar(
            'SP_MensajesUsuario',
            [$idUsuario]
        );
    }

    public function enviarMensaje(
        int $idRemitente,
        string $destinatario,
        string $asunto,
        string $texto
    ): array {
        return $this->ejecutar(
            'SP_EnviarMensaje',
            [
                $idRemitente,
                $destinatario,
                $asunto,
                $texto
            ]
        );
    }

    public function marcarLeido(
        int $idMensaje,
        int $idUsuario
    ): array {
        return $this->ejecutar(
            'SP_MarcarMensajeLeido',
            [$idMensaje, $idUsuario]
        );
    }
}
