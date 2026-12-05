
(() => {
    "use strict";

    const API = "http://localhost:8081/NUMERA/backend/api";

    const parametros = new URLSearchParams(window.location.search);
    const idCurso = Number(
        parametros.get("id") || parametros.get("id_curso")
    );

    const mensaje = document.getElementById("diplomaMessage");
    const contenedor = document.getElementById("diplomaContainer");

    const nombreEstudiante = document.getElementById("nombreEstudiante");
    const nombreCurso = document.getElementById("nombreCurso");
    const nombreInstructor = document.getElementById("nombreInstructor");
    const fechaFinalizacion = document.getElementById("fechaFinalizacion");
    const codigoCertificado = document.getElementById("codigoCertificado");

    const botonGenerar = document.getElementById("generarDiploma");
    const botonDescargar = document.getElementById("descargarDiploma");
    const botonImprimir = document.getElementById("imprimirDiploma");

    function mostrarMensaje(texto) {
        mensaje.textContent = texto;
        mensaje.hidden = false;
    }

    function ocultarMensaje() {
        mensaje.textContent = "";
        mensaje.hidden = true;
    }

    function formatearFecha(fecha) {
        if (!fecha) return "No disponible";

        // Evita que las fechas YYYY-MM-DD cambien de día por la zona horaria.
        const partes = String(fecha).split(" ")[0].split("-");

        if (partes.length !== 3) {
            return fecha;
        }

        const [anio, mes, dia] = partes;

        const fechaLocal = new Date(
            Number(anio),
            Number(mes) - 1,
            Number(dia)
        );

        return fechaLocal.toLocaleDateString("es-MX", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    async function peticion(url, opciones = {}) {
        const respuesta = await fetch(`${API}${url}`, {
            credentials: "include",
            ...opciones,
            headers: {
                "Content-Type": "application/json",
                ...(opciones.headers || {})
            }
        });

        const datos = await respuesta.json();

        if (!respuesta.ok || datos.exito === false) {
            throw new Error(
                datos.mensaje || "No se pudo completar la solicitud."
            );
        }

        return datos;
    }

    function mostrarDiploma(diploma) {
        nombreEstudiante.textContent =
            diploma.nombre_estudiante || "Estudiante";

        nombreCurso.textContent =
            diploma.nombre_curso || "Curso";

        nombreInstructor.textContent =
            diploma.nombre_instructor || "Instructor";

        fechaFinalizacion.textContent =
            formatearFecha(diploma.fecha_completado);

        codigoCertificado.textContent =
            diploma.codigo_certificado || "Sin código";

        contenedor.hidden = false;
        botonDescargar.hidden = false;
        botonImprimir.hidden = false;
        botonGenerar.hidden = true;

        ocultarMensaje();
    }

    async function consultarDiploma() {
        if (!idCurso || idCurso <= 0) {
            mostrarMensaje("No se especificó un curso válido.");
            return;
        }

        try {
            const datos = await peticion(
                `/estudiante/cursos/${idCurso}/diploma`
            );

            if (datos.tiene_diploma && datos.diploma) {
                mostrarDiploma(datos.diploma);
                return;
            }

            contenedor.hidden = true;
            botonDescargar.hidden = true;
            botonImprimir.hidden = true;
            botonGenerar.hidden = false;

            mostrarMensaje(
                "Todavía no se ha generado el diploma de este curso."
            );

        } catch (error) {
            mostrarMensaje(error.message);
        }
    }

    async function generarDiploma() {
        botonGenerar.disabled = true;
        botonGenerar.textContent = "Generando diploma...";

        mostrarMensaje("Estamos generando tu diploma. Espera un momento.");

        try {
            const datos = await peticion(
                `/estudiante/cursos/${idCurso}/diploma`,
                {
                    method: "POST",
                    body: JSON.stringify({})
                }
            );

            if (!datos.diploma) {
                throw new Error("El servidor no devolvió los datos del diploma.");
            }

            mostrarDiploma(datos.diploma);

        } catch (error) {
            mostrarMensaje(error.message);
            botonGenerar.hidden = false;

        } finally {
            botonGenerar.disabled = false;
            botonGenerar.textContent = "Generar mi diploma";
        }
    }

    function descargarDiploma() {
        if (!idCurso || idCurso <= 0) return;

        window.location.href =
            `${API}/estudiante/cursos/${idCurso}/diploma/descargar`;
    }

    function imprimirDiploma() {
        window.print();
    }

    botonGenerar.addEventListener("click", generarDiploma);
    botonDescargar.addEventListener("click", descargarDiploma);
    botonImprimir.addEventListener("click", imprimirDiploma);

    consultarDiploma();
})();
