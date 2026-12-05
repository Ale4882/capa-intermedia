
const API = "http://localhost:8081/NUMERA/backend/api";

const dinero = valor =>
    new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN"
    }).format(Number(valor) || 0);

async function peticionAPI(url, opciones = {}) {
    const respuesta = await fetch(url, {
        credentials: "include",
        ...opciones,
        headers: {
            ...(opciones.body ? { "Content-Type": "application/json" } : {}),
            ...(opciones.headers || {})
        }
    });

    let datos;
    try {
        datos = await respuesta.json();
    } catch {
        throw new Error("El servidor devolvió una respuesta no válida.");
    }

    if (!respuesta.ok || datos.exito === false) {
        throw new Error(datos.mensaje || "No se pudo completar la solicitud.");
    }

    return datos;
}

/* =====================================
   MODO CLARO / OSCURO
===================================== */

const themeButton = document.getElementById("themeButton");

if (themeButton) {
    const savedTheme = localStorage.getItem("numeraDarkMode");

    if (savedTheme === "true") {
        document.body.classList.add("dark-mode");
    }

    themeButton.textContent =
        document.body.classList.contains("dark-mode") ? "☀" : "☾";

    themeButton.addEventListener("click", () => {
        document.body.classList.toggle("dark-mode");

        const darkMode = document.body.classList.contains("dark-mode");
        localStorage.setItem("numeraDarkMode", String(darkMode));
        themeButton.textContent = darkMode ? "☀" : "☾";
    });
}

/* =====================================
   BUSCADOR DEL CATÁLOGO
===================================== */

const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

if (searchInput && searchButton) {
    searchButton.addEventListener("click", filtrarCatalogo);

    searchInput.addEventListener("input", filtrarCatalogo);

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            filtrarCatalogo();
        }
    });
}

/* =====================================
   CATÁLOGO DINÁMICO DE CURSOS
===================================== */

const courseGrid = document.getElementById("courseGrid");

let cursosCatalogo = [];

if (courseGrid) {
    cargarCatalogoCursos();
}

async function cargarCatalogoCursos() {
    const estado = document.getElementById("catalogoEstado");

    try {
        const datos = await peticionAPI(`${API}/cursos`);

        cursosCatalogo = Array.isArray(datos)
            ? datos
            : datos.cursos || datos.data || [];

        if (!Array.isArray(cursosCatalogo)) {
            throw new Error("El servidor devolvió un catálogo no válido.");
        }

        if (cursosCatalogo.length === 0) {
            courseGrid.innerHTML =
                "<p>No hay cursos disponibles por el momento.</p>";
            return;
        }

        mostrarCursos(cursosCatalogo);

    } catch (error) {
        console.error("Error al cargar el catálogo:", error);

        courseGrid.innerHTML = "";

        const mensaje = document.createElement("p");
        mensaje.textContent =
            "No fue posible cargar los cursos. " + error.message;

        courseGrid.appendChild(mensaje);
    }
}

function mostrarCursos(cursos) {
    courseGrid.innerHTML = "";

    if (!cursos.length) {
        const mensaje = document.createElement("p");
        mensaje.textContent = "No se encontraron cursos.";
        courseGrid.appendChild(mensaje);
        return;
    }

    cursos.forEach(curso => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "course-card";
        tarjeta.dataset.idCurso = curso.id_curso;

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

        const informacion = document.createElement("div");
        informacion.className = "course-info";

        const categoria = document.createElement("span");
        categoria.className = "course-category";

        const categorias = Array.isArray(curso.categorias)
            ? curso.categorias
            : [];

        categoria.textContent =
            categorias.length
                ? categorias.map(c =>
                    c.nombre || c.nombre_categoria || ""
                ).filter(Boolean).join(", ")
                : "Matemáticas";

        const titulo = document.createElement("h3");
        titulo.textContent = curso.titulo || "Curso sin título";

        const instructor = document.createElement("small");
        instructor.textContent =
            "Instructor: " + (curso.instructor || "NUMERA");

        const descripcion = document.createElement("p");
        descripcion.textContent =
            curso.descripcion || "Sin descripción disponible.";

        const precio = document.createElement("div");
        precio.className = "course-price";

        const monto = Number(curso.precio) || 0;
        precio.textContent = monto > 0 ? dinero(monto) : "Gratis";

        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "course-button";
        boton.textContent = "Ver curso";

        boton.addEventListener("click", () => {
            window.location.href =
                "detalle-curso.html?id=" +
                encodeURIComponent(curso.id_curso);
        });

        informacion.append(
            categoria,
            titulo,
            instructor,
            descripcion,
            precio,
            boton
        );

        tarjeta.append(portada, informacion);
        courseGrid.appendChild(tarjeta);
    });
}

