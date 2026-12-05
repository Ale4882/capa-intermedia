
<?php

class StripeService
{
    private string $secretKey;
    private string $apiUrl = 'https://api.stripe.com/v1';

    public function __construct()
    {
        $rutaEnv = dirname(__DIR__, 2) . '/.env';

        if (!file_exists($rutaEnv)) {
            throw new RuntimeException('No se encontró el archivo .env.');
        }

        $config = parse_ini_file($rutaEnv, false, INI_SCANNER_RAW);

        if ($config === false || empty($config['STRIPE_SECRET_KEY'])) {
            throw new RuntimeException('No está configurada la clave secreta de Stripe.');
        }

        $this->secretKey = trim($config['STRIPE_SECRET_KEY']);
    }

    private function solicitar(
        string $metodo,
        string $endpoint,
        array $datos = []
    ): array {
        if (!function_exists('curl_init')) {
            throw new RuntimeException('La extensión cURL de PHP no está habilitada.');
        }

        $url = $this->apiUrl . $endpoint;

        $curl = curl_init($url);

        $opciones = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST => $metodo,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $this->secretKey,
                'Content-Type: application/x-www-form-urlencoded'
            ],
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 30
        ];

        if ($metodo === 'POST') {
            $opciones[CURLOPT_POSTFIELDS] = http_build_query($datos);
        }

        curl_setopt_array($curl, $opciones);

        $respuesta = curl_exec($curl);
        $codigo = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        $errorCurl = curl_error($curl);

        curl_close($curl);

        if ($respuesta === false) {
            throw new RuntimeException(
                'No se pudo conectar con Stripe: ' . $errorCurl
            );
        }

        $datosRespuesta = json_decode($respuesta, true);

        if (!is_array($datosRespuesta)) {
            throw new RuntimeException('Stripe devolvió una respuesta inválida.');
        }

        if ($codigo < 200 || $codigo >= 300) {
            $mensaje = $datosRespuesta['error']['message']
                ?? 'Stripe rechazó la solicitud.';

            throw new RuntimeException($mensaje);
        }

        return $datosRespuesta;
    }

    public function crearSesion(
        int $idCompra,
        int $idUsuario,
        float $monto
    ): array {
        $montoCentavos = (int) round($monto * 100);

        if ($montoCentavos <= 0) {
            throw new InvalidArgumentException('El monto de compra no es válido.');
        }

        $baseUrl = 'http://localhost:8081/NUMERA/compra.html';

        $datos = [
            'mode' => 'payment',
            'success_url' => $baseUrl
                . '?resultado=exito&compra_id=' . $idCompra
                . '&session_id={CHECKOUT_SESSION_ID}',
            'cancel_url' => $baseUrl
                . '?resultado=cancelado&compra_id=' . $idCompra,
            'client_reference_id' => (string) $idUsuario,

            'metadata[compra_id]' => (string) $idCompra,
            'metadata[id_usuario]' => (string) $idUsuario,

            'line_items[0][quantity]' => 1,
            'line_items[0][price_data][currency]' => 'mxn',
            'line_items[0][price_data][unit_amount]' => $montoCentavos,
            'line_items[0][price_data][product_data][name]' =>
                'Compra de curso NUMERA #' . $idCompra,
            'line_items[0][price_data][product_data][description]' =>
                'Acceso a contenido educativo de NUMERA'
        ];

        return $this->solicitar(
            'POST',
            '/checkout/sessions',
            $datos
        );
    }

    public function consultarSesion(string $idSesion): array
    {
        return $this->solicitar(
            'GET',
            '/checkout/sessions/' . rawurlencode($idSesion)
        );
    }
}
