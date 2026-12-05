
(() => {
    "use strict";

    const ENDPOINTS = {
        sesion: `${API}/auth/sesion`,
        perfil: `${API}/estudiante/configuracion/perfil`,
        correo: `${API}/estudiante/configuracion/correo`,
        contrasena: `${API}/estudiante/configuracion/contrasena`
    };

    let usuarioActual = null;

    const elemento = id => document.getElementById(id);

    function mostrarMensaje(id, mensaje, tipo = "success") {
        const campo = elemento(id);
        if (!campo) return;

        campo.textContent = mensaje;
        campo.className = `setting-message visible ${tipo}`;
    }

    function limpiarMensaje(id) {
        const campo = elemento(id);
        if (!campo) return;

        campo.textContent = "";
        campo.className = "setting-message";
    }

    function abrirFormulario(id) {
        document.querySelectorAll(".setting-form").forEach(formulario => {
            formulario.classList.remove("active");
        });

        document.querySelectorAll(".setting-message").forEach(mensaje => {
            mensaje.textContent = "";
            mensaje.className = "setting-message";
        });

        const formulario = elemento(id);
        if (formulario) formulario.classList.add("active");
    }

    function cerrarFormulario(id) {
        const formulario = elemento(id);
        if (!formulario) return;

        formulario.classList.remove("active");
        formulario.reset();

        const mensaje = formulario.querySelector(".setting-message");
        if (mensaje) {
            mensaje.textContent = "";
            mensaje.className = "setting-message";
        }
    }

    function mostrarDatosUsuario(usuario) {
        usuarioActual = usuario;

        const nombre = usuario.nombre_completo || "Estudiante";
        const inicial = nombre.trim().charAt(0).toUpperCase() || "A";

        elemento("nombreUsuarioHeader").textContent = nombre;
        elemento("avatarUsuario").textContent = inicial;

        elemento("resumenPerfil").textContent =
            `${nombre} · ${usuario.nombre_usuario || "Sin nombre de usuario"}`;

        elemento("resumenCorreo").textContent =
            usuario.correo || "No hay un correo registrado.";

        elemento("nombreCompleto").value = usuario.nombre_completo || "";
        elemento("nombreUsuario").value = usuario.nombre_usuario || "";
        elemento("genero").value = usuario.genero || "prefiero_no_especificarlo";
        elemento("fechaNacimiento").value = usuario.fecha_nacimiento
            ? String(usuario.fecha_nacimiento).substring(0, 10)
            : "";

        elemento("nuevoCorreo").value = usuario.correo || "";
    }

    async function cargarSesion() {
        try {
            const respuesta = await peticionAPI(ENDPOINTS.sesion, {
                method: "GET"
            });

            if (!respuesta.usuario) {
                throw new Error("No se pudieron obtener los datos de tu cuenta.");
            }

            mostrarDatosUsuario(respuesta.usuario);
        } catch (error) {
            console.error("Error al cargar la configuración:", error);
            alert(error.message || "No fue posible cargar tu cuenta. Inicia sesión nuevamente.");
            window.location.href = "index.html";
        }
    }

    async function enviarFormulario(url, datos) {
        return await peticionAPI(url, {
            method: "PUT",
            body: JSON.stringify(datos)
        });
    }

    // Abrir formularios
    elemento("btnEditarPerfil").addEventListener("click", () => {
        if (usuarioActual) abrirFormulario("formPerfil");
    });

    elemento("btnEditarCorreo").addEventListener("click", () => {
        if (usuarioActual) abrirFormulario("formCorreo");
    });

    elemento("btnEditarContrasena").addEventListener("click", () => {
        if (usuarioActual) abrirFormulario("formContrasena");
    });

    // Cancelar formularios
    document.querySelectorAll("[data-cancelar]").forEach(boton => {
        boton.addEventListener("click", () => {
            cerrarFormulario(boton.dataset.cancelar);
        });
    });

    // Actualizar información personal
    elemento("formPerfil").addEventListener("submit", async event => {
        event.preventDefault();
        limpiarMensaje("mensajePerfil");

        const datos = {
            nombre_completo: elemento("nombreCompleto").value.trim(),
            nombre_usuario: elemento("nombreUsuario").value.trim(),
            genero: elemento("genero").value,
            fecha_nacimiento: elemento("fechaNacimiento").value || null
        };

        if (!datos.nombre_completo || !datos.nombre_usuario) {
            mostrarMensaje("mensajePerfil", "Completa los campos obligatorios.", "error");
            return;
        }

        const boton = elemento("formPerfil").querySelector('[type="submit"]');
        boton.disabled = true;

        try {
            await enviarFormulario(ENDPOINTS.perfil, datos);

            mostrarMensaje("mensajePerfil", "Tu información personal se actualizó correctamente.");
            await cargarSesion();
        } catch (error) {
            mostrarMensaje("mensajePerfil", error.message || "No se pudo actualizar tu información.", "error");
        } finally {
            boton.disabled = false;
        }
    });

    // Actualizar correo electrónico
    elemento("formCorreo").addEventListener("submit", async event => {
        event.preventDefault();
        limpiarMensaje("mensajeCorreo");

        const correo = elemento("nuevoCorreo").value.trim();

        if (!correo) {
            mostrarMensaje("mensajeCorreo", "Ingresa un correo electrónico.", "error");
            return;
        }

        const boton = elemento("formCorreo").querySelector('[type="submit"]');
        boton.disabled = true;

        try {
            await enviarFormulario(ENDPOINTS.correo, {
                correo: correo
            });

            mostrarMensaje("mensajeCorreo", "Tu correo electrónico se actualizó correctamente.");
            await cargarSesion();
        } catch (error) {
            mostrarMensaje("mensajeCorreo", error.message || "No se pudo actualizar el correo.", "error");
        } finally {
            boton.disabled = false;
        }
    });

    // Cambiar contraseña
    elemento("formContrasena").addEventListener("submit", async event => {
        event.preventDefault();
        limpiarMensaje("mensajeContrasena");

        const contrasenaActual = elemento("contrasenaActual").value;
        const contrasenaNueva = elemento("contrasenaNueva").value;
        const confirmarContrasena = elemento("confirmarContrasena").value;

        if (!contrasenaActual || !contrasenaNueva || !confirmarContrasena) {
            mostrarMensaje("mensajeContrasena", "Completa todos los campos.", "error");
            return;
        }

        if (contrasenaNueva !== confirmarContrasena) {
            mostrarMensaje("mensajeContrasena", "Las nuevas contraseñas no coinciden.", "error");
            return;
        }

        const boton = elemento("formContrasena").querySelector('[type="submit"]');
        boton.disabled = true;

        try {
            await enviarFormulario(ENDPOINTS.contrasena, {
                contrasena_actual: contrasenaActual,
                contrasena_nueva: contrasenaNueva,
                confirmar_contrasena: confirmarContrasena
            });

            elemento("formContrasena").reset();
            mostrarMensaje("mensajeContrasena", "Tu contraseña se actualizó correctamente.");
        } catch (error) {
            mostrarMensaje("mensajeContrasena", error.message || "No se pudo actualizar la contraseña.", "error");
        } finally {
            boton.disabled = false;
        }
    });

    // Cargar datos reales de la cuenta
    cargarSesion();

})();
