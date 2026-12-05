
const API_CURSOS_PROFESOR = "http://localhost:8081/NUMERA/backend/api";

document.addEventListener("DOMContentLoaded", () => {
    inicializarCursosProfesor();
});

async function inicializarCursosProfesor() {
    try {
        await verificarSesionProfesor();
        await cargarCursosProfesor();
    } catch (error) {
        console.error("Error en Mis cursos:", error);
    }
}

// ======================================
// VERIFICAR SESIÓN
// ======================================

async function verificarSesionProfesor() {
    const respuesta = await fetch(
        `${API_CURSOS_PROFESOR}/auth/sesion`,
        {
            method: "GET",
            credentials: "include"
        }
    );

    const datos = await respuesta.json();

    if (!respuesta.ok || !datos.exito || !datos.usuario) {
        window.location.href = "login.html";
        throw new Error("No hay una sesión activa.");
    }

    if (datos.usuario.rol !== "instructor") {
        const destinos = {
            estudiante: "estudiante.html",
            administrador: "admin.html"
        };

        window.location.href =
            destinos[datos.usuario.rol] || "login.html";

        throw new Error("El usuario no tiene permisos de profesor.");
    }

    const nombre =
        datos.usuario.nombre_completo ||
        datos.usuario.nombre_usuario ||
        "Profesor";

    const nombreMini = document.getElementById("nombreMini");
    const avatar = document.getElementById("avatarUsuario");

    if (nombreMini) {
        nombreMini.textContent = nombre;
    }

    if (avatar) {
        avatar.textContent = nombre.charAt(0).toUpperCase();
    }
}

// ======================================
// CARGAR CURSOS DEL PROFESOR
// ======================================

async function cargarCursosProfesor() {
    const contenedor = document.getElementById("listaCursosProfesor");
    const contador = document.getElementById("totalCursosProfesor");

    try {
        const respuesta = await fetch(
            `${API_CURSOS_PROFESOR}/profesor/cursos`,
            {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok || !datos.exito) {
            throw new Error(
                datos.mensaje || "No se pudieron cargar los cursos."
            );
        }

        const cursos = datos.cursos || [];

        contenedor.innerHTML = "";

        if (contador) {
            contador.textContent =
                `${cursos.length} curso${cursos.length === 1 ? "" : "s"} registrados`;
        }

        if (cursos.length === 0) {
            mostrarEstadoVacio(contenedor);
            return;
        }

        cursos.forEach(curso => {
            contenedor.appendChild(crearTarjetaCurso(curso));
        });

    } catch (error) {
        console.error("Error al cargar cursos:", error);

        contenedor.innerHTML = "";

        const mensaje = document.createElement("p");
        mensaje.textContent =
            "No fue posible cargar tus cursos. " + error.message;

        contenedor.appendChild(mensaje);

        if (contador) {
            contador.textContent = "Error al cargar los cursos";
        }
    }
}

// ======================================
// CREAR TARJETA DE CURSO
// ======================================

function crearTarjetaCurso(curso) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "course-card";

    tarjeta.dataset.idCurso = curso.id_curso;

    // Portada
    const portada = document.createElement("div");
    portada.className = "course-cover algebra-cover";

    if (curso.imagen) {
        const imagen = document.createElement("img");

        imagen.src = curso.imagen;
        imagen.alt = curso.titulo || "Imagen del curso";
        imagen.className = "course-image";

        imagen.onerror = () => {
            imagen.remove();
            portada.textContent = "∑";
        };

        portada.appendChild(imagen);
    } else {
        portada.textContent = "∑";
    }

    // Información
    const informacion = document.createElement("div");
    informacion.className = "course-info";

    const estado = document.createElement("span");
    estado.className = "course-category";

    estado.textContent =
        Number(curso.publicado) === 1
            ? "Publicado"
            : "Borrador";

    const titulo = document.createElement("h3");
    titulo.textContent = curso.titulo || "Curso sin título";

    const descripcion = document.createElement("p");
    descripcion.textContent =
        curso.descripcion || "Este curso aún no tiene descripción.";

    const precio = document.createElement("div");
    precio.className = "course-price";

    const monto = Number(curso.precio) || 0;

    precio.textContent =
        monto > 0
            ? formatearDineroCurso(monto)
            : "Gratis";

    // Botón para personalizar
    const boton = document.createElement("a");

    boton.className = "course-button";
    boton.textContent = "Administrar curso";

    boton.href =
        "personalizar-curso.html?id=" +
        encodeURIComponent(curso.id_curso);

    informacion.append(
        estado,
        titulo,
        descripcion,
        precio,
        boton
    );

    tarjeta.append(portada, informacion);

    return tarjeta;
}

// ======================================
// ESTADO SIN CURSOS
// ======================================

function mostrarEstadoVacio(contenedor) {
    const mensaje = document.createElement("div");
    mensaje.className = "empty-state";

    const icono = document.createElement("span");
    icono.textContent = "∑";

    const texto = document.createElement("p");
    texto.textContent = "Todavía no has creado ningún curso.";

    const enlace = document.createElement("a");
    enlace.href = "crear-curso.html";
    enlace.className = "primary-btn";
    enlace.textContent = "Crear mi primer curso";

    mensaje.append(icono, texto, enlace);
    contenedor.appendChild(mensaje);
}

// ======================================
// FORMATO DE PRECIO
// ======================================

function formatearDineroCurso(valor) {
    return new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN"
    }).format(valor);
}
