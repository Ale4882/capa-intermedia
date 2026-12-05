
DELIMITER $$

-- 1. Crear una compra pendiente.
-- El precio se obtiene de la base de datos, nunca del frontend.

CREATE PROCEDURE SP_CrearCompraPendiente(
    IN p_id_usuario INT,
    IN p_id_curso INT,
    IN p_id_nivel INT,
    IN p_concepto VARCHAR(30)
)
BEGIN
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


-- 2. Guardar el identificador de Stripe Checkout.

CREATE PROCEDURE SP_AsignarSesionStripe(
    IN p_id_compra INT,
    IN p_id_usuario INT,
    IN p_session_id VARCHAR(150)
)
BEGIN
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


-- 3. Confirmar compra e inscribir al estudiante.
-- Este procedimiento SOLO debe llamarse después de verificar
-- el pago directamente con Stripe desde PHP.

CREATE PROCEDURE SP_ConfirmarCompraPagada(
    IN p_id_compra INT,
    IN p_id_usuario INT,
    IN p_session_id VARCHAR(150)
)
BEGIN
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

DELIMITER ;