function filtrarCatalogo() {
    if (!searchInput) return;

    const busqueda = searchInput.value
        .trim()
        .toLowerCase();

    const resultados = cursosCatalogo.filter(curso => {
        const titulo = (curso.titulo || "").toLowerCase();
        const descripcion = (curso.descripcion || "").toLowerCase();
        const instructor = (curso.instructor || "").toLowerCase();

        return (
            titulo.includes(busqueda) ||
            descripcion.includes(busqueda) ||
            instructor.includes(busqueda)
        );
    });

    mostrarCursos(resultados);
}

/* =====================================
   INICIO DE SESIÓN
===================================== */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    const loginMessage = document.getElementById("loginMessage");
    const loginButton = document.getElementById("loginButton");

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const identificador =
            document.getElementById("email").value.trim();

        const contrasena =
            document.getElementById("password").value;

        loginMessage.textContent = "";
        loginButton.disabled = true;
        loginButton.textContent = "Iniciando sesión...";

        try {
            const datos = await peticionAPI(`${API}/auth/login`, {
                method: "POST",
                body: JSON.stringify({ identificador, contrasena })
            });

            loginMessage.textContent = datos.mensaje || "Sesión iniciada.";
            loginMessage.style.color = "#198754";

            const destinos = {
                estudiante: "estudiante.html",
                instructor: "profesor.html",
                administrador: "admin.html"
            };

            const destino = destinos[datos.usuario?.rol];

            if (!destino) {
                throw new Error("No se encontró un panel para este usuario.");
            }

            setTimeout(() => {
                window.location.href = destino;
            }, 500);

        } catch (error) {
            loginMessage.textContent = error.message;
            loginMessage.style.color = "#dc3545";
        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Iniciar sesión";
        }
    });
}

/* =====================================
   CERRAR SESIÓN
===================================== */

const botonCerrarSesion = document.getElementById("cerrarSesion");

if (botonCerrarSesion) {
    botonCerrarSesion.addEventListener("click", async event => {
        event.preventDefault();

        try {
            await peticionAPI(`${API}/auth/logout`, {
                method: "POST"
            });

            window.location.href = "login.html";
        } catch (error) {
            alert(error.message || "No se pudo cerrar la sesión.");
        }
    });
}

/* =====================================
   DETALLE DINÁMICO DEL CURSO
===================================== */

const detalleTitulo = document.getElementById("detalleTitulo");

if (detalleTitulo) {
    cargarDetalleCurso();
}

async function cargarDetalleCurso() {
    const parametros = new URLSearchParams(window.location.search);
    const idCurso = Number(parametros.get("id"));

    const estado = document.getElementById("detalleEstado");
    const errorElemento = document.getElementById("detalleError");
    const nivelesContenedor = document.getElementById("detalleNiveles");
    const botonComprar = document.getElementById("comprarCursoBtn");

    if (!Number.isInteger(idCurso) || idCurso <= 0) {
        estado.textContent = "No se indicó un curso válido.";
        nivelesContenedor.innerHTML = "";
        return;
    }

    try {
        const [datosCurso, datosNiveles] = await Promise.all([
            peticionAPI(`${API}/cursos/${idCurso}`),
            peticionAPI(`${API}/cursos/${idCurso}/niveles`)
        ]);

        const curso = datosCurso.curso || datosCurso;
        const niveles = datosNiveles.niveles || [];

        if (!curso || !curso.id_curso) {
            throw new Error("No se encontró la información del curso.");
        }

        document.getElementById("detalleTitulo").textContent =
            curso.titulo || "Curso sin título";

        document.getElementById("detalleDescripcion").textContent =
            curso.descripcion || "Este curso aún no tiene descripción.";

        document.getElementById("detalleCategoria").textContent =
            curso.categoria || curso.nombre_categoria || "CURSO";

        document.getElementById("detalleInstructor").textContent =
            "Instructor: " +
            (curso.nombre_instructor || curso.instructor || "NUMERA");

        document.getElementById("detalleMeta").textContent =
            `${niveles.length} niveles disponibles`;

        const precioPorNivel = Number(curso.precio_por_nivel) === 1;
        const precioCurso = Number(curso.precio || 0);

        document.getElementById("detalleEtiquetaPrecio").textContent =
            precioPorNivel ? "Precio por nivel" : "Precio del curso";

        document.getElementById("detallePrecio").textContent =
            precioPorNivel
                ? (niveles.length ? `Desde ${dinero(Math.min(...niveles.map(n => Number(n.precio) || 0)))}` : "Consultar niveles")
                : dinero(precioCurso);

        nivelesContenedor.innerHTML = "";

        if (!niveles.length) {
            nivelesContenedor.textContent =
                "Este curso todavía no tiene niveles disponibles.";
        }

        niveles.forEach((nivel, indice) => {
            const tarjeta = document.createElement("div");
            tarjeta.className = "course-level";

            const informacion = document.createElement("div");

            const titulo = document.createElement("strong");
            titulo.textContent =
                `Nivel ${nivel.orden || indice + 1} · ${nivel.titulo}`;

            const descripcion = document.createElement("p");
            descripcion.textContent = nivel.descripcion || "";

            informacion.append(titulo, descripcion);
            tarjeta.appendChild(informacion);

            if (precioPorNivel) {
                const comprarNivel = document.createElement("button");
                comprarNivel.type = "button";
                comprarNivel.className = "primary-btn";
                comprarNivel.textContent =
                    `Comprar · ${dinero(nivel.precio)}`;

                comprarNivel.addEventListener("click", () => {
                    irACompra(idCurso, "nivel", nivel.id_nivel);
                });

                tarjeta.appendChild(comprarNivel);
            }

            nivelesContenedor.appendChild(tarjeta);
        });

        if (!precioPorNivel) {
    botonComprar.hidden = false;

    if (precioCurso <= 0) {
        // INSCRIPCIÓN GRATUITA
        botonComprar.href = "#";
        botonComprar.textContent = "Inscribirme gratis";

        botonComprar.onclick = async event => {
            event.preventDefault();

            const textoOriginal = botonComprar.textContent;

            botonComprar.disabled = true;
            botonComprar.textContent = "Inscribiendo...";

            try {
                const resultado = await peticionAPI(
                    `${API}/estudiante/cursos/${idCurso}/inscripcion`,
                    {
                        method: "POST"
                    }
                );

                alert(
                    resultado.mensaje ||
                    "¡Inscripción completada! Ya puedes acceder al curso."
                );

                window.location.href = "mis-cursos-estudiante.html";

            } catch (error) {
                alert(error.message);

                botonComprar.disabled = false;
                botonComprar.textContent = textoOriginal;
            }
        };

    } else {
        // CURSO DE PAGO: STRIPE
        botonComprar.onclick = null;

        botonComprar.href =
            `compra.html?id_curso=${idCurso}&concepto=curso_completo`;

        botonComprar.textContent =
            `Inscribirme · ${dinero(precioCurso)}`;
    }

} else {
    botonComprar.hidden = true;
}

        estado.textContent = "";

    } catch (error) {
        estado.textContent = "No fue posible cargar el curso.";
        errorElemento.textContent = error.message;
        console.error("Detalle del curso:", error);
    }
}

function irACompra(idCurso, concepto, idNivel = null) {
    let url =
        `compra.html?id_curso=${encodeURIComponent(idCurso)}` +
        `&concepto=${encodeURIComponent(concepto)}`;

    if (idNivel !== null) {
        url += `&id_nivel=${encodeURIComponent(idNivel)}`;
    }

    window.location.href = url;
}

/* =====================================
   PÁGINA DE COMPRA Y STRIPE CHECKOUT
===================================== */

const botonConfirmarCompra =
    document.getElementById("confirmarCompraBtn");

if (botonConfirmarCompra) {
    prepararPaginaCompra();
}

