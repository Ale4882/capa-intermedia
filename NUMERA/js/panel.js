document.addEventListener("DOMContentLoaded", async () => {
    const rolEsperado = document.body.dataset.rol;

    const destinos = {
        estudiante: "estudiante.html",
        instructor: "profesor.html",
        administrador: "admin.html"
    };

    try {
        const respuesta = await fetch(
            "http://localhost:8081/NUMERA/backend/api/auth/sesion",
            {
                method: "GET",
                credentials: "include"
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok || !datos.exito || !datos.usuario) {
            window.location.href = "login.html";
            return;
        }

        const usuario = datos.usuario;

        if (usuario.rol !== rolEsperado) {
            window.location.href = destinos[usuario.rol] || "login.html";
            return;
        }

        const nombre = usuario.nombre_completo || usuario.nombre_usuario;

        const nombreUsuario = document.getElementById("nombreUsuario");
        const nombreMini = document.getElementById("nombreMini");
        const avatarUsuario = document.getElementById("avatarUsuario");

        if (nombreUsuario) nombreUsuario.textContent = nombre;
        if (nombreMini) nombreMini.textContent = nombre;

        if (avatarUsuario) {
            avatarUsuario.textContent = nombre.charAt(0).toUpperCase();
        }

        // Se usa para impedir que el administrador se bloquee a sí mismo.
        window.usuarioAdminId = Number(usuario.id_usuario);

    } catch (error) {
        console.error("Error al validar la sesión:", error);
        window.location.href = "login.html";
    }
});