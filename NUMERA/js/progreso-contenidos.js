
(() => {
    "use strict";

    const API = "http://localhost:8081/NUMERA/backend/api";

    const parametros = new URLSearchParams(window.location.search);
    const idCurso = Number(parametros.get("id_curso"));

    const levelList = document.getElementById("levelList");
    const contentList = document.getElementById("contentList");
    const levelHeader = document.getElementById("levelHeader");
    const courseTitle = document.getElementById("courseTitle");
    const courseDescription = document.getElementById("courseDescription");
    const progressTitle = document.getElementById("progressTitle");
    const progressText = document.getElementById("progressText");
    const progressFill = document.getElementById("progressFill");
    const progressTrack = document.getElementById("progressTrack");
    const pageMessage = document.getElementById("pageMessage");

    const diplomaAccess = document.getElementById("diplomaAccess");
    const diplomaLink = document.getElementById("diplomaLink");

    let niveles = [];
    let progreso = [];
    let nivelActual = null;

    const completadosEnSesion = new Set();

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

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caracter]);
    }

    function mostrarMensaje(mensaje) {
        pageMessage.textContent = mensaje;
        pageMessage.hidden = false;
    }

    function ocultarMensaje() {
        pageMessage.textContent = "";
        pageMessage.hidden = true;
    }

    function obtenerProgreso(idNivel) {
        return progreso.find(
            item => Number(item.id_nivel) === Number(idNivel)
        );
    }

    function nivelEstaCompletado(nivel) {
        const registro = obtenerProgreso(nivel.id_nivel);

        if (!registro) return false;

        return Number(registro.completado) === 1 ||
            Number(registro.porcentaje) >= 100;
    }

    function actualizarAccesoDiploma() {
        if (!diplomaAccess || !diplomaLink) return;

        const cursoCompletado = niveles.length > 0 &&
            niveles.every(nivel => nivelEstaCompletado(nivel));

        diplomaAccess.hidden = !cursoCompletado;

        if (cursoCompletado) {
            diplomaLink.href = `diploma.html?id=${encodeURIComponent(idCurso)}`;
        }
    }

    function actualizarBarra(idNivel) {
        const registro = obtenerProgreso(idNivel);
        const porcentaje = registro
            ? Number(registro.porcentaje)
            : 0;

        const valor = Math.max(0, Math.min(100, porcentaje));

        progressTitle.textContent = "Progreso del nivel";
        progressText.textContent = `${valor}%`;
        progressFill.style.width = `${valor}%`;
        progressTrack.setAttribute("aria-valuenow", String(valor));
    }

    function renderizarNiveles() {
        if (!niveles.length) {
            levelList.innerHTML = "<p>Este curso todavía no tiene niveles.</p>";
            actualizarAccesoDiploma();
            return;
        }

        levelList.innerHTML = niveles.map(nivel => {
            const avance = obtenerProgreso(nivel.id_nivel);
            const porcentaje = avance
                ? Number(avance.porcentaje)
                : 0;

            return `
                <button
                    type="button"
                    class="level-button ${
                        Number(nivel.id_nivel) === Number(nivelActual?.id_nivel)
                            ? "active"
                            : ""
                    }"
                    data-id-nivel="${Number(nivel.id_nivel)}"
                >
                    <strong>${escaparHTML(nivel.titulo)}</strong>
                    <small>${porcentaje}% completado</small>
                </button>
            `;
        }).join("");

        levelList.querySelectorAll(".level-button").forEach(boton => {
            boton.addEventListener("click", () => {
                const idNivel = Number(boton.dataset.idNivel);
                seleccionarNivel(idNivel);
            });
        });

        actualizarAccesoDiploma();
    }

    function obtenerVideoEmbed(url) {
        if (!url) return null;

        try {
            const direccion = new URL(url);
            let idVideo = "";

            if (direccion.hostname.includes("youtu.be")) {
                idVideo = direccion.pathname.replace("/", "");
            } else if (
                direccion.hostname.includes("youtube.com") ||
                direccion.hostname.includes("www.youtube.com")
            ) {
                if (direccion.pathname === "/watch") {
                    idVideo = direccion.searchParams.get("v") || "";
                } else if (direccion.pathname.startsWith("/embed/")) {
                    idVideo = direccion.pathname.split("/")[2] || "";
                }
            }

            if (!idVideo) return null;

            return `https://www.youtube.com/embed/${encodeURIComponent(idVideo)}`;
        } catch {
            return null;
        }
    }

    function urlArchivo(ruta) {
        if (!ruta) return null;

        if (/^https?:\/\//i.test(ruta)) {
            return ruta;
        }

        return `${window.location.origin}/NUMERA/backend/${ruta.replace(/^\/+/, "")}`;
    }

    function renderizarContenidos(contenidos) {
        if (!contenidos || contenidos.length === 0) {
            contentList.innerHTML = `
                <p class="page-message">
                    Este nivel todavía no tiene contenidos disponibles.
                </p>
            `;
            return;
        }

        contentList.innerHTML = contenidos.map(contenido => {
            const idContenido = Number(contenido.id_contenido);
            const yaMarcado = completadosEnSesion.has(idContenido);

            let recursoHTML = "";

            if (contenido.tipo === "video") {
                const embed = obtenerVideoEmbed(contenido.url_externa);

                recursoHTML = embed
                    ? `
                        <div class="content-video">
                            <iframe
                                src="${escaparHTML(embed)}"
                                title="${escaparHTML(contenido.titulo)}"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowfullscreen
                            ></iframe>
                        </div>
                    `
                    : `
                        <p>No se pudo mostrar el video integrado.</p>
                        ${
                            contenido.url_externa
                                ? `<a class="resource-link" href="${escaparHTML(contenido.url_externa)}" target="_blank" rel="noopener noreferrer">Abrir video</a>`
                                : ""
                        }
                    `;
            } else if (contenido.tipo === "pdf" || contenido.ruta_archivo) {
                const archivo = urlArchivo(contenido.ruta_archivo);

                recursoHTML = archivo
                    ? `
                        <a
                            class="resource-link"
                            href="${escaparHTML(archivo)}"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Abrir material PDF
                        </a>
                    `
                    : "<p>Este recurso no tiene un archivo asociado.</p>";
            } else if (contenido.url_externa) {
                recursoHTML = `
                    <a
                        class="resource-link"
                        href="${escaparHTML(contenido.url_externa)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Abrir recurso
                    </a>
                `;
            } else if (contenido.texto_contenido) {
                recursoHTML = `
                    <p>${escaparHTML(contenido.texto_contenido)}</p>
                `;
            }

            return `
                <article class="content-item" data-id-contenido="${idContenido}">
                    <span class="content-type">${escaparHTML(contenido.tipo)}</span>
                    <h3>${escaparHTML(contenido.titulo)}</h3>
                    <p>${escaparHTML(contenido.descripcion || "")}</p>

                    ${recursoHTML}

                    <button
                        type="button"
                        class="complete-button"
                        data-id-contenido="${idContenido}"
                        ${yaMarcado ? "disabled" : ""}
                    >
                        ${yaMarcado ? "Completado en esta sesión" : "Marcar como completado"}
                    </button>
                </article>
            `;
        }).join("");

        contentList.querySelectorAll(".complete-button").forEach(boton => {
            boton.addEventListener("click", () => {
                marcarContenido(Number(boton.dataset.idContenido), boton);
            });
        });
    }

    async function seleccionarNivel(idNivel) {
        ocultarMensaje();

        nivelActual = niveles.find(
            nivel => Number(nivel.id_nivel) === Number(idNivel)
        );

        if (!nivelActual) return;

        renderizarNiveles();
        actualizarBarra(idNivel);

        levelHeader.innerHTML = `
            <h2>${escaparHTML(nivelActual.titulo)}</h2>
            <p>${escaparHTML(nivelActual.descripcion || "")}</p>
        `;

        contentList.innerHTML = `
            <p class="page-message">Cargando contenidos del nivel...</p>
        `;

        try {
            const datos = await peticion(
                `/estudiante/niveles/${idNivel}/contenidos`
            );

            renderizarContenidos(datos.contenidos || []);
        } catch (error) {
            contentList.innerHTML = "";
            mostrarMensaje(error.message);
        }
    }

    async function marcarContenido(idContenido, boton) {
        boton.disabled = true;
        boton.textContent = "Guardando avance...";

        try {
            const datos = await peticion(
                `/estudiante/contenidos/${idContenido}/completado`,
                {
                    method: "POST",
                    body: JSON.stringify({})
                }
            );

            completadosEnSesion.add(idContenido);

            if (datos.progreso) {
                const registro = progreso.find(
                    item => Number(item.id_nivel) === Number(datos.progreso.id_nivel)
                );

                if (registro) {
                    registro.porcentaje = datos.progreso.porcentaje;
                    registro.completado = datos.progreso.completado ? 1 : 0;
                } else {
                    progreso.push({
                        id_nivel: datos.progreso.id_nivel,
                        porcentaje: datos.progreso.porcentaje,
                        completado: datos.progreso.completado ? 1 : 0
                    });
                }

                actualizarBarra(datos.progreso.id_nivel);
                renderizarNiveles();
            }

            boton.textContent = "Completado en esta sesión";
            boton.disabled = true;

            actualizarAccesoDiploma();

            mostrarMensaje(datos.mensaje || "Tu avance se guardó correctamente.");
        } catch (error) {
            boton.disabled = false;
            boton.textContent = "Marcar como completado";
            mostrarMensaje(error.message);
        }
    }

    async function iniciarPagina() {
        if (!idCurso || idCurso <= 0) {
            mostrarMensaje("No se especificó un curso válido en la dirección.");
            levelList.innerHTML = "";
            contentList.innerHTML = "";
            return;
        }

        try {
            const [datosNiveles, datosProgreso] = await Promise.all([
                peticion(`/cursos/${idCurso}/niveles`),
                peticion(`/estudiante/cursos/${idCurso}/progreso`)
            ]);

            niveles = datosNiveles.niveles || [];
            progreso = datosProgreso.progreso || [];

            courseTitle.textContent = "Contenido del curso";
            courseDescription.textContent =
                "Selecciona un nivel para consultar sus materiales y registrar tu avance.";

            if (!niveles.length) {
                levelList.innerHTML = "<p>Este curso todavía no tiene niveles.</p>";
                contentList.innerHTML = "";
                actualizarAccesoDiploma();
                return;
            }

            renderizarNiveles();

            await seleccionarNivel(niveles[0].id_nivel);

            actualizarAccesoDiploma();

        } catch (error) {
            levelList.innerHTML = "";
            contentList.innerHTML = "";
            mostrarMensaje(
                `${error.message} Comprueba que hayas iniciado sesión como estudiante y que tengas acceso a este curso.`
            );
        }
    }

    iniciarPagina();
})();
