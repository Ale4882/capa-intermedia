<?php

class Profesor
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
            // Consumir resultados adicionales.
        }

        $stmt->closeCursor();

        return $resultado;
    }

    public function resumen(int $idInstructor): array
    {
        $resultado = $this->ejecutar(
            "CALL SP_ResumenProfesor(?)",
            [$idInstructor]
        );

        return $resultado[0] ?? [
            'total_estudiantes' => 0,
            'ingresos_totales' => 0,
            'calificacion_promedio' => 0,
            'total_cursos' => 0
        ];
    }

    public function actividad(int $idInstructor): array
    {
        return $this->ejecutar(
            "CALL SP_ActividadProfesor(?)",
            [$idInstructor]
        );
    }

    public function reportes(int $idInstructor): array
    {
        return $this->ejecutar(
            "CALL SP_ReporteInstructor(?)",
            [$idInstructor]
        );
    }
}