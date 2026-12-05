
<?php

class CompraController
{
    private Compra $compra;
    private StripeService $stripe;

    public function __construct(
        Compra $compra,
        StripeService $stripe
    ) {
        $this->compra = $compra;
        $this->stripe = $stripe;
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
            Response::json([
                'exito' => false,
                'mensaje' => 'Debes iniciar sesión.'
            ], 401);
        }

        if ($_SESSION['usuario']['rol'] !== 'estudiante') {
            Response::json([
                'exito' => false,
                'mensaje' => 'Esta operación es exclusiva para estudiantes.'
            ], 403);
        }

        return (int) $_SESSION['usuario']['id_usuario'];
    }

    private function manejarError(Throwable $e, string $mensaje): void
    {
        error_log($e->getMessage());

        Response::json([
            'exito' => false,
            'mensaje' => $mensaje
        ], 422);
    }

    public function crearCheckout(): void
    {
        $idUsuario = $this->estudianteActual();

        $datos = Request::json();

        $idCurso = filter_var(
            $datos['id_curso'] ?? null,
            FILTER_VALIDATE_INT
        );

        $concepto = $datos['concepto'] ?? '';
        $idNivel = null;

        if (isset($datos['id_nivel']) && $datos['id_nivel'] !== '') {
            $idNivel = filter_var(
                $datos['id_nivel'],
                FILTER_VALIDATE_INT
            );
        }

        if (!$idCurso || $idCurso < 1) {
            Response::json([
                'exito' => false,
                'mensaje' => 'Debes indicar un curso válido.'
            ], 400);
        }

        if (!in_array($concepto, ['curso_completo', 'nivel'], true)) {
            Response::json([
                'exito' => false,
                'mensaje' => 'El concepto de compra no es válido.'
            ], 400);
        }

        if (
            $concepto === 'nivel' &&
            (!$idNivel || $idNivel < 1)
        ) {
            Response::json([
                'exito' => false,
                'mensaje' => 'Debes indicar un nivel válido.'
            ], 400);
        }

        if ($concepto === 'curso_completo') {
            $idNivel = null;
        }

        try {
            // El precio se obtiene desde la base de datos.
            $resultado = $this->compra->crearPendiente(
                $idUsuario,
                $idCurso,
                $idNivel,
                $concepto
            );

            if (empty($resultado[0]['id_compra'])) {
                throw new RuntimeException(
                    'No se pudo registrar la compra pendiente.'
                );
            }

            $idCompra = (int) $resultado[0]['id_compra'];
            $monto = (float) $resultado[0]['monto'];

            // Crear sesión de pago en Stripe.
            $sesion = $this->stripe->crearSesion(
                $idCompra,
                $idUsuario,
                $monto
            );

            if (empty($sesion['id']) || empty($sesion['url'])) {
                throw new RuntimeException(
                    'Stripe no devolvió una sesión de pago válida.'
                );
            }

            // Asociar la sesión con la compra pendiente.
            $this->compra->asignarSesion(
                $idCompra,
                $idUsuario,
                $sesion['id']
            );

            Response::json([
                'exito' => true,
                'mensaje' => 'Sesión de pago creada.',
                'id_compra' => $idCompra,
                'url_pago' => $sesion['url']
            ], 201);

        } catch (Throwable $e) {
    error_log('[NUMERA CHECKOUT] ' . $e->getMessage());

    $this->manejarError(
        $e,
        'No se pudo iniciar el proceso de pago.'
    );
}
    }

    public function confirmar(int $idCompra): void
    {
        $idUsuario = $this->estudianteActual();

        $idSesion = $_GET['session_id'] ?? '';

        if (
            $idCompra < 1 ||
            !is_string($idSesion) ||
            !preg_match('/^cs_(test|live)_[a-zA-Z0-9_]+$/', $idSesion)
        ) {
            Response::json([
                'exito' => false,
                'mensaje' => 'Los datos de confirmación no son válidos.'
            ], 400);
        }

        try {
            // Consultar directamente a Stripe.
            $sesion = $this->stripe->consultarSesion($idSesion);

            // Consultar la compra original registrada en nuestra base de datos.
$compras = $this->compra->consultarCompraStripe(
    $idCompra,
    $idUsuario
);

if (empty($compras[0])) {
    Response::json([
        'exito' => false,
        'mensaje' => 'No se encontró la compra asociada a tu cuenta.'
    ], 404);
}

$compra = $compras[0];

$montoEsperado = (int) round(
    (float) $compra['monto'] * 100
);

$montoStripe = (int) ($sesion['amount_total'] ?? -1);

if (
    ($sesion['payment_status'] ?? '') !== 'paid' ||
    (int) ($sesion['client_reference_id'] ?? 0) !== $idUsuario ||
    (int) ($sesion['metadata']['id_usuario'] ?? 0) !== $idUsuario ||
    (int) ($sesion['metadata']['compra_id'] ?? 0) !== $idCompra ||
    ($sesion['currency'] ?? '') !== strtolower($compra['moneda']) ||
    $montoStripe !== $montoEsperado ||
    ($compra['referencia_pago'] ?? '') !== $idSesion ||
    ($compra['estado'] ?? '') !== 'pendiente' ||
    !empty($sesion['livemode'])
) {
    Response::json([
        'exito' => false,
        'mensaje' => 'El pago no pudo verificarse. No se otorgó acceso.'
    ], 402);
}

            $resultado = $this->compra->confirmarPagada(
                $idCompra,
                $idUsuario,
                $idSesion
            );

            Response::json([
                'exito' => true,
                'mensaje' => $resultado[0]['mensaje']
                    ?? 'Pago confirmado correctamente. Ya tienes acceso.',
                'compra_id' => $idCompra
            ]);

        } catch (Throwable $e) {
            $this->manejarError(
                $e,
                'No se pudo confirmar el pago. Si ya pagaste, intenta nuevamente.'
            );
        }
    }
}
