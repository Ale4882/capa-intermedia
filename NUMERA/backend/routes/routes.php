
<?php

require_once __DIR__ . '/../config/Database.php';

require_once __DIR__ . '/../controllers/HealthController.php';
require_once __DIR__ . '/../controllers/AuthController.php';
require_once __DIR__ . '/../controllers/CursoController.php';

require_once __DIR__ . '/../models/Profesor.php';
require_once __DIR__ . '/../controllers/ProfesorController.php';

require_once __DIR__ . '/../models/Curso.php';

require_once __DIR__ . '/../core/Request.php';
require_once __DIR__ . '/../core/Response.php';

require_once __DIR__ . '/../middleware/AuthMiddleware.php';

require_once __DIR__ . '/../models/Nivel.php';
require_once __DIR__ . '/../controllers/NivelController.php';

require_once __DIR__ . '/../models/Inscripcion.php';
require_once __DIR__ . '/../controllers/InscripcionController.php';

require_once __DIR__ . '/../models/Compra.php';
require_once __DIR__ . '/../services/StripeService.php';
require_once __DIR__ . '/../controllers/CompraController.php';

require_once __DIR__ . '/../models/Mensaje.php';
require_once __DIR__ . '/../controllers/MensajeController.php';

require_once __DIR__ . '/../models/Administrador.php';
require_once __DIR__ . '/../controllers/AdministradorController.php';

// ======================================
// CONEXIÓN E INYECCIÓN DE DEPENDENCIAS
// ======================================

$db = Database::conectar();

$healthController = new HealthController();
$authController = new AuthController();

$cursoModel = new Curso($db);
$cursoController = new CursoController($cursoModel);

$profesorModel = new Profesor($db);
$profesorController = new ProfesorController($profesorModel);

$nivelModel = new Nivel($db);
$nivelController = new NivelController($nivelModel);

$inscripcionModel = new Inscripcion($db);
$inscripcionController = new InscripcionController($inscripcionModel);

$compraModel = new Compra($db);
$stripeService = new StripeService();

$mensajeModel = new Mensaje($db);
$mensajeController = new MensajeController($mensajeModel);

$adminModel = new Administrador($db);
$adminController = new AdministradorController($adminModel);

$compraController = new CompraController(
    $compraModel,
    $stripeService
);

// ======================================
// AUXILIAR PARA PROTEGER RUTAS
// ======================================

$proteger = static function (array $roles, callable $accion): callable {
    return static function (...$parametros) use ($roles, $accion): void {
        AuthMiddleware::permitirRoles($roles);

        call_user_func_array($accion, $parametros);
    };
};

// Roles disponibles:
// estudiante
// instructor
// administrador

$rolesAutenticados = [
    'estudiante',
    'instructor',
    'administrador'
];

$rolesGestionCursos = [
    'instructor',
];

// ======================================
// RUTAS PÚBLICAS
// ======================================

$router->get('/health', [$healthController, 'comprobar']);

$router->post('/auth/registro', [$authController, 'registrar']);
$router->post('/auth/login', [$authController, 'iniciarSesion']);

$router->get('/auth/sesion', [$authController, 'consultarSesion']);
$router->post('/auth/logout', [$authController, 'cerrarSesion']);


// ======================================
// CONFIGURACIÓN DE CUENTA
// ======================================

// Actualizar información personal.
$router->put(
    '/estudiante/configuracion/perfil',
    $proteger(['estudiante'], [$authController, 'actualizarPerfil'])
);

// Actualizar correo electrónico.
$router->put(
    '/estudiante/configuracion/correo',
    $proteger(['estudiante'], [$authController, 'actualizarCorreo'])
);

// Cambiar contraseña.
$router->put(
    '/estudiante/configuracion/contrasena',
    $proteger(['estudiante'], [$authController, 'cambiarContrasena'])
);


// ======================================
// RUTAS DE PRUEBA DE AUTENTICACIÓN
// ======================================

// Cualquier usuario con sesión activa
$router->get(
    '/auth/privada',
    $proteger($rolesAutenticados, static function (): void {
        Response::json([
            'exito' => true,
            'mensaje' => 'Acceso autorizado. Tienes una sesión activa.'
        ]);
    })
);

// Exclusiva para administradores
$router->get(
    '/auth/admin',
    $proteger(['administrador'], static function (): void {
        Response::json([
            'exito' => true,
            'mensaje' => 'Acceso autorizado para administrador.'
        ]);
    })
);

// ======================================
// MÓDULO DE CURSOS
// ======================================

// Catálogo público
$router->get('/cursos', [$cursoController, 'catalogo']);

// Detalle público de un curso
$router->get('/cursos/{id}', [$cursoController, 'consultar']);

// Cursos del instructor autenticado
$router->get(
    '/profesor/cursos',
    $proteger(['instructor'], [$cursoController, 'misCursos'])
);

// Crear curso
$router->post(
    '/cursos',
    $proteger($rolesGestionCursos, [$cursoController, 'crear'])
);

// Modificar curso
$router->put(
    '/cursos/{id}',
    $proteger($rolesGestionCursos, [$cursoController, 'modificar'])
);

// Publicar o despublicar curso
$router->patch(
    '/cursos/{id}/estado',
    $proteger($rolesGestionCursos, [$cursoController, 'estado'])
);

// Eliminación lógica del curso
$router->delete(
    '/cursos/{id}',
    $proteger($rolesGestionCursos, [$cursoController, 'eliminar'])
);


// ======================================
// DASHBOARD Y REPORTES DEL PROFESOR
// ======================================

$router->get(
    '/profesor/resumen',
    $proteger(['instructor'], [$profesorController, 'resumen'])
);

$router->get(
    '/profesor/actividad',
    $proteger(['instructor'], [$profesorController, 'actividad'])
);

$router->get(
    '/profesor/reportes',
    $proteger(['instructor'], [$profesorController, 'reportes'])
);

// ======================================
// MÓDULO DE NIVELES
// ======================================

// Consultar niveles de un curso
// Consulta pública de niveles de un curso publicado
$router->get(
    '/cursos/{id}/niveles',
    [$nivelController, 'nivelesPublicosPorCurso']
);

// Consulta administrativa de niveles del instructor
$router->get(
    '/profesor/cursos/{id}/niveles',
    $proteger(
        ['instructor'],
        [$nivelController, 'consultarPorCurso']
    )
);

// Crear nivel
$router->post(
    '/cursos/{id}/niveles',
    $proteger($rolesGestionCursos, [$nivelController, 'crear'])
);

// Modificar nivel
$router->put(
    '/niveles/{id}',
    $proteger($rolesGestionCursos, [$nivelController, 'modificar'])
);

// Activar o desactivar nivel
$router->patch(
    '/niveles/{id}/estado',
    $proteger($rolesGestionCursos, [$nivelController, 'estado'])
);

// ======================================
// MÓDULO DE CONTENIDOS
// ======================================

// Consultar contenidos desde el módulo de gestión.
// Los estudiantes utilizan la ruta protegida de abajo.
$router->get(
    '/niveles/{id}/contenidos',
    $proteger($rolesGestionCursos, [$nivelController, 'consultarContenidos'])
);

// Agregar contenido
$router->post(
    '/niveles/{id}/contenidos',
    $proteger($rolesGestionCursos, [$nivelController, 'crearContenido'])
);

// Modificar contenido
$router->put(
    '/contenidos/{id}',
    $proteger($rolesGestionCursos, [$nivelController, 'modificarContenido'])
);

// Eliminar contenido
$router->delete(
    '/contenidos/{id}',
    $proteger($rolesGestionCursos, [$nivelController, 'eliminarContenido'])
);

// ======================================
// INSCRIPCIONES Y ACCESO DE ESTUDIANTES
// ======================================

// Cursos inscritos
$router->get(
    '/estudiante/cursos',
    $proteger(['estudiante'], [$inscripcionController, 'misCursos'])
);


// Consultar Kardex y estadísticas del estudiante
$router->get(
    '/estudiante/kardex',
    $proteger(['estudiante'], [$inscripcionController, 'kardex'])
);


// Inscribirse a un curso
$router->post(
    '/estudiante/cursos/{id}/inscripcion',
    $proteger(['estudiante'], [$inscripcionController, 'inscribirCurso'])
);

// Inscribirse a un nivel
$router->post(
    '/estudiante/niveles/{id}/inscripcion',
    $proteger(['estudiante'], [$inscripcionController, 'inscribirNivel'])
);

// Validar acceso a un nivel
$router->get(
    '/estudiante/niveles/{id}/acceso',
    $proteger(['estudiante'], [$inscripcionController, 'validarAcceso'])
);

// Consultar contenidos disponibles para el estudiante
$router->get(
    '/estudiante/niveles/{id}/contenidos',
    $proteger(['estudiante'], [$inscripcionController, 'contenidos'])
);

// Marcar un contenido como completado
$router->post(
    '/estudiante/contenidos/{id}/completado',
    $proteger(['estudiante'], [$inscripcionController, 'marcarContenidoCompletado'])
);

