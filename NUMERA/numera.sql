-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1:3307
-- Tiempo de generación: 01-12-2026 a las 07:57:42
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `numera`
--

DELIMITER $$
--
-- Procedimientos
--
CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ActualizarIntentosFallidos` (IN `p_id_usuario` INT)   BEGIN
    UPDATE usuarios
    SET
        bloqueado = IF(intentos_fallidos >= 2, 1, bloqueado),
        intentos_fallidos = LEAST(intentos_fallidos + 1, 3)
    WHERE id_usuario = p_id_usuario;

    SELECT
        intentos_fallidos,
        bloqueado
    FROM usuarios
    WHERE id_usuario = p_id_usuario;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ActualizarProgresoNivel` (IN `p_id_usuario` INT, IN `p_id_nivel` INT, IN `p_porcentaje` DECIMAL(5,2))   BEGIN
    DECLARE v_id_curso INT;
    DECLARE v_id_inscripcion INT;
    DECLARE v_existe INT DEFAULT 0;

    IF p_porcentaje < 0 OR p_porcentaje > 100 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El porcentaje debe estar entre 0 y 100.';
    END IF;

    SELECT n.id_curso
    INTO v_id_curso
    FROM niveles n
    INNER JOIN cursos c ON c.id_curso = n.id_curso
    WHERE n.id_nivel = p_id_nivel
      AND n.activo = 1
      AND c.publicado = 1
      AND c.eliminado = 0;

    SELECT id_inscripcion
    INTO v_id_inscripcion
    FROM inscripciones
    WHERE id_usuario = p_id_usuario
      AND id_curso = v_id_curso
      AND estado = 'activa'
      AND (
          tipo_acceso = 'curso_completo'
          OR (
              tipo_acceso = 'nivel'
              AND id_nivel = p_id_nivel
          )
      )
    ORDER BY
        CASE WHEN tipo_acceso = 'curso_completo' THEN 0 ELSE 1 END
    LIMIT 1;

    SELECT COUNT(*)
    INTO v_existe
    FROM progreso_nivel
    WHERE id_inscripcion = v_id_inscripcion
      AND id_nivel = p_id_nivel;

    IF v_existe > 0 THEN
        UPDATE progreso_nivel
        SET porcentaje = p_porcentaje,
            completado = IF(p_porcentaje = 100, 1, 0),
            fecha_ultimo_acceso = NOW(),
            fecha_completado = IF(
                p_porcentaje = 100,
                COALESCE(fecha_completado, NOW()),
                NULL
            )
        WHERE id_inscripcion = v_id_inscripcion
          AND id_nivel = p_id_nivel;
    ELSE
        INSERT INTO progreso_nivel (
            id_inscripcion,
            id_nivel,
            porcentaje,
            completado,
            fecha_ultimo_acceso,
            fecha_completado
        )
        VALUES (
            v_id_inscripcion,
            p_id_nivel,
            p_porcentaje,
            IF(p_porcentaje = 100, 1, 0),
            NOW(),
            IF(p_porcentaje = 100, NOW(), NULL)
        );
    END IF;

    SELECT 1 AS exito,
           'Progreso actualizado correctamente.' AS mensaje;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_AgregarCategoriaCurso` (IN `p_id_curso` INT, IN `p_id_categoria` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM cursos
        WHERE id_curso = p_id_curso
          AND eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso no existe o fue eliminado';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM categorias
        WHERE id_categoria = p_id_categoria
          AND activa = 1
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'La categoría no existe o está inactiva';
    END IF;

    INSERT IGNORE INTO curso_categoria(
        id_curso,
        id_categoria
    )
    VALUES(
        p_id_curso,
        p_id_categoria
    );
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_AsignarSesionStripe` (IN `p_id_compra` INT, IN `p_id_usuario` INT, IN `p_session_id` VARCHAR(150))   BEGIN
    UPDATE compras
    SET referencia_pago = p_session_id
    WHERE id_compra = p_id_compra
      AND id_usuario = p_id_usuario
      AND estado = 'pendiente';

    IF ROW_COUNT() = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'No se pudo asociar la sesión de pago.';
    END IF;

    SELECT 1 AS exito,
           'Sesión de pago asociada.' AS mensaje;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CambiarEstadoCurso` (IN `p_id_curso` INT, IN `p_id_instructor` INT, IN `p_publicado` TINYINT)   BEGIN
    UPDATE cursos
    SET
        publicado = p_publicado,
        fecha_publicacion = CASE
            WHEN p_publicado = 1 THEN NOW()
            ELSE fecha_publicacion
        END,
        fecha_actualizacion = NOW()
    WHERE id_curso = p_id_curso
      AND id_instructor = p_id_instructor
      AND eliminado = 0;

    SELECT ROW_COUNT() AS afectados;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CambiarEstadoNivel` (IN `p_id_nivel` INT, IN `p_id_instructor` INT, IN `p_activo` TINYINT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM niveles n
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE n.id_nivel = p_id_nivel
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El nivel no existe o no pertenece al instructor.';
    END IF;

    IF p_activo NOT IN (0, 1) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El estado del nivel no es válido.';
    END IF;

    UPDATE niveles
    SET activo = p_activo
    WHERE id_nivel = p_id_nivel;

    SELECT 1 AS exito;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CatalogoCursos` ()   BEGIN
    SELECT
        c.id_curso,
        c.id_instructor,
        c.titulo,
        c.descripcion,
        c.imagen,
        c.precio,
        c.precio_por_nivel,
        c.fecha_publicacion,
        u.nombre_completo AS instructor
    FROM cursos c
    INNER JOIN usuarios u
        ON u.id_usuario = c.id_instructor
    WHERE c.publicado = 1
      AND c.eliminado = 0
      AND u.activo = 1
      AND u.bloqueado = 0
    ORDER BY c.fecha_publicacion DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CategoriasDeCurso` (IN `p_id_curso` INT)   BEGIN
    SELECT
        cat.id_categoria,
        cat.nombre,
        cat.descripcion
    FROM curso_categoria cc
    INNER JOIN categorias cat
        ON cat.id_categoria = cc.id_categoria
    WHERE cc.id_curso = p_id_curso
      AND cat.activa = 1
    ORDER BY cat.nombre;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ConfirmarCompraPagada` (IN `p_id_compra` INT, IN `p_id_usuario` INT, IN `p_session_id` VARCHAR(150))   BEGIN
    DECLARE v_id_curso INT;
    DECLARE v_id_nivel INT;
    DECLARE v_concepto VARCHAR(30);
    DECLARE v_estado VARCHAR(30);
    DECLARE v_referencia VARCHAR(150);
    DECLARE v_existe INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT COUNT(*)
    INTO v_existe
    FROM compras
    WHERE id_compra = p_id_compra
      AND id_usuario = p_id_usuario;

    IF v_existe = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'La compra no existe.';
    END IF;

    SELECT
        id_curso,
        id_nivel,
        concepto,
        estado,
        referencia_pago
    INTO
        v_id_curso,
        v_id_nivel,
        v_concepto,
        v_estado,
        v_referencia
    FROM compras
    WHERE id_compra = p_id_compra
      AND id_usuario = p_id_usuario
    FOR UPDATE;

    IF v_referencia IS NULL OR v_referencia <> p_session_id THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'La sesión de pago no coincide.';
    END IF;

    IF v_estado = 'pagada' THEN
        COMMIT;

        SELECT 1 AS exito,
               'La compra ya estaba confirmada.' AS mensaje;

    ELSE

        IF v_estado <> 'pendiente' THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La compra no está pendiente.';
        END IF;

        UPDATE compras
        SET estado = 'pagada'
        WHERE id_compra = p_id_compra;

        IF v_concepto = 'curso_completo' THEN

            SELECT COUNT(*)
            INTO v_existe
            FROM inscripciones
            WHERE id_usuario = p_id_usuario
              AND id_curso = v_id_curso
              AND tipo_acceso = 'curso_completo'
              AND estado = 'activa';

            IF v_existe = 0 THEN

                UPDATE inscripciones
                SET estado = 'activa',
                    ultimo_acceso = NOW()
                WHERE id_usuario = p_id_usuario
                  AND id_curso = v_id_curso
                  AND tipo_acceso = 'curso_completo'
                  AND estado = 'cancelada';

                IF ROW_COUNT() = 0 THEN
                    INSERT INTO inscripciones (
                        id_usuario,
                        id_curso,
                        tipo_acceso,
                        id_nivel,
                        fecha_inscripcion,
                        estado,
                        ultimo_acceso
                    )
                    VALUES (
                        p_id_usuario,
                        v_id_curso,
                        'curso_completo',
                        NULL,
                        NOW(),
                        'activa',
                        NOW()
                    );
                END IF;

            END IF;

        ELSE

            SELECT COUNT(*)
            INTO v_existe
            FROM inscripciones
            WHERE id_usuario = p_id_usuario
              AND id_curso = v_id_curso
              AND id_nivel = v_id_nivel
              AND tipo_acceso = 'nivel'
              AND estado = 'activa';

            IF v_existe = 0 THEN

                UPDATE inscripciones
                SET estado = 'activa',
                    ultimo_acceso = NOW()
                WHERE id_usuario = p_id_usuario
                  AND id_curso = v_id_curso
                  AND id_nivel = v_id_nivel
                  AND tipo_acceso = 'nivel'
                  AND estado = 'cancelada';

                IF ROW_COUNT() = 0 THEN
                    INSERT INTO inscripciones (
                        id_usuario,
                        id_curso,
                        tipo_acceso,
                        id_nivel,
                        fecha_inscripcion,
                        estado,
                        ultimo_acceso
                    )
                    VALUES (
                        p_id_usuario,
                        v_id_curso,
                        'nivel',
                        v_id_nivel,
                        NOW(),
                        'activa',
                        NOW()
                    );
                END IF;

            END IF;

        END IF;

        COMMIT;

        SELECT 1 AS exito,
               'Pago confirmado e inscripción realizada.' AS mensaje;

    END IF;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ConsultarCompraStripe` (IN `p_id_compra` INT, IN `p_id_usuario` INT)   BEGIN
    SELECT
        id_compra,
        monto,
        moneda,
        estado,
        referencia_pago
    FROM compras
    WHERE id_compra = p_id_compra
      AND id_usuario = p_id_usuario
    LIMIT 1;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ConsultarCurso` (IN `p_id_curso` INT)   BEGIN
    SELECT
        c.id_curso,
        c.id_instructor,
        c.titulo,
        c.descripcion,
        c.imagen,
        c.precio,
        c.precio_por_nivel,
        c.publicado,
        c.eliminado,
        c.fecha_publicacion,
        c.fecha_creacion,
        c.fecha_actualizacion,
        u.nombre_completo AS instructor
    FROM cursos c
    INNER JOIN usuarios u
        ON u.id_usuario = c.id_instructor
    WHERE c.id_curso = p_id_curso
      AND c.eliminado = 0;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ConsultarProgresoCurso` (IN `p_id_usuario` INT, IN `p_id_curso` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM inscripciones
        WHERE id_usuario = p_id_usuario
          AND id_curso = p_id_curso
          AND estado = 'activa'
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'No tienes una inscripción activa en este curso.';
    END IF;

    SELECT
        n.id_nivel,
        n.titulo,
        n.orden,
        COALESCE(p.porcentaje, 0) AS porcentaje,
        COALESCE(p.completado, 0) AS completado,
        p.fecha_ultimo_acceso,
        p.fecha_completado
    FROM niveles n
    LEFT JOIN progreso_nivel p
        ON p.id_nivel = n.id_nivel
       AND p.id_inscripcion = (
            SELECT i.id_inscripcion
            FROM inscripciones i
            WHERE i.id_usuario = p_id_usuario
              AND i.id_curso = p_id_curso
              AND i.estado = 'activa'
              AND (
                  i.tipo_acceso = 'curso_completo'
                  OR (
                      i.tipo_acceso = 'nivel'
                      AND i.id_nivel = n.id_nivel
                  )
              )
            ORDER BY
                CASE WHEN i.tipo_acceso = 'curso_completo' THEN 0 ELSE 1 END
            LIMIT 1
       )
    WHERE n.id_curso = p_id_curso
      AND n.activo = 1
      AND (
          EXISTS (
              SELECT 1
              FROM inscripciones i
              WHERE i.id_usuario = p_id_usuario
                AND i.id_curso = p_id_curso
                AND i.tipo_acceso = 'curso_completo'
                AND i.estado = 'activa'
          )
          OR EXISTS (
              SELECT 1
              FROM inscripciones i
              WHERE i.id_usuario = p_id_usuario
                AND i.id_curso = p_id_curso
                AND i.tipo_acceso = 'nivel'
                AND i.id_nivel = n.id_nivel
                AND i.estado = 'activa'
          )
      )
    ORDER BY n.orden;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ConsultarUsuarioSesion` (IN `p_id_usuario` INT)   BEGIN
    SELECT
        id_usuario,
        nombre_completo,
        nombre_usuario,
        correo,
        genero,
        fecha_nacimiento,
        foto_perfil,
        rol,
        activo,
        bloqueado,
        fecha_registro
    FROM usuarios
    WHERE id_usuario = p_id_usuario
    LIMIT 1;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ContenidosNivel` (IN `p_id_nivel` INT, IN `p_id_instructor` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM niveles n
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE n.id_nivel = p_id_nivel
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El nivel no existe o no pertenece al instructor.';
    END IF;

    SELECT
        id_contenido,
        id_nivel,
        tipo,
        titulo,
        descripcion,
        ruta_archivo,
        url_externa,
        texto_contenido,
        orden,
        fecha_creacion
    FROM contenido_nivel
    WHERE id_nivel = p_id_nivel
    ORDER BY orden ASC, id_contenido ASC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ContenidosNivelEstudiante` (IN `p_id_usuario` INT, IN `p_id_nivel` INT)   BEGIN
    DECLARE v_acceso INT DEFAULT 0;

    SELECT COUNT(*)
    INTO v_acceso
    FROM niveles n
    INNER JOIN cursos c ON c.id_curso = n.id_curso
    WHERE n.id_nivel = p_id_nivel
      AND n.activo = 1
      AND c.publicado = 1
      AND c.eliminado = 0
      AND EXISTS (
          SELECT 1
          FROM inscripciones i
          WHERE i.id_usuario = p_id_usuario
            AND i.id_curso = n.id_curso
            AND i.estado = 'activa'
            AND (
                i.tipo_acceso = 'curso_completo'
                OR (
                    i.tipo_acceso = 'nivel'
                    AND i.id_nivel = n.id_nivel
                )
            )
      );

    IF v_acceso = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'No tienes acceso a este nivel.';
    END IF;

    UPDATE inscripciones i
    INNER JOIN niveles n ON n.id_curso = i.id_curso
    SET i.ultimo_acceso = NOW()
    WHERE n.id_nivel = p_id_nivel
      AND i.id_usuario = p_id_usuario
      AND i.estado = 'activa'
      AND (
          i.tipo_acceso = 'curso_completo'
          OR (i.tipo_acceso = 'nivel' AND i.id_nivel = p_id_nivel)
      );

    SELECT
        id_contenido,
        id_nivel,
        tipo,
        titulo,
        descripcion,
        ruta_archivo,
        url_externa,
        texto_contenido,
        orden,
        fecha_creacion
    FROM contenido_nivel
    WHERE id_nivel = p_id_nivel
    ORDER BY orden;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CrearCompraPendiente` (IN `p_id_usuario` INT, IN `p_id_curso` INT, IN `p_id_nivel` INT, IN `p_concepto` VARCHAR(30))   BEGIN
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_por_nivel TINYINT;
    DECLARE v_disponible INT DEFAULT 0;
    DECLARE v_id_compra INT;

    IF p_concepto NOT IN ('curso_completo', 'nivel') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Concepto de compra inválido.';
    END IF;

    IF p_concepto = 'curso_completo' THEN

        SELECT COUNT(*)
        INTO v_disponible
        FROM cursos
        WHERE id_curso = p_id_curso
          AND publicado = 1
          AND eliminado = 0;

        IF v_disponible = 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El curso no está disponible.';
        END IF;

        SELECT precio, precio_por_nivel
        INTO v_precio, v_por_nivel
        FROM cursos
        WHERE id_curso = p_id_curso;

        IF v_por_nivel = 1 OR v_precio <= 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Este curso no admite compra completa o es gratuito.';
        END IF;

        IF p_id_nivel IS NOT NULL THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Una compra completa no debe incluir un nivel.';
        END IF;

        SELECT COUNT(*)
        INTO v_disponible
        FROM inscripciones
        WHERE id_usuario = p_id_usuario
          AND id_curso = p_id_curso
          AND tipo_acceso = 'curso_completo'
          AND estado = 'activa';

        IF v_disponible > 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Ya tienes acceso al curso.';
        END IF;

    ELSE

        IF p_id_nivel IS NULL THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Debes indicar el nivel.';
        END IF;

        SELECT COUNT(*)
        INTO v_disponible
        FROM niveles n
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE n.id_nivel = p_id_nivel
          AND n.id_curso = p_id_curso
          AND n.activo = 1
          AND c.publicado = 1
          AND c.eliminado = 0
          AND c.precio_por_nivel = 1;

        IF v_disponible = 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El nivel no está disponible para compra.';
        END IF;

        SELECT n.precio
        INTO v_precio
        FROM niveles n
        WHERE n.id_nivel = p_id_nivel;

        IF v_precio <= 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Este nivel es gratuito.';
        END IF;

        SELECT COUNT(*)
        INTO v_disponible
        FROM inscripciones
        WHERE id_usuario = p_id_usuario
          AND id_curso = p_id_curso
          AND tipo_acceso = 'curso_completo'
          AND estado = 'activa';

        IF v_disponible > 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Ya tienes acceso al curso completo.';
        END IF;

        SELECT COUNT(*)
        INTO v_disponible
        FROM inscripciones
        WHERE id_usuario = p_id_usuario
          AND id_curso = p_id_curso
          AND id_nivel = p_id_nivel
          AND tipo_acceso = 'nivel'
          AND estado = 'activa';

        IF v_disponible > 0 THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Ya estás inscrito en este nivel.';
        END IF;

    END IF;

    INSERT INTO compras (
        id_usuario,
        id_curso,
        id_nivel,
        concepto,
        monto,
        moneda,
        metodo_pago,
        estado
    )
    VALUES (
        p_id_usuario,
        p_id_curso,
        p_id_nivel,
        p_concepto,
        v_precio,
        'MXN',
        'tarjeta',
        'pendiente'
    );

    SET v_id_compra = LAST_INSERT_ID();

    SELECT
        v_id_compra AS id_compra,
        v_precio AS monto,
        'MXN' AS moneda,
        'pendiente' AS estado;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CrearContenidoNivel` (IN `p_id_nivel` INT, IN `p_id_instructor` INT, IN `p_tipo` VARCHAR(20), IN `p_titulo` VARCHAR(150), IN `p_descripcion` TEXT, IN `p_ruta_archivo` VARCHAR(255), IN `p_url_externa` VARCHAR(500), IN `p_texto_contenido` LONGTEXT, IN `p_orden` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM niveles n
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE n.id_nivel = p_id_nivel
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El nivel no existe o no pertenece al instructor.';
    END IF;

    IF p_tipo NOT IN ('video', 'texto', 'pdf', 'imagen', 'enlace') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El tipo de contenido no es válido.';
    END IF;

    IF TRIM(p_titulo) = '' OR p_orden <= 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El título o el orden del contenido no son válidos.';
    END IF;

    INSERT INTO contenido_nivel (
        id_nivel,
        tipo,
        titulo,
        descripcion,
        ruta_archivo,
        url_externa,
        texto_contenido,
        orden
    )
    VALUES (
        p_id_nivel,
        p_tipo,
        p_titulo,
        p_descripcion,
        p_ruta_archivo,
        p_url_externa,
        p_texto_contenido,
        p_orden
    );

    SELECT LAST_INSERT_ID() AS id_contenido;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CrearCurso` (IN `p_id_instructor` INT, IN `p_titulo` VARCHAR(255), IN `p_descripcion` TEXT, IN `p_imagen` VARCHAR(255), IN `p_precio` DECIMAL(10,2), IN `p_precio_por_nivel` TINYINT)   BEGIN
    INSERT INTO cursos(
        id_instructor,
        titulo,
        descripcion,
        imagen,
        precio,
        precio_por_nivel,
        publicado,
        eliminado,
        fecha_creacion,
        fecha_actualizacion
    )
    VALUES(
        p_id_instructor,
        p_titulo,
        p_descripcion,
        p_imagen,
        p_precio,
        p_precio_por_nivel,
        0,
        0,
        NOW(),
        NOW()
    );

    SELECT LAST_INSERT_ID() AS id_curso;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CrearNivel` (IN `p_id_curso` INT, IN `p_id_instructor` INT, IN `p_titulo` VARCHAR(150), IN `p_descripcion` TEXT, IN `p_orden` INT, IN `p_precio` DECIMAL(10,2))   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM cursos
        WHERE id_curso = p_id_curso
          AND id_instructor = p_id_instructor
          AND eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso no existe o no pertenece al instructor.';
    END IF;

    IF TRIM(p_titulo) = '' OR p_orden <= 0 OR p_precio < 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Los datos del nivel no son válidos.';
    END IF;

    INSERT INTO niveles (
        id_curso,
        titulo,
        descripcion,
        orden,
        precio,
        activo
    )
    VALUES (
        p_id_curso,
        p_titulo,
        p_descripcion,
        p_orden,
        p_precio,
        1
    );

    SELECT LAST_INSERT_ID() AS id_nivel;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CursosInstructor` (IN `p_id_instructor` INT)   BEGIN
    SELECT
        id_curso,
        id_instructor,
        titulo,
        descripcion,
        imagen,
        precio,
        precio_por_nivel,
        publicado,
        eliminado,
        fecha_creacion,
        fecha_actualizacion
    FROM cursos
    WHERE id_instructor = p_id_instructor
      AND eliminado = 0
    ORDER BY fecha_creacion DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_CursosPorCategoria` (IN `p_id_categoria` INT)   BEGIN
    SELECT
        c.id_curso,
        c.titulo,
        c.descripcion,
        c.imagen,
        c.precio,
        c.precio_por_nivel,
        u.nombre_completo AS instructor,
        cat.nombre AS categoria
    FROM cursos c
    INNER JOIN curso_categoria cc
        ON cc.id_curso = c.id_curso
    INNER JOIN categorias cat
        ON cat.id_categoria = cc.id_categoria
    INNER JOIN usuarios u
        ON u.id_usuario = c.id_instructor
    WHERE cc.id_categoria = p_id_categoria
      AND c.publicado = 1
      AND c.eliminado = 0
      AND cat.activa = 1
      AND u.activo = 1
      AND u.bloqueado = 0
    ORDER BY c.fecha_publicacion DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_EliminarContenidoNivel` (IN `p_id_contenido` INT, IN `p_id_instructor` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM contenido_nivel cn
        INNER JOIN niveles n ON n.id_nivel = cn.id_nivel
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE cn.id_contenido = p_id_contenido
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El contenido no existe o no pertenece al instructor.';
    END IF;

    DELETE FROM contenido_nivel
    WHERE id_contenido = p_id_contenido;

    SELECT 1 AS exito;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_EliminarCurso` (IN `p_id_curso` INT, IN `p_id_instructor` INT)   BEGIN
    UPDATE cursos
    SET
        eliminado = 1,
        publicado = 0,
        fecha_actualizacion = NOW()
    WHERE id_curso = p_id_curso
      AND id_instructor = p_id_instructor
      AND eliminado = 0;

    SELECT ROW_COUNT() AS afectados;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_InscribirCursoGratis` (IN `p_id_usuario` INT, IN `p_id_curso` INT)   BEGIN
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_precio_por_nivel TINYINT;
    DECLARE v_existe INT DEFAULT 0;

    SELECT COUNT(*)
    INTO v_existe
    FROM cursos
    WHERE id_curso = p_id_curso
      AND publicado = 1
      AND eliminado = 0;

    IF v_existe = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso no existe o no está disponible.';
    END IF;

    SELECT precio, precio_por_nivel
    INTO v_precio, v_precio_por_nivel
    FROM cursos
    WHERE id_curso = p_id_curso;

    IF v_precio > 0 OR v_precio_por_nivel = 1 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso requiere una compra para inscribirse.';
    END IF;

    SELECT COUNT(*)
    INTO v_existe
    FROM inscripciones
    WHERE id_usuario = p_id_usuario
      AND id_curso = p_id_curso
      AND tipo_acceso = 'curso_completo'
      AND estado = 'activa';

    IF v_existe > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Ya estás inscrito en este curso.';
    END IF;

    UPDATE inscripciones
    SET estado = 'activa',
        ultimo_acceso = NOW()
    WHERE id_usuario = p_id_usuario
      AND id_curso = p_id_curso
      AND tipo_acceso = 'curso_completo'
      AND estado = 'cancelada';

    IF ROW_COUNT() = 0 THEN
        INSERT INTO inscripciones (
            id_usuario,
            id_curso,
            tipo_acceso,
            id_nivel,
            fecha_inscripcion,
            estado,
            ultimo_acceso
        )
        VALUES (
            p_id_usuario,
            p_id_curso,
            'curso_completo',
            NULL,
            NOW(),
            'activa',
            NOW()
        );
    END IF;

    SELECT 1 AS exito,
           'Inscripción al curso realizada correctamente.' AS mensaje;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_InscribirNivelGratis` (IN `p_id_usuario` INT, IN `p_id_nivel` INT)   BEGIN
    DECLARE v_id_curso INT;
    DECLARE v_precio DECIMAL(10,2);
    DECLARE v_precio_por_nivel TINYINT;
    DECLARE v_existe INT DEFAULT 0;

    SELECT COUNT(*)
    INTO v_existe
    FROM niveles n
    INNER JOIN cursos c ON c.id_curso = n.id_curso
    WHERE n.id_nivel = p_id_nivel
      AND n.activo = 1
      AND c.publicado = 1
      AND c.eliminado = 0;

    IF v_existe = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El nivel no está disponible.';
    END IF;

    SELECT n.id_curso, n.precio, c.precio_por_nivel
    INTO v_id_curso, v_precio, v_precio_por_nivel
    FROM niveles n
    INNER JOIN cursos c ON c.id_curso = n.id_curso
    WHERE n.id_nivel = p_id_nivel;

    IF v_precio_por_nivel = 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Este curso requiere inscripción completa.';
    END IF;

    IF v_precio > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Este nivel requiere una compra.';
    END IF;

    SELECT COUNT(*)
    INTO v_existe
    FROM inscripciones
    WHERE id_usuario = p_id_usuario
      AND id_curso = v_id_curso
      AND tipo_acceso = 'curso_completo'
      AND estado = 'activa';

    IF v_existe > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Ya tienes acceso al curso completo.';
    END IF;

    SELECT COUNT(*)
    INTO v_existe
    FROM inscripciones
    WHERE id_usuario = p_id_usuario
      AND id_curso = v_id_curso
      AND id_nivel = p_id_nivel
      AND tipo_acceso = 'nivel'
      AND estado = 'activa';

    IF v_existe > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Ya estás inscrito en este nivel.';
    END IF;

    UPDATE inscripciones
    SET estado = 'activa',
        ultimo_acceso = NOW()
    WHERE id_usuario = p_id_usuario
      AND id_curso = v_id_curso
      AND id_nivel = p_id_nivel
      AND tipo_acceso = 'nivel'
      AND estado = 'cancelada';

    IF ROW_COUNT() = 0 THEN
        INSERT INTO inscripciones (
            id_usuario,
            id_curso,
            tipo_acceso,
            id_nivel,
            fecha_inscripcion,
            estado,
            ultimo_acceso
        )
        VALUES (
            p_id_usuario,
            v_id_curso,
            'nivel',
            p_id_nivel,
            NOW(),
            'activa',
            NOW()
        );
    END IF;

    SELECT 1 AS exito,
           'Inscripción al nivel realizada correctamente.' AS mensaje;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_LimpiarCategoriasCurso` (IN `p_id_curso` INT)   BEGIN
    DELETE FROM curso_categoria
    WHERE id_curso = p_id_curso;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_MisCursosInscritos` (IN `p_id_usuario` INT)   BEGIN
    SELECT
        i.id_inscripcion,
        i.id_curso,
        c.titulo,
        c.descripcion,
        c.imagen,
        i.tipo_acceso,
        i.id_nivel,
        i.fecha_inscripcion,
        i.estado,
        i.ultimo_acceso
    FROM inscripciones i
    INNER JOIN cursos c ON c.id_curso = i.id_curso
    WHERE i.id_usuario = p_id_usuario
      AND i.estado = 'activa'
    ORDER BY i.fecha_inscripcion DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ModificarContenidoNivel` (IN `p_id_contenido` INT, IN `p_id_instructor` INT, IN `p_tipo` VARCHAR(20), IN `p_titulo` VARCHAR(150), IN `p_descripcion` TEXT, IN `p_ruta_archivo` VARCHAR(255), IN `p_url_externa` VARCHAR(500), IN `p_texto_contenido` LONGTEXT, IN `p_orden` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM contenido_nivel cn
        INNER JOIN niveles n ON n.id_nivel = cn.id_nivel
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE cn.id_contenido = p_id_contenido
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El contenido no existe o no pertenece al instructor.';
    END IF;

    IF p_tipo NOT IN ('video', 'texto', 'pdf', 'imagen', 'enlace') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El tipo de contenido no es válido.';
    END IF;

    IF TRIM(p_titulo) = '' OR p_orden <= 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El título o el orden del contenido no son válidos.';
    END IF;

    UPDATE contenido_nivel
    SET
        tipo = p_tipo,
        titulo = p_titulo,
        descripcion = p_descripcion,
        ruta_archivo = p_ruta_archivo,
        url_externa = p_url_externa,
        texto_contenido = p_texto_contenido,
        orden = p_orden
    WHERE id_contenido = p_id_contenido;

    SELECT 1 AS exito;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ModificarCurso` (IN `p_id_curso` INT, IN `p_id_instructor` INT, IN `p_titulo` VARCHAR(255), IN `p_descripcion` TEXT, IN `p_imagen` VARCHAR(255), IN `p_precio` DECIMAL(10,2), IN `p_precio_por_nivel` TINYINT)   BEGIN
    UPDATE cursos
    SET
        titulo = p_titulo,
        descripcion = p_descripcion,
        imagen = p_imagen,
        precio = p_precio,
        precio_por_nivel = p_precio_por_nivel,
        fecha_actualizacion = NOW()
    WHERE id_curso = p_id_curso
      AND id_instructor = p_id_instructor
      AND eliminado = 0;

    SELECT ROW_COUNT() AS afectados;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ModificarNivel` (IN `p_id_nivel` INT, IN `p_id_instructor` INT, IN `p_titulo` VARCHAR(150), IN `p_descripcion` TEXT, IN `p_orden` INT, IN `p_precio` DECIMAL(10,2))   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM niveles n
        INNER JOIN cursos c ON c.id_curso = n.id_curso
        WHERE n.id_nivel = p_id_nivel
          AND c.id_instructor = p_id_instructor
          AND c.eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El nivel no existe o no pertenece al instructor.';
    END IF;

    IF TRIM(p_titulo) = '' OR p_orden <= 0 OR p_precio < 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Los datos del nivel no son válidos.';
    END IF;

    UPDATE niveles
    SET
        titulo = p_titulo,
        descripcion = p_descripcion,
        orden = p_orden,
        precio = p_precio
    WHERE id_nivel = p_id_nivel;

    SELECT 1 AS exito;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_NivelesCurso` (IN `p_id_curso` INT, IN `p_id_instructor` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM cursos
        WHERE id_curso = p_id_curso
          AND id_instructor = p_id_instructor
          AND eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso no existe o no pertenece al instructor.';
    END IF;

    SELECT
        id_nivel,
        id_curso,
        titulo,
        descripcion,
        orden,
        precio,
        activo
    FROM niveles
    WHERE id_curso = p_id_curso
    ORDER BY orden ASC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_NivelesCursoPublico` (IN `p_id_curso` INT)   BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM cursos
        WHERE id_curso = p_id_curso
          AND publicado = 1
          AND eliminado = 0
    ) THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'El curso no existe o no está publicado.';
    END IF;

    SELECT
        id_nivel,
        id_curso,
        titulo,
        descripcion,
        orden,
        precio,
        activo
    FROM niveles
    WHERE id_curso = p_id_curso
      AND activo = 1
    ORDER BY orden ASC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ObtenerUsuarioLogin` (IN `p_identificador` VARCHAR(120))   BEGIN
    SELECT
        id_usuario,
        nombre_completo,
        nombre_usuario,
        correo,
        contrasena,
        rol,
        activo,
        bloqueado,
        intentos_fallidos
    FROM usuarios
    WHERE correo = p_identificador
       OR nombre_usuario = p_identificador
    LIMIT 1;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_RegistrarUsuario` (IN `p_nombre_completo` VARCHAR(120), IN `p_nombre_usuario` VARCHAR(40), IN `p_correo` VARCHAR(120), IN `p_contrasena_hash` VARCHAR(255), IN `p_genero` VARCHAR(30), IN `p_fecha_nacimiento` DATE, IN `p_rol` VARCHAR(20))   BEGIN
    IF p_rol NOT IN ('estudiante', 'instructor') THEN

        SELECT 0 AS exito, 'rol' AS campo,
        'El rol solicitado no está permitido.' AS mensaje;

    ELSEIF EXISTS (
        SELECT 1 FROM usuarios
        WHERE nombre_usuario = p_nombre_usuario
    ) THEN

        SELECT 0 AS exito, 'nombre_usuario' AS campo,
        'El nombre de usuario ya está registrado.' AS mensaje;

    ELSEIF EXISTS (
        SELECT 1 FROM usuarios
        WHERE correo = p_correo
    ) THEN

        SELECT 0 AS exito, 'correo' AS campo,
        'El correo electrónico ya está registrado.' AS mensaje;

    ELSE

        INSERT INTO usuarios (
            nombre_completo,
            nombre_usuario,
            correo,
            contrasena,
            genero,
            fecha_nacimiento,
            rol
        )
        VALUES (
            p_nombre_completo,
            p_nombre_usuario,
            p_correo,
            p_contrasena_hash,
            COALESCE(
                NULLIF(p_genero, ''),
                'prefiero_no_especificarlo'
            ),
            p_fecha_nacimiento,
            p_rol
        );

        SELECT
            1 AS exito,
            LAST_INSERT_ID() AS id_usuario,
            'Usuario registrado correctamente.' AS mensaje;

    END IF;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ReiniciarIntentosLogin` (IN `p_id_usuario` INT)   BEGIN
    UPDATE usuarios
    SET intentos_fallidos = 0
    WHERE id_usuario = p_id_usuario;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `SP_ValidarAccesoNivel` (IN `p_id_usuario` INT, IN `p_id_nivel` INT)   BEGIN
    SELECT
        n.id_nivel,
        n.id_curso,
        n.titulo,
        n.descripcion,
        n.orden,
        CASE
            WHEN EXISTS (
                SELECT 1
                FROM inscripciones i
                WHERE i.id_usuario = p_id_usuario
                  AND i.id_curso = n.id_curso
                  AND i.estado = 'activa'
                  AND (
                      i.tipo_acceso = 'curso_completo'
                      OR (
                          i.tipo_acceso = 'nivel'
                          AND i.id_nivel = n.id_nivel
                      )
                  )
            )
            THEN 1 ELSE 0
        END AS tiene_acceso
    FROM niveles n
    INNER JOIN cursos c ON c.id_curso = n.id_curso
    WHERE n.id_nivel = p_id_nivel
      AND n.activo = 1
      AND c.publicado = 1
      AND c.eliminado = 0;
END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `categorias`
--

CREATE TABLE `categorias` (
  `id_categoria` int(11) NOT NULL,
  `nombre` varchar(80) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `activa` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `categorias`
--

INSERT INTO `categorias` (`id_categoria`, `nombre`, `descripcion`, `activa`, `fecha_creacion`) VALUES
(1, 'Álgebra', 'Cursos de álgebra y temas relacionados', 1, '2026-11-20 19:06:00'),
(2, 'Cálculo', 'Cursos de cálculo diferencial e integral', 1, '2026-11-20 19:06:00'),
(3, 'Trigonometría', 'Cursos de trigonometría', 1, '2026-11-20 19:06:00'),
(4, 'Física', 'Cursos de física y ciencias relacionadas', 1, '2026-11-20 19:06:00');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `compras`
--

CREATE TABLE `compras` (
  `id_compra` int(11) NOT NULL,
  `id_usuario` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `id_nivel` int(11) DEFAULT NULL,
  `concepto` enum('curso_completo','nivel') NOT NULL,
  `monto` decimal(10,2) NOT NULL,
  `moneda` char(3) NOT NULL DEFAULT 'MXN',
  `metodo_pago` enum('tarjeta','paypal','transferencia','simulado') NOT NULL,
  `referencia_pago` varchar(150) DEFAULT NULL,
  `estado` enum('pendiente','pagada','rechazada','reembolsada') NOT NULL DEFAULT 'pendiente',
  `fecha_compra` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `contenido_nivel`
--

CREATE TABLE `contenido_nivel` (
  `id_contenido` int(11) NOT NULL,
  `id_nivel` int(11) NOT NULL,
  `tipo` enum('video','texto','pdf','imagen','enlace') NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `ruta_archivo` varchar(255) DEFAULT NULL,
  `url_externa` varchar(500) DEFAULT NULL,
  `texto_contenido` longtext DEFAULT NULL,
  `orden` int(11) NOT NULL DEFAULT 1,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `contenido_nivel`
--

INSERT INTO `contenido_nivel` (`id_contenido`, `id_nivel`, `tipo`, `titulo`, `descripcion`, `ruta_archivo`, `url_externa`, `texto_contenido`, `orden`, `fecha_creacion`) VALUES
(2, 1, 'video', 'Video introductorio', 'Video de explicación del tema.', NULL, 'https://youtu.be/wVqixmUXA-w?si=oY9HsR9RqpYIgbrt', NULL, 2, '2026-11-21 08:46:41'),
(3, 1, 'pdf', 'Material de ejercicios', 'Documento de ejercicios para practicar.', 'recursos/ejercicios_algebra.pdf', NULL, NULL, 3, '2026-11-21 08:47:32');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cursos`
--

CREATE TABLE `cursos` (
  `id_curso` int(11) NOT NULL,
  `id_instructor` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` text NOT NULL,
  `imagen` varchar(255) DEFAULT NULL,
  `precio` decimal(10,2) NOT NULL DEFAULT 0.00,
  `precio_por_nivel` tinyint(1) NOT NULL DEFAULT 0,
  `publicado` tinyint(1) NOT NULL DEFAULT 0,
  `eliminado` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Eliminación lógica',
  `fecha_publicacion` datetime DEFAULT NULL,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp(),
  `fecha_actualizacion` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `cursos`
--

INSERT INTO `cursos` (`id_curso`, `id_instructor`, `titulo`, `descripcion`, `imagen`, `precio`, `precio_por_nivel`, `publicado`, `eliminado`, `fecha_publicacion`, `fecha_creacion`, `fecha_actualizacion`) VALUES
(1, 2, 'Álgebra Básica - Actualizado', 'Descripción modificada', NULL, 300.00, 0, 0, 1, '2026-11-21 07:47:09', '2026-11-21 07:44:55', '2026-11-21 07:47:59'),
(2, 1, 'Curso de Álgebra de prueba', 'Curso para probar la relación con categorías', NULL, 250.00, 0, 0, 0, NULL, '2026-11-21 07:58:31', '2026-11-21 07:58:31'),
(3, 3, 'Curso de Álgebra Básica - Actualizado', 'Curso introductorio de álgebra con ejercicios y explicaciones.', NULL, 0.00, 0, 1, 0, '2026-11-21 08:19:11', '2026-11-21 08:16:04', '2026-11-21 09:11:44');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `curso_categoria`
--

CREATE TABLE `curso_categoria` (
  `id_curso` int(11) NOT NULL,
  `id_categoria` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `curso_categoria`
--

INSERT INTO `curso_categoria` (`id_curso`, `id_categoria`) VALUES
(2, 1),
(2, 2),
(3, 1),
(3, 2);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `diplomas`
--

CREATE TABLE `diplomas` (
  `id_diploma` int(11) NOT NULL,
  `id_inscripcion` int(11) NOT NULL,
  `fecha_completado` date NOT NULL,
  `nombre_estudiante` varchar(120) NOT NULL,
  `nombre_curso` varchar(150) NOT NULL,
  `nombre_instructor` varchar(120) NOT NULL,
  `codigo_certificado` varchar(50) NOT NULL,
  `ruta_archivo` varchar(255) DEFAULT NULL,
  `fecha_generacion` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `inscripciones`
--

CREATE TABLE `inscripciones` (
  `id_inscripcion` int(11) NOT NULL,
  `id_usuario` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `tipo_acceso` enum('curso_completo','nivel') NOT NULL DEFAULT 'curso_completo',
  `id_nivel` int(11) DEFAULT NULL,
  `fecha_inscripcion` datetime NOT NULL DEFAULT current_timestamp(),
  `estado` enum('activa','completada','cancelada') NOT NULL DEFAULT 'activa',
  `ultimo_acceso` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `inscripciones`
--

INSERT INTO `inscripciones` (`id_inscripcion`, `id_usuario`, `id_curso`, `tipo_acceso`, `id_nivel`, `fecha_inscripcion`, `estado`, `ultimo_acceso`) VALUES
(1, 5, 3, 'curso_completo', NULL, '2026-11-21 09:16:46', 'activa', '2026-11-21 09:17:35');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `mensajes`
--

CREATE TABLE `mensajes` (
  `id_mensaje` int(11) NOT NULL,
  `id_remitente` int(11) NOT NULL,
  `id_destinatario` int(11) NOT NULL,
  `asunto` varchar(150) DEFAULT NULL,
  `texto` text NOT NULL,
  `leido` tinyint(1) NOT NULL DEFAULT 0,
  `fecha_envio` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `moderacion_opiniones`
--

CREATE TABLE `moderacion_opiniones` (
  `id_moderacion` int(11) NOT NULL,
  `id_opinion` int(11) NOT NULL,
  `id_administrador` int(11) NOT NULL,
  `motivo` varchar(255) NOT NULL,
  `comentario_sustituto` varchar(255) NOT NULL DEFAULT '[Comentario retirado por moderación]',
  `fecha_moderacion` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `niveles`
--

CREATE TABLE `niveles` (
  `id_nivel` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `orden` int(11) NOT NULL,
  `precio` decimal(10,2) NOT NULL DEFAULT 0.00,
  `activo` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `niveles`
--

INSERT INTO `niveles` (`id_nivel`, `id_curso`, `titulo`, `descripcion`, `orden`, `precio`, `activo`) VALUES
(1, 3, 'Nivel 1: Fundamentos', 'Aprende los conceptos fundamentales del curso.', 1, 150.00, 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `opiniones`
--

CREATE TABLE `opiniones` (
  `id_opinion` int(11) NOT NULL,
  `id_usuario` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `calificacion` tinyint(3) UNSIGNED NOT NULL,
  `comentario` text DEFAULT NULL,
  `visible` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp()
) ;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `progreso_nivel`
--

CREATE TABLE `progreso_nivel` (
  `id_progreso` int(11) NOT NULL,
  `id_inscripcion` int(11) NOT NULL,
  `id_nivel` int(11) NOT NULL,
  `porcentaje` decimal(5,2) NOT NULL DEFAULT 0.00,
  `completado` tinyint(1) NOT NULL DEFAULT 0,
  `fecha_ultimo_acceso` datetime DEFAULT NULL,
  `fecha_completado` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `progreso_nivel`
--

INSERT INTO `progreso_nivel` (`id_progreso`, `id_inscripcion`, `id_nivel`, `porcentaje`, `completado`, `fecha_ultimo_acceso`, `fecha_completado`) VALUES
(1, 1, 1, 100.00, 1, '2026-11-21 09:18:12', '2026-11-21 09:18:12');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id_usuario` int(11) NOT NULL,
  `nombre_completo` varchar(120) NOT NULL,
  `nombre_usuario` varchar(40) NOT NULL,
  `correo` varchar(120) NOT NULL,
  `contrasena` varchar(255) NOT NULL COMMENT 'Hash generado con password_hash() de PHP',
  `genero` enum('femenino','masculino','otro','prefiero_no_especificarlo') DEFAULT 'prefiero_no_especificarlo',
  `fecha_nacimiento` date DEFAULT NULL,
  `foto_perfil` varchar(255) DEFAULT NULL,
  `rol` enum('estudiante','instructor','administrador') NOT NULL DEFAULT 'estudiante',
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `intentos_fallidos` tinyint(3) UNSIGNED NOT NULL DEFAULT 0,
  `bloqueado` tinyint(1) NOT NULL DEFAULT 0,
  `fecha_registro` datetime NOT NULL DEFAULT current_timestamp(),
  `fecha_actualizacion` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id_usuario`, `nombre_completo`, `nombre_usuario`, `correo`, `contrasena`, `genero`, `fecha_nacimiento`, `foto_perfil`, `rol`, `activo`, `intentos_fallidos`, `bloqueado`, `fecha_registro`, `fecha_actualizacion`) VALUES
(1, 'Usuario de Prueba', 'prueba_numera', 'prueba@numera.com', '$2y$10$n1X5FaafHM.1MTeLqo3uBOa/Q4v6UHgFQyCVPnGSvJMMJJhLxPNqm', 'prefiero_no_especificarlo', '2003-05-15', NULL, 'estudiante', 1, 0, 0, '2026-11-20 20:21:04', '2026-11-20 21:20:00'),
(2, 'Usuario de Prueba Dos', 'prueba_dos', 'prueba2@numera.com', '$2y$10$s45JUifiTqdHOpGBq6iHGeMKoVZ6B0u.CfvjKiQrzK0BxmFL/E0Nq', 'prefiero_no_especificarlo', NULL, NULL, 'estudiante', 1, 0, 0, '2026-11-20 22:34:55', '2026-11-20 22:34:55'),
(3, 'Prueba profesor', 'prueba_profe', 'profe@numera.com', '$2y$10$3bk0CGvpjQN.fd75c2O.k.geARszhBH4zZsaDV/AWEpQw9BibfjuC', 'prefiero_no_especificarlo', NULL, NULL, 'instructor', 1, 0, 0, '2026-11-20 23:00:27', '2026-11-20 23:00:27'),
(4, 'Administrador NUMERA', 'admin_numera', 'admin@numera.com', '$2y$10$XI2Ud0gFYafZ2YzWBZPIZOSj8vd2/BWmilwuZkBkY8rtWJzuDpiFm', 'prefiero_no_especificarlo', NULL, NULL, 'administrador', 1, 0, 0, '2026-11-20 23:09:52', '2026-11-20 23:09:52'),
(5, 'Alejandra', 'ale_prueba', 'ale@numera.com', '$2y$10$oDnMSqalmIGuTKr5RkdffuN1yx3dvHCo.dxFsKa0KQY1p.EbK5Tz6', 'prefiero_no_especificarlo', '2003-05-15', NULL, 'estudiante', 1, 0, 0, '2026-11-21 09:15:36', '2026-11-21 09:15:36');

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `categorias`
--
ALTER TABLE `categorias`
  ADD PRIMARY KEY (`id_categoria`),
  ADD UNIQUE KEY `nombre` (`nombre`);

--
-- Indices de la tabla `compras`
--
ALTER TABLE `compras`
  ADD PRIMARY KEY (`id_compra`),
  ADD KEY `fk_compra_nivel` (`id_nivel`),
  ADD KEY `idx_compra_usuario_fecha` (`id_usuario`,`fecha_compra`),
  ADD KEY `idx_compra_curso_estado` (`id_curso`,`estado`);

--
-- Indices de la tabla `contenido_nivel`
--
ALTER TABLE `contenido_nivel`
  ADD PRIMARY KEY (`id_contenido`),
  ADD KEY `idx_contenido_nivel_orden` (`id_nivel`,`orden`);

--
-- Indices de la tabla `cursos`
--
ALTER TABLE `cursos`
  ADD PRIMARY KEY (`id_curso`),
  ADD KEY `fk_cursos_instructor` (`id_instructor`),
  ADD KEY `idx_cursos_publicados` (`publicado`,`eliminado`,`fecha_publicacion`),
  ADD KEY `idx_cursos_titulo` (`titulo`);

--
-- Indices de la tabla `curso_categoria`
--
ALTER TABLE `curso_categoria`
  ADD PRIMARY KEY (`id_curso`,`id_categoria`),
  ADD KEY `fk_cc_categoria` (`id_categoria`);

--
-- Indices de la tabla `diplomas`
--
ALTER TABLE `diplomas`
  ADD PRIMARY KEY (`id_diploma`),
  ADD UNIQUE KEY `id_inscripcion` (`id_inscripcion`),
  ADD UNIQUE KEY `codigo_certificado` (`codigo_certificado`);

--
-- Indices de la tabla `inscripciones`
--
ALTER TABLE `inscripciones`
  ADD PRIMARY KEY (`id_inscripcion`),
  ADD KEY `fk_ins_nivel` (`id_nivel`),
  ADD KEY `idx_ins_usuario` (`id_usuario`,`fecha_inscripcion`),
  ADD KEY `idx_ins_curso` (`id_curso`);

--
-- Indices de la tabla `mensajes`
--
ALTER TABLE `mensajes`
  ADD PRIMARY KEY (`id_mensaje`),
  ADD KEY `idx_msg_destinatario_fecha` (`id_destinatario`,`fecha_envio`),
  ADD KEY `idx_msg_remitente_fecha` (`id_remitente`,`fecha_envio`);

--
-- Indices de la tabla `moderacion_opiniones`
--
ALTER TABLE `moderacion_opiniones`
  ADD PRIMARY KEY (`id_moderacion`),
  ADD KEY `fk_mod_opinion` (`id_opinion`),
  ADD KEY `fk_mod_admin` (`id_administrador`);

--
-- Indices de la tabla `niveles`
--
ALTER TABLE `niveles`
  ADD PRIMARY KEY (`id_nivel`),
  ADD UNIQUE KEY `uq_nivel_orden` (`id_curso`,`orden`);

--
-- Indices de la tabla `opiniones`
--
ALTER TABLE `opiniones`
  ADD PRIMARY KEY (`id_opinion`),
  ADD UNIQUE KEY `uq_opinion_usuario_curso` (`id_usuario`,`id_curso`),
  ADD KEY `fk_opinion_curso` (`id_curso`);

--
-- Indices de la tabla `progreso_nivel`
--
ALTER TABLE `progreso_nivel`
  ADD PRIMARY KEY (`id_progreso`),
  ADD UNIQUE KEY `uq_progreso_ins_nivel` (`id_inscripcion`,`id_nivel`),
  ADD KEY `fk_progreso_nivel` (`id_nivel`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id_usuario`),
  ADD UNIQUE KEY `nombre_usuario` (`nombre_usuario`),
  ADD UNIQUE KEY `correo` (`correo`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `categorias`
--
ALTER TABLE `categorias`
  MODIFY `id_categoria` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT de la tabla `compras`
--
ALTER TABLE `compras`
  MODIFY `id_compra` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `contenido_nivel`
--
ALTER TABLE `contenido_nivel`
  MODIFY `id_contenido` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `cursos`
--
ALTER TABLE `cursos`
  MODIFY `id_curso` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `diplomas`
--
ALTER TABLE `diplomas`
  MODIFY `id_diploma` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `inscripciones`
--
ALTER TABLE `inscripciones`
  MODIFY `id_inscripcion` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `mensajes`
--
ALTER TABLE `mensajes`
  MODIFY `id_mensaje` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `moderacion_opiniones`
--
ALTER TABLE `moderacion_opiniones`
  MODIFY `id_moderacion` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `niveles`
--
ALTER TABLE `niveles`
  MODIFY `id_nivel` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `opiniones`
--
ALTER TABLE `opiniones`
  MODIFY `id_opinion` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `progreso_nivel`
--
ALTER TABLE `progreso_nivel`
  MODIFY `id_progreso` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id_usuario` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `compras`
--
ALTER TABLE `compras`
  ADD CONSTRAINT `fk_compra_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id_curso`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_compra_nivel` FOREIGN KEY (`id_nivel`) REFERENCES `niveles` (`id_nivel`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_compra_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `contenido_nivel`
--
ALTER TABLE `contenido_nivel`
  ADD CONSTRAINT `fk_contenido_nivel` FOREIGN KEY (`id_nivel`) REFERENCES `niveles` (`id_nivel`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `cursos`
--
ALTER TABLE `cursos`
  ADD CONSTRAINT `fk_cursos_instructor` FOREIGN KEY (`id_instructor`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `curso_categoria`
--
ALTER TABLE `curso_categoria`
  ADD CONSTRAINT `fk_cc_categoria` FOREIGN KEY (`id_categoria`) REFERENCES `categorias` (`id_categoria`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_cc_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id_curso`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `diplomas`
--
ALTER TABLE `diplomas`
  ADD CONSTRAINT `fk_diploma_inscripcion` FOREIGN KEY (`id_inscripcion`) REFERENCES `inscripciones` (`id_inscripcion`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `inscripciones`
--
ALTER TABLE `inscripciones`
  ADD CONSTRAINT `fk_ins_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id_curso`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_ins_nivel` FOREIGN KEY (`id_nivel`) REFERENCES `niveles` (`id_nivel`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_ins_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `mensajes`
--
ALTER TABLE `mensajes`
  ADD CONSTRAINT `fk_msg_destinatario` FOREIGN KEY (`id_destinatario`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_msg_remitente` FOREIGN KEY (`id_remitente`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `moderacion_opiniones`
--
ALTER TABLE `moderacion_opiniones`
  ADD CONSTRAINT `fk_mod_admin` FOREIGN KEY (`id_administrador`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_mod_opinion` FOREIGN KEY (`id_opinion`) REFERENCES `opiniones` (`id_opinion`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `niveles`
--
ALTER TABLE `niveles`
  ADD CONSTRAINT `fk_niveles_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id_curso`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `opiniones`
--
ALTER TABLE `opiniones`
  ADD CONSTRAINT `fk_opinion_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id_curso`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_opinion_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `progreso_nivel`
--
ALTER TABLE `progreso_nivel`
  ADD CONSTRAINT `fk_progreso_inscripcion` FOREIGN KEY (`id_inscripcion`) REFERENCES `inscripciones` (`id_inscripcion`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_progreso_nivel` FOREIGN KEY (`id_nivel`) REFERENCES `niveles` (`id_nivel`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
