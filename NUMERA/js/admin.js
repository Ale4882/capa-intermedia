const API_ADMIN = "http://localhost:8081/NUMERA/backend/api";

async function adminAPI(ruta, opciones = {}) {
    const respuesta = await fetch(`${API_ADMIN}${ruta}`, {
        ...opciones,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(opciones.headers || {})
        }
    });

    const datos = await respuesta.json();

    if (!respuesta.ok || datos.exito === false) {
        throw new Error(datos.mensaje || "Ocurrió un error.");
    }

    return datos;
}

function mostrarMensajeAdmin(mensaje, error = false) {
    let contenedor = document.getElementById("adminMensaje");

    if (!contenedor) {
        contenedor = document.createElement("div");
        contenedor.id = "adminMensaje";
        contenedor.setAttribute("role", "status");

        const principal = document.querySelector("main") || document.body;
        principal.prepend(contenedor);
    }

    contenedor.textContent = mensaje;
    contenedor.style.padding = "12px";
    contenedor.style.margin = "12px 0";
    contenedor.style.borderRadius = "8px";
    contenedor.style.background = error ? "#ffe5e5" : "#e4f7e9";
    contenedor.style.color = error ? "#9b1c1c" : "#176b35";

    window.clearTimeout(contenedor._temporizador);
    contenedor._temporizador = window.setTimeout(() => {
        contenedor.textContent = "";
    }, 4500);
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

// ======================================
// CATEGORÍAS
// ======================================

let categoriasAdmin = [];

async function cargarCategoriasAdmin() {
    const contenedor = document.getElementById("listaCategorias");

    if (!contenedor) return;

    try {
        const datos = await adminAPI("/admin/categorias");
        categoriasAdmin = datos.categorias || [];

        if (categoriasAdmin.length === 0) {
            contenedor.innerHTML = "<p>No hay categorías registradas.</p>";
            return;
        }

        contenedor.innerHTML = categoriasAdmin.map(categoria => {
            const activa = Number(categoria.activa) === 1;

            return `
                <article class="admin-item">
                    <div>
                        <h3>${escaparHTML(categoria.nombre)}</h3>
                        <p>${escaparHTML(categoria.descripcion || "Sin descripción")}</p>
                        <small>
                            ${Number(categoria.cursos_asociados || 0)} cursos asociados
                            · ${activa ? "Activa" : "Inactiva"}
                        </small>
                    </div>

                    <div class="admin-item-acciones">
                        <button type="button"
                            data-editar-categoria="${categoria.id_categoria}">
                            Editar
                        </button>

                        <button type="button"
                            data-estado-categoria="${categoria.id_categoria}"
                            data-activa="${activa ? 0 : 1}">
                            ${activa ? "Desactivar" : "Activar"}
                        </button>
                    </div>
                </article>
            `;
        }).join("");

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

async function guardarCategoria(evento) {
    evento.preventDefault();

    const id = document.getElementById("categoriaId").value;
    const nombre = document.getElementById("nombreCategoria").value.trim();
    const descripcion = document.getElementById("descripcionCategoria").value.trim();

    if (!nombre) {
        mostrarMensajeAdmin("Escribe el nombre de la categoría.", true);
        return;
    }

    try {
        const ruta = id
            ? `/admin/categorias/${id}`
            : "/admin/categorias";

        await adminAPI(ruta, {
            method: id ? "PUT" : "POST",
            body: JSON.stringify({ nombre, descripcion })
        });

        mostrarMensajeAdmin(id
            ? "Categoría actualizada."
            : "Categoría creada correctamente.");

        document.getElementById("formCategoria").reset();
        document.getElementById("categoriaId").value = "";
        document.getElementById("btnGuardarCategoria").textContent = "Agregar categoría";

        await cargarCategoriasAdmin();

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

async function cambiarEstadoCategoria(id, activa) {
    const accion = activa === 1 ? "activar" : "desactivar";

    if (!confirm(`¿Seguro que deseas ${accion} esta categoría?`)) return;

    try {
        await adminAPI(`/admin/categorias/${id}/estado`, {
            method: "PATCH",
            body: JSON.stringify({ activa })
        });

        mostrarMensajeAdmin(`Categoría ${activa ? "activada" : "desactivada"}.`);
        await cargarCategoriasAdmin();

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

function editarCategoria(id) {
    const categoria = categoriasAdmin.find(
        item => Number(item.id_categoria) === Number(id)
    );

    if (!categoria) return;

    document.getElementById("categoriaId").value = categoria.id_categoria;
    document.getElementById("nombreCategoria").value = categoria.nombre;
    document.getElementById("descripcionCategoria").value =
        categoria.descripcion || "";

    document.getElementById("btnGuardarCategoria").textContent =
        "Guardar cambios";

    document.getElementById("nombreCategoria").focus();
}

// ======================================
// USUARIOS
// ======================================

let usuariosAdmin = [];

async function cargarUsuariosAdmin() {
    const contenedor = document.getElementById("listaUsuarios");

    if (!contenedor) return;

    try {
        const datos = await adminAPI("/admin/usuarios");
        usuariosAdmin = datos.usuarios || [];

        filtrarUsuariosAdmin();

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

function filtrarUsuariosAdmin() {
    const contenedor = document.getElementById("listaUsuarios");
    if (!contenedor) return;

    const busqueda = (
        document.getElementById("buscarUsuario")?.value || ""
    ).trim().toLowerCase();

    const rol = document.getElementById("filtroRol")?.value || "todos";
    const estado = document.getElementById("filtroEstado")?.value || "todos";

    const filtrados = usuariosAdmin.filter(usuario => {
        const texto = [
            usuario.nombre_completo,
            usuario.nombre_usuario,
            usuario.correo
        ].join(" ").toLowerCase();

        const coincideTexto = texto.includes(busqueda);
        const coincideRol = rol === "todos" || usuario.rol === rol;

        const bloqueado = Number(usuario.bloqueado) === 1 ||
            Number(usuario.activo) === 0;

        const coincideEstado =
            estado === "todos" ||
            (estado === "activo" && !bloqueado) ||
            (estado === "bloqueado" && bloqueado);

        return coincideTexto && coincideRol && coincideEstado;
    });

    if (filtrados.length === 0) {
        contenedor.innerHTML = "<p>No se encontraron usuarios.</p>";
        return;
    }

    const miId = Number(window.usuarioAdminId || 0);

    contenedor.innerHTML = filtrados.map(usuario => {
        const bloqueado = Number(usuario.bloqueado) === 1;
        const inactivo = Number(usuario.activo) === 0;
        const noPuedeModificar = Number(usuario.id_usuario) === miId;

        let estadoTexto = "Activo";
        if (inactivo) estadoTexto = "Inactivo";
        else if (bloqueado) estadoTexto = "Bloqueado";

        return `
            <article class="admin-item">
                <div>
                    <h3>${escaparHTML(usuario.nombre_completo)}</h3>
                    <p>@${escaparHTML(usuario.nombre_usuario)}</p>
                    <p>${escaparHTML(usuario.correo)}</p>
                    <small>
                        ${escaparHTML(usuario.rol)}
                        · ${estadoTexto}
                        · Registro: ${escaparHTML(usuario.fecha_registro)}
                    </small>
                </div>

                <div class="admin-item-acciones">
                    <button type="button"
                        data-bloquear-usuario="${usuario.id_usuario}"
                        data-bloqueado="${bloqueado ? 0 : 1}"
                        ${noPuedeModificar ? "disabled" : ""}>
                        ${bloqueado ? "Desbloquear" : "Bloquear"}
                    </button>
                </div>
            </article>
        `;
    }).join("");
}

async function cambiarBloqueoUsuario(id, bloqueado) {
    const accion = bloqueado === 1 ? "bloquear" : "desbloquear";

    if (!confirm(`¿Seguro que deseas ${accion} este usuario?`)) return;

    try {
        await adminAPI(`/admin/usuarios/${id}/bloqueo`, {
            method: "PATCH",
            body: JSON.stringify({ bloqueado })
        });

        mostrarMensajeAdmin(
            bloqueado === 1
                ? "Usuario bloqueado correctamente."
                : "Usuario desbloqueado correctamente."
        );

        await cargarUsuariosAdmin();

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

// ======================================
// DASHBOARD
// ======================================

async function cargarDashboardAdmin() {
    if (!document.getElementById("totalUsuarios")) return;

    try {
        const datos = await adminAPI("/admin/resumen");
        const resumen = datos.resumen || {};

        document.getElementById("totalUsuarios").textContent =
            resumen.total_usuarios ?? 0;

        document.getElementById("totalCursos").textContent =
            resumen.total_cursos ?? 0;

        document.getElementById("totalCategorias").textContent =
            datos.total_categorias ?? 0;

        document.getElementById("totalInscripciones").textContent =
            resumen.total_inscripciones ?? 0;

        document.getElementById("cursosPublicados").textContent =
            resumen.cursos_publicados ?? 0;

        document.getElementById("ingresosAdmin").textContent =
            Number(resumen.ingresos || 0).toLocaleString("es-MX", {
                style: "currency",
                currency: "MXN"
            });

        const recientes = document.getElementById("usuariosRecientes");

        if (recientes) {
            const usuarios = datos.usuarios_recientes || [];

            recientes.innerHTML = usuarios.length
                ? usuarios.map(usuario => `
                    <article class="admin-item">
                        <div>
                            <strong>${escaparHTML(usuario.nombre_completo)}</strong>
                            <p>${escaparHTML(usuario.correo)}</p>
                            <small>${escaparHTML(usuario.rol)}</small>
                        </div>
                    </article>
                `).join("")
                : "<p>Aún no hay usuarios registrados.</p>";
        }

    } catch (error) {
        mostrarMensajeAdmin(error.message, true);
    }
}

// ======================================
// INICIALIZACIÓN
// ======================================

document.addEventListener("DOMContentLoaded", () => {
    const formulario = document.getElementById("formCategoria");

    if (formulario) {
        formulario.addEventListener("submit", guardarCategoria);
        cargarCategoriasAdmin();
    }

    if (document.getElementById("listaUsuarios")) {
        cargarUsuariosAdmin();

        document.getElementById("buscarUsuario")
            ?.addEventListener("input", filtrarUsuariosAdmin);

        document.getElementById("filtroRol")
            ?.addEventListener("change", filtrarUsuariosAdmin);

        document.getElementById("filtroEstado")
            ?.addEventListener("change", filtrarUsuariosAdmin);
    }

    cargarDashboardAdmin();
});

document.addEventListener("click", evento => {
    const editar = evento.target.closest("[data-editar-categoria]");
    const estadoCategoria = evento.target.closest("[data-estado-categoria]");
    const bloqueoUsuario = evento.target.closest("[data-bloquear-usuario]");

    if (editar) {
        editarCategoria(editar.dataset.editarCategoria);
    }

    if (estadoCategoria) {
        cambiarEstadoCategoria(
            Number(estadoCategoria.dataset.estadoCategoria),
            Number(estadoCategoria.dataset.activa)
        );
    }

    if (bloqueoUsuario && !bloqueoUsuario.disabled) {
        cambiarBloqueoUsuario(
            Number(bloqueoUsuario.dataset.bloquearUsuario),
            Number(bloqueoUsuario.dataset.bloqueado)
        );
    }
});