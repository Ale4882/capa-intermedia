
const API_PROFESOR = "http://localhost:8081/NUMERA/backend/api";

document.addEventListener("DOMContentLoaded", () => {
    cargarDashboardProfesor();
});

async function consultarAPIProfesor(endpoint) {
    const respuesta = await fetch(`${API_PROFESOR}${endpoint}`, {
        method: "GET",
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        }
    });

    const datos = await respuesta.json();

    if (!respuesta.ok || !datos.exito) {
        throw new Error(datos.mensaje || "No se pudieron cargar los datos.");
    }

    return datos;
}

async function cargarDashboardProfesor() {
    await Promise.allSettled([
        cargarResumenProfesor(),
        cargarCursosProfesor(),
        cargarActividadProfesor()
    ]);
}

// ======================================
// RESUMEN Y ESTADÍSTICAS
// ======================================

async function cargarResumenProfesor() {
    try {
        const datos = await consultarAPIProfesor("/profesor/resumen");
        const resumen = datos.resumen || {};

        document.getElementById("totalCursos").textContent =
            resumen.total_cursos ?? 0;

        document.getElementById("totalEstudiantes").textContent =
            resumen.total_estudiantes ?? 0;

        document.getElementById("calificacionPromedio").textContent =
            Number(resumen.calificacion_promedio || 0).toFixed(1);

        document.getElementById("ingresosTotales").textContent =
            new Intl.NumberFormat("es-MX", {
                style: "currency",
                currency: "MXN"
            }).format(Number(resumen.ingresos_totales || 0));

    } catch (error) {
        console.error("Error al cargar resumen:", error);
    }
}

// ======================================
// CURSOS DEL PROFESOR
// ======================================

async function cargarCursosProfesor() {
    const contenedor = document.getElementById("listaCursosProfesor");

    try {
        const datos = await consultarAPIProfesor("/profesor/cursos");
        const cursos = datos.cursos || [];

        contenedor.innerHTML = "";

        if (cursos.length === 0) {
            contenedor.innerHTML = `
                <p>Aún no tienes cursos creados.</p>
                <a href="crear-curso.html">Crear mi primer curso</a>
            `;
            return;
        }

        cursos.slice(0, 3).forEach(curso => {
            const tarjeta = document.createElement("article");
            tarjeta.className = "course-card";

            const portada = document.createElement("div");
            portada.className = "course-cover algebra-cover";
            portada.textContent = "∑";

            const informacion = document.createElement("div");
            informacion.className = "course-info";

            const categoria = document.createElement("span");
            categoria.className = "course-category";
            categoria.textContent = curso.publicado == 1
                ? "Publicado"
                : "Borrador";

            const titulo = document.createElement("h3");
            titulo.textContent = curso.titulo || "Curso sin título";

            const descripcion = document.createElement("p");
            descripcion.textContent =
                curso.descripcion || "Sin descripción disponible.";

            const boton = document.createElement("a");
            boton.className = "course-button";
            boton.href = "cursos-profesor.html";
            boton.textContent = "Administrar curso";

            informacion.append(
                categoria,
                titulo,
                descripcion,
                boton
            );

            tarjeta.append(portada, informacion);
            contenedor.appendChild(tarjeta);
        });

    } catch (error) {
        console.error("Error al cargar cursos:", error);
        contenedor.innerHTML = `
            <p>No se pudieron cargar tus cursos.</p>
        `;
    }
}

// ======================================
// ACTIVIDAD RECIENTE
// ======================================

async function cargarActividadProfesor() {
    const contenedor = document.getElementById("listaActividadProfesor");

    try {
        const datos = await consultarAPIProfesor("/profesor/actividad");
        const actividades = datos.actividad || [];

        contenedor.innerHTML = "";

        if (actividades.length === 0) {
            contenedor.innerHTML = `
                <p>Todavía no hay actividad reciente en tus cursos.</p>
            `;
            return;
        }

        actividades.forEach(actividad => {
            const elemento = document.createElement("div");
            elemento.className = "activity-item";

            const icono = document.createElement("span");
            icono.className = "activity-icon";
            icono.textContent = "✓";

            const informacion = document.createElement("div");

            const titulo = document.createElement("strong");
            titulo.textContent = "Avance de estudiante";

            const descripcion = document.createElement("p");

            const estudiante = actividad.estudiante || "Un estudiante";
            const contenido = actividad.contenido || "un contenido";
            const curso = actividad.curso || "un curso";
            const nivel = actividad.nivel || "";

            descripcion.textContent =
                `${estudiante} completó "${contenido}" en ${curso}` +
                (nivel ? ` (${nivel})` : "");

            const fecha = document.createElement("small");
            fecha.textContent = formatearFechaActividad(
                actividad.fecha_completado
            );

            informacion.append(titulo, descripcion);
            elemento.append(icono, informacion, fecha);

            contenedor.appendChild(elemento);
        });

    } catch (error) {
        console.error("Error al cargar actividad:", error);
        contenedor.innerHTML = `
            <p>No se pudo cargar la actividad reciente.</p>
        `;
    }
}

// ======================================
// FORMATO DE FECHAS
// ======================================

function formatearFechaActividad(fecha) {
    if (!fecha) return "";

    const fechaActividad = new Date(
        String(fecha).replace(" ", "T")
    );

    if (isNaN(fechaActividad.getTime())) {
        return "";
    }

    return fechaActividad.toLocaleString("es-MX", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}