async function prepararPaginaCompra() {
    const parametros = new URLSearchParams(window.location.search);

    const idCurso = Number(parametros.get("id_curso"));
    const concepto = parametros.get("concepto");
    const idNivel = parametros.has("id_nivel")
        ? Number(parametros.get("id_nivel"))
        : null;

    const mensaje = document.getElementById("compraMensaje");
    const boton = document.getElementById("confirmarCompraBtn");
    const regresar = document.getElementById("regresarDetalle");

    regresar.href = `detalle-curso.html?id=${encodeURIComponent(idCurso || "")}`;

    // Regreso desde Stripe: verificar el pago en el backend.
    if (parametros.get("resultado") === "exito") {
        await confirmarRegresoStripe(parametros);
        return;
    }

    if (parametros.get("resultado") === "cancelado") {
        mensaje.textContent =
            "El pago fue cancelado. No se realizó ningún cobro.";
        mensaje.style.color = "#dc3545";
        history.replaceState({}, "", "compra.html" +
            `?id_curso=${idCurso}&concepto=${concepto}` +
            (idNivel ? `&id_nivel=${idNivel}` : ""));
    }

    if (
        !Number.isInteger(idCurso) || idCurso <= 0 ||
        !["curso_completo", "nivel"].includes(concepto) ||
        (concepto === "nivel" &&
            (!Number.isInteger(idNivel) || idNivel <= 0))
    ) {
        mensaje.textContent = "Los datos de la compra no son válidos.";
        boton.disabled = true;
        return;
    }

    try {
        const [datosCurso, datosNiveles] = await Promise.all([
            peticionAPI(`${API}/cursos/${idCurso}`),
            peticionAPI(`${API}/cursos/${idCurso}/niveles`)
        ]);

        const curso = datosCurso.curso || datosCurso;
        const niveles = datosNiveles.niveles || [];

        let tituloCompra = curso.titulo || "Curso NUMERA";
        let monto = Number(curso.precio || 0);
        let descripcion = "Curso completo";

        if (concepto === "nivel") {
            const nivel = niveles.find(n =>
                Number(n.id_nivel) === idNivel
            );

            if (!nivel) {
                throw new Error("El nivel seleccionado no está disponible.");
            }

            tituloCompra += ` · ${nivel.titulo}`;
            monto = Number(nivel.precio || 0);
            descripcion = `Nivel: ${nivel.titulo}`;
        }

        if (!Number.isFinite(monto) || monto <= 0) {
            throw new Error("El precio de esta compra no es válido.");
        }

        document.getElementById("compraTitulo").textContent = tituloCompra;
        document.getElementById("compraConcepto").textContent = descripcion;
        document.getElementById("compraTipo").textContent =
            concepto === "nivel" ? "Nivel individual" : "Curso completo";
        document.getElementById("compraTotal").textContent = dinero(monto);

        boton.disabled = false;

        boton.addEventListener("click", async () => {
            boton.disabled = true;
            boton.textContent = "Conectando con Stripe...";
            mensaje.textContent = "";

            try {
                const datos = await peticionAPI(
                    `${API}/estudiante/compras/checkout`,
                    {
                        method: "POST",
                        body: JSON.stringify({
                            id_curso: idCurso,
                            concepto,
                            id_nivel: concepto === "nivel" ? idNivel : null
                        })
                    }
                );

                if (!datos.url_pago) {
                    throw new Error("El servidor no devolvió el enlace de pago.");
                }

                window.location.href = datos.url_pago;

            } catch (error) {
                mensaje.textContent = error.message;
                mensaje.style.color = "#dc3545";
                boton.disabled = false;
                boton.textContent = "Reintentar pago";
            }
        });

    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.style.color = "#dc3545";
        boton.disabled = true;
    }
}

/* =====================================
   CONFIRMAR REGRESO DE STRIPE
===================================== */

async function confirmarRegresoStripe(parametros) {
    const mensaje = document.getElementById("compraMensaje");
    const boton = document.getElementById("confirmarCompraBtn");

    const idCompra = Number(parametros.get("compra_id"));
    const sessionId = parametros.get("session_id");

    boton.disabled = true;
    boton.textContent = "Verificando pago...";
    mensaje.textContent = "Estamos verificando tu pago con Stripe.";

    if (!Number.isInteger(idCompra) || idCompra <= 0 || !sessionId) {
        mensaje.textContent = "No se recibieron los datos de confirmación.";
        mensaje.style.color = "#dc3545";
        return;
    }

    try {
        const resultado = await peticionAPI(
            `${API}/estudiante/compras/confirmar/${idCompra}?session_id=${encodeURIComponent(sessionId)}`
        );

        mensaje.textContent =
            resultado.mensaje || "¡Pago confirmado! Ya tienes acceso al curso.";
        mensaje.style.color = "#198754";

        document.getElementById("compraTitulo").textContent =
            "¡Compra completada!";

        document.getElementById("compraConcepto").textContent =
            "Tu inscripción se registró correctamente.";

        document.getElementById("compraTipo").textContent = "Pagado";

        document.getElementById("compraTotal").textContent = "";

        boton.textContent = "Ir a mis cursos";
        boton.disabled = false;

        boton.addEventListener("click", () => {
            window.location.href = "mis-cursos-estudiante.html";
        }, { once: true });

        document.getElementById("regresarDetalle").hidden = true;

    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.style.color = "#dc3545";
        boton.textContent = "Reintentar verificación";
        boton.disabled = false;

        boton.addEventListener("click", () => {
            confirmarRegresoStripe(parametros);
        }, { once: true });
    }
}