// Actualizar progreso
$router->patch(
    '/estudiante/niveles/{id}/progreso',
    $proteger(['estudiante'], [$inscripcionController, 'actualizarProgreso'])
);

// Consultar progreso de un curso
$router->get(
    '/estudiante/cursos/{id}/progreso',
    $proteger(['estudiante'], [$inscripcionController, 'progresoCurso'])
);

// ======================================
// MÓDULO DE DIPLOMAS
// ======================================

// Consultar si el estudiante tiene un diploma del curso.
$router->get(
    '/estudiante/cursos/{id}/diploma',
    $proteger(
        ['estudiante'],
        [$inscripcionController, 'consultarDiploma']
    )
);

// Generar el diploma del curso completado.
$router->post(
    '/estudiante/cursos/{id}/diploma',
    $proteger(
        ['estudiante'],
        [$inscripcionController, 'generarDiploma']
    )
);

// Descargar el diploma en PDF.
$router->get(
    '/estudiante/cursos/{id}/diploma/descargar',
    $proteger(
        ['estudiante'],
        [$inscripcionController, 'descargarDiploma']
    )
);

// ======================================
// MÓDULO DE COMPRAS Y PAGOS CON STRIPE
// ======================================

// Crear una compra pendiente e iniciar Stripe Checkout.
$router->post(
    '/estudiante/compras/checkout',
    $proteger(['estudiante'], [$compraController, 'crearCheckout'])
);

// Confirmar el pago después del regreso desde Stripe.
$router->get(
    '/estudiante/compras/confirmar/{id}',
    $proteger(
        ['estudiante'],
        [$compraController, 'confirmar']
    )
);


// ======================================
// MÓDULO DE MENSAJES
// ======================================

// ------------------------------
// ESTUDIANTE
// ------------------------------

// Consultar contactos permitidos.
$router->get(
    '/estudiante/mensajes/contactos',
    $proteger(
        ['estudiante'],
        [$mensajeController, 'contactos']
    )
);

// Consultar mensajes.
$router->get(
    '/estudiante/mensajes',
    $proteger(
        ['estudiante'],
        [$mensajeController, 'listar']
    )
);

// Enviar mensaje.
$router->post(
    '/estudiante/mensajes',
    $proteger(
        ['estudiante'],
        [$mensajeController, 'enviar']
    )
);

// Marcar mensaje como leído.
$router->patch(
    '/estudiante/mensajes/{id}/leido',
    $proteger(
        ['estudiante'],
        [$mensajeController, 'marcarLeido']
    )
);

// ------------------------------
// INSTRUCTOR
// ------------------------------

// Consultar contactos permitidos.
$router->get(
    '/profesor/mensajes/contactos',
    $proteger(
        ['instructor'],
        [$mensajeController, 'contactos']
    )
);

// Consultar mensajes.
$router->get(
    '/profesor/mensajes',
    $proteger(
        ['instructor'],
        [$mensajeController, 'listar']
    )
);

// Enviar mensaje.
$router->post(
    '/profesor/mensajes',
    $proteger(
        ['instructor'],
        [$mensajeController, 'enviar']
    )
);

// Marcar mensaje como leído.
$router->patch(
    '/profesor/mensajes/{id}/leido',
    $proteger(
        ['instructor'],
        [$mensajeController, 'marcarLeido']
    )
);


// ======================================
// MÓDULO DE ADMINISTRACIÓN
// ======================================

// Dashboard administrativo
$router->get(
    '/admin/resumen',
    $proteger(['administrador'], [$adminController, 'resumen'])
);

// Categorías
$router->get(
    '/admin/categorias',
    $proteger(['administrador'], [$adminController, 'listarCategorias'])
);

$router->post(
    '/admin/categorias',
    $proteger(['administrador'], [$adminController, 'crearCategoria'])
);

$router->put(
    '/admin/categorias/{id}',
    $proteger(['administrador'], [$adminController, 'modificarCategoria'])
);

$router->patch(
    '/admin/categorias/{id}/estado',
    $proteger(['administrador'], [$adminController, 'cambiarEstadoCategoria'])
);

// Usuarios
$router->get(
    '/admin/usuarios',
    $proteger(['administrador'], [$adminController, 'listarUsuarios'])
);

$router->patch(
    '/admin/usuarios/{id}/bloqueo',
    $proteger(['administrador'], [$adminController, 'cambiarBloqueoUsuario'])
);

$router->patch(
    '/admin/usuarios/{id}/estado',
    $proteger(['administrador'], [$adminController, 'cambiarEstadoUsuario'])
);