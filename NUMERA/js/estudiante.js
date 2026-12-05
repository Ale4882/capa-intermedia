
/* =====================================
   DASHBOARD DEL ESTUDIANTE
   Código aislado para evitar conflictos
   con script.js
===================================== */

(() => {

    document.addEventListener("DOMContentLoaded", async () => {

        const nombreEstudiante = document.getElementById("nombreEstudiante");
        const nombreMini = document.getElementById("nombreMini");
        const avatarEstudiante = document.getElementById("avatarEstudiante");

        const contenedorProgreso = document.getElementById("cursosEnProgreso");
        const contenedorRecomendados = document.getElementById("cursosRecomendados");

        const buscador = document.getElementById("buscarCursosInicio");
        const botonBuscar = document.getElementById("btnBuscarCursosInicio");

        let cursosRecomendados = [];

        // =====================================
        // VERIFICAR SESIÓN
        // =====================================

        try {

            const datos = await peticionAPI(`${API}/auth/sesion`);

            if (!datos.exito || !datos.usuario) {
                window.location.href = "login.html";
                return;
            }

            const usuario = datos.usuario;

            if (usuario.rol !== "estudiante") {

                const destinos = {
                    instructor: "profesor.html",
                    administrador: "admin.html"
                };

                window.location.href = destinos[usuario.rol] || "login.html";
                return;
            }

            const nombre = usuario.nombre_completo || usuario.nombre_usuario;

            if (nombreEstudiante) {
                nombreEstudiante.textContent = nombre;
            }

            if (nombreMini) {
                nombreMini.textContent = nombre;
            }

            if (avatarEstudiante) {
                avatarEstudiante.textContent = nombre.charAt(0).toUpperCase();
            }

            // Cargar información real.
            await cargarDashboard();

        } catch (error) {

            console.error("Error al consultar la sesión:", error);

            window.location.href = "login.html";
            return;

        }


        // =====================================
        // CARGAR DASHBOARD
        // =====================================

        async function cargarDashboard() {

            try {

                const [catalogo, inscripciones] = await Promise.all([

                    peticionAPI(`${API}/cursos`),

                    peticionAPI(`${API}/estudiante/cursos`)

                ]);

                const todosLosCursos = catalogo.cursos || [];
                const misInscripciones = inscripciones.cursos || [];

                // =====================================
                // IDENTIFICAR TODOS LOS CURSOS INSCRITOS
                // =====================================

                const idsInscritos = new Set(
                    misInscripciones.map(curso =>
                        Number(curso.id_curso)
                    )
                );

                // =====================================
                // ELIMINAR INSCRIPCIONES DUPLICADAS
                // =====================================

                const cursosUnicos = new Map();

                misInscripciones.forEach(inscripcion => {

                    const id = Number(inscripcion.id_curso);

                    if (!cursosUnicos.has(id)) {
                        cursosUnicos.set(id, inscripcion);
                        return;
                    }

                    const anterior = cursosUnicos.get(id);

                    // Si existe una inscripción activa,
                    // tiene prioridad sobre una completada.

                    if (
                        inscripcion.estado === "activa" &&
                        anterior.estado !== "activa"
                    ) {
                        cursosUnicos.set(id, inscripcion);
                    }

                });

                const misCursos = Array.from(cursosUnicos.values());

                // =====================================
                // CURSOS ACTIVOS
                // =====================================

                const cursosActivos = misCursos.filter(curso =>
                    curso.estado === "activa"
                );

                // =====================================
                // CURSOS RECOMENDADOS
                // Excluir todos los cursos inscritos.
                // =====================================

                cursosRecomendados = todosLosCursos.filter(curso =>
                    !idsInscritos.has(Number(curso.id_curso))
                );

                // =====================================
                // MOSTRAR INFORMACIÓN
                // =====================================

                await mostrarCursosActivos(cursosActivos);

                mostrarCursosRecomendados(cursosRecomendados);

            } catch (error) {

                console.error("Error al cargar dashboard:", error);

                if (contenedorProgreso) {
                    contenedorProgreso.textContent =
                        "No se pudieron cargar tus cursos.";
                }

                if (contenedorRecomendados) {
                    contenedorRecomendados.textContent =
                        "No se pudieron cargar las recomendaciones.";
                }

            }

        }


        // =====================================
        // CURSOS ACTIVOS Y PROGRESO
        // =====================================

        async function mostrarCursosActivos(cursos) {

            if (!contenedorProgreso) return;

            if (cursos.length === 0) {

                contenedorProgreso.innerHTML =
                    "<p>Aún no tienes cursos en progreso. ¡Explora nuestro catálogo!</p>";

                return;
            }

            const tarjetas = await Promise.all(

                cursos.map(async curso => {

                    let porcentaje = 0;

                    try {

                        const datos = await peticionAPI(
                            `${API}/estudiante/cursos/${curso.id_curso}/progreso`
                        );

                        const niveles = datos.progreso || [];

                        if (niveles.length > 0) {

                            const suma = niveles.reduce(
                                (total, nivel) =>
                                    total + Number(nivel.porcentaje || 0),
                                0
                            );

                            porcentaje = Math.round(
                                suma / niveles.length
                            );

                        }

                    } catch (error) {

                        console.error(
                            `Error al consultar progreso del curso ${curso.id_curso}:`,
                            error
                        );

                    }

                    porcentaje = Math.max(0, Math.min(100, porcentaje));

                    return crearTarjeta(curso, porcentaje, true);

                })

            );

            contenedorProgreso.innerHTML = tarjetas.join("");

        }


        // =====================================
        // CURSOS RECOMENDADOS
        // =====================================

        function mostrarCursosRecomendados(cursos) {

            if (!contenedorRecomendados) return;

            if (cursos.length === 0) {

                contenedorRecomendados.innerHTML =
                    "<p>No hay cursos nuevos disponibles por el momento.</p>";

                return;
            }

            contenedorRecomendados.innerHTML = cursos
                .map(curso => crearTarjeta(curso, null, false))
                .join("");

        }


        // =====================================
        // CREAR TARJETAS
        // =====================================

        function crearTarjeta(curso, porcentaje, inscrito) {

            const titulo = escaparHTML(
                curso.titulo || "Curso sin título"
            );

            const descripcion = escaparHTML(
                curso.descripcion || "Sin descripción disponible."
            );

            const instructor = escaparHTML(
                curso.instructor || "NUMERA"
            );

            const precio = Number(curso.precio) || 0;

            const precioTexto = precio > 0
                ? dinero(precio)
                : "Gratis";

            const simbolo = obtenerSimbolo(curso.titulo);
            const portada = obtenerPortada(curso.titulo);

            if (inscrito) {

                return `
                    <article class="course-card">

                        <div class="course-cover ${portada}">
                            ${simbolo}
                        </div>

                        <div class="course-info">

                            <span class="course-category">
                                Mi curso
                            </span>

                            <h3>${titulo}</h3>

                            <p>${descripcion}</p>

                            <small>Instructor: ${instructor}</small>

                            <div class="course-progress">

                                <div class="progress-info">
                                    <span>Progreso</span>
                                    <strong>${porcentaje}%</strong>
                                </div>

                                <div class="progress-bar">
                                    <div style="width: ${porcentaje}%;"></div>
                                </div>

                            </div>

                            <a href="mis-cursos-estudiante.html"
                               class="course-button">
                                Continuar curso
                            </a>

                        </div>

                    </article>
                `;

            }

            return `
                <article class="course-card">

                    <div class="course-cover ${portada}">
                        ${simbolo}
                    </div>

                    <div class="course-info">

                        <span class="course-category">
                            Disponible
                        </span>

                        <h3>${titulo}</h3>

                        <p>${descripcion}</p>

                        <small>Instructor: ${instructor}</small>

                        <div class="course-price">
                            ${precioTexto}
                        </div>

                        <a href="detalle-curso.html?id=${encodeURIComponent(curso.id_curso)}"
                           class="course-button">
                            Ver curso
                        </a>

                    </div>

                </article>
            `;

        }


        // =====================================
        // SÍMBOLOS MATEMÁTICOS
        // =====================================

        function obtenerSimbolo(titulo) {

            const texto = (titulo || "").toLowerCase();

            if (texto.includes("álgebra") || texto.includes("algebra")) return "∑";
            if (texto.includes("cálculo") || texto.includes("calculo")) return "∫";
            if (texto.includes("geometría") || texto.includes("geometria")) return "△";
            if (texto.includes("trigonometría") || texto.includes("trigonometria")) return "θ";
            if (texto.includes("estadística") || texto.includes("estadistica")) return "σ";

            return "√";

        }


        function obtenerPortada(titulo) {

            const texto = (titulo || "").toLowerCase();

            if (texto.includes("álgebra") || texto.includes("algebra")) return "algebra-cover";
            if (texto.includes("cálculo") || texto.includes("calculo")) return "calculus-cover";
            if (texto.includes("geometría") || texto.includes("geometria")) return "geometry-cover";
            if (texto.includes("trigonometría") || texto.includes("trigonometria")) return "trigonometry-cover";
            if (texto.includes("estadística") || texto.includes("estadistica")) return "statistics-cover";

            return "algebra-cover";

        }


        // =====================================
        // BUSCADOR DEL INICIO
        // =====================================

        function buscarCursos() {

            if (!buscador) return;

            const termino = buscador.value.trim().toLowerCase();

            const resultados = cursosRecomendados.filter(curso => {

                const titulo = (curso.titulo || "").toLowerCase();
                const descripcion = (curso.descripcion || "").toLowerCase();
                const instructor = (curso.instructor || "").toLowerCase();

                return (
                    titulo.includes(termino) ||
                    descripcion.includes(termino) ||
                    instructor.includes(termino)
                );

            });

            mostrarCursosRecomendados(resultados);

        }

        if (botonBuscar) {
            botonBuscar.addEventListener("click", buscarCursos);
        }

        if (buscador) {

            buscador.addEventListener("input", buscarCursos);

            buscador.addEventListener("keydown", event => {

                if (event.key === "Enter") {
                    buscarCursos();
                }

            });

        }


        // =====================================
        // SEGURIDAD HTML
        // =====================================

        function escaparHTML(texto) {

            return String(texto).replace(/[&<>"']/g, caracter => {

                const entidades = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#039;"
                };

                return entidades[caracter];

            });

        }

    });

})();
