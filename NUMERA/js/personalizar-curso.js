
const API_PERSONALIZAR = "http://localhost:8081/NUMERA/backend/api";

let idCursoPersonalizar = null;

document.addEventListener("DOMContentLoaded", () => {
    inicializarPersonalizacionCurso();
});

// ======================================
// INICIALIZAR
// ======================================

async function inicializarPersonalizacionCurso() {
    const parametros = new URLSearchParams(window.location.search);
    const idCurso = Number(parametros.get("id"));

    if (!Number.isInteger(idCurso) || idCurso <= 0) {
        mostrarErrorCurso("No se recibió un ID de curso válido.");
        return;
    }

    idCursoPersonalizar = idCurso;

    try {
        await verificarSesionPersonalizacion();
        await cargarInformacionCurso(idCurso);
        configurarControlesNiveles();
        await cargarNivelesCurso(idCurso);
    } catch (error) {
        console.error("Error al cargar personalización:", error);
        mostrarErrorCurso(error.message);
    }
}

// ======================================
// PETICIONES API
// ======================================

async function peticionAPIPersonalizar(endpoint, metodo = "GET", datos = null) {
    const opciones = {
        method: metodo,
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(
        `${API_PERSONALIZAR}${endpoint}`,
        opciones
    );

    let resultado;

    try {
        resultado = await respuesta.json();
    } catch {
        throw new Error("El servidor devolvió una respuesta no válida.");
    }

    if (!respuesta.ok || resultado.exito === false) {
        throw new Error(
            resultado.mensaje || "No se pudo completar la operación."
        );
    }

    return resultado;
}

async function consultarAPIPersonalizar(endpoint) {
    return peticionAPIPersonalizar(endpoint);
}

// ======================================
// SESIÓN
// ======================================

async function verificarSesionPersonalizacion() {
    const datos = await consultarAPIPersonalizar("/auth/sesion");

    if (!datos.usuario) {
        window.location.href = "login.html";
        throw new Error("Debes iniciar sesión.");
    }

    if (datos.usuario.rol !== "instructor") {
        const destinos = {
            estudiante: "estudiante.html",
            administrador: "admin.html"
        };

        window.location.href =
            destinos[datos.usuario.rol] || "login.html";

        throw new Error("No tienes permisos para administrar cursos.");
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
// INFORMACIÓN DEL CURSO
// ======================================

async function cargarInformacionCurso(idCurso) {
    const datos = await consultarAPIPersonalizar(
        `/cursos/${idCurso}`
    );

    const curso = datos.curso || datos;

    if (!curso || !curso.id_curso) {
        throw new Error("No se encontró el curso solicitado.");
    }

    document.getElementById("tituloCurso").textContent =
        curso.titulo || "Curso sin título";

    document.getElementById("descripcionCurso").textContent =
        curso.descripcion || "Este curso todavía no tiene descripción.";

    document.title =
        `${curso.titulo || "Curso"} | Personalizar curso`;

    document.getElementById("estadoCurso").textContent =
        Number(curso.publicado) === 1
            ? "Estado: Publicado"
            : "Estado: Borrador";
}

// ======================================
// CONTROLES DE NIVELES
// ======================================

function configurarControlesNiveles() {
    const contenedor = document.getElementById("contenedorNiveles");

    let controles = document.getElementById("controlesNiveles");

    if (controles) return;

    controles = document.createElement("div");
    controles.id = "controlesNiveles";
    controles.className = "section-head";

    const titulo = document.createElement("h2");
    titulo.textContent = "Niveles del curso";

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn-primary";
    boton.textContent = "+ Agregar nivel";

    boton.addEventListener("click", () => {
        mostrarFormularioNivel();
    });

    controles.append(titulo, boton);

    contenedor.parentNode.insertBefore(controles, contenedor);
}

// ======================================
// CONSULTAR NIVELES
// ======================================

async function cargarNivelesCurso(idCurso) {
    const contenedor = document.getElementById("contenedorNiveles");

    try {
        const datos = await consultarAPIPersonalizar(
            `/profesor/cursos/${idCurso}/niveles`
        );

        const niveles = Array.isArray(datos)
            ? datos
            : datos.niveles || datos.data || [];

        contenedor.innerHTML = "";

        if (!Array.isArray(niveles) || niveles.length === 0) {
            mostrarSinNiveles(contenedor);
            return;
        }

        for (const nivel of niveles) {
            const tarjeta = crearTarjetaNivel(nivel);
            contenedor.appendChild(tarjeta);

            await cargarContenidosNivel(
                nivel.id_nivel,
                tarjeta.querySelector(".lista-contenidos")
            );
        }

    } catch (error) {
        console.error("Error al cargar niveles:", error);

        contenedor.innerHTML = "";

        const mensaje = document.createElement("div");
        mensaje.className = "content-card";
        mensaje.textContent =
            "No se pudieron cargar los niveles: " + error.message;

        contenedor.appendChild(mensaje);
    }
}

// ======================================
// TARJETA DE NIVEL
// ======================================

function crearTarjetaNivel(nivel) {
    const tarjeta = document.createElement("section");
    tarjeta.className = "content-card";

    const encabezado = document.createElement("div");
    encabezado.className = "section-head";

    const informacion = document.createElement("div");

    const titulo = document.createElement("h2");
    titulo.textContent = nivel.orden
        ? `Nivel ${nivel.orden} · ${nivel.titulo || "Sin título"}`
        : nivel.titulo || "Nivel sin título";

    const descripcion = document.createElement("p");
    descripcion.textContent =
        nivel.descripcion || "Sin descripción disponible.";

    const precio = document.createElement("p");
    precio.textContent =
        `Precio: $${Number(nivel.precio || 0).toFixed(2)}`;

    informacion.append(titulo, descripcion, precio);

    const acciones = document.createElement("div");
    acciones.className = "acciones-nivel";

    const estado = document.createElement("span");
    estado.className = "course-category";

    const activo = Number(nivel.activo) === 1;
    estado.textContent = activo ? "Activo" : "Inactivo";

    const botonEditar = document.createElement("button");
    botonEditar.type = "button";
    botonEditar.className = "btn-secondary";
    botonEditar.textContent = "Editar";

    botonEditar.addEventListener("click", () => {
        mostrarFormularioNivel(nivel, tarjeta);
    });

    const botonEstado = document.createElement("button");
    botonEstado.type = "button";
    botonEstado.className = "btn-secondary";
    botonEstado.textContent = activo ? "Desactivar" : "Activar";

    botonEstado.addEventListener("click", () => {
        cambiarEstadoNivel(nivel);
    });

    acciones.append(estado, botonEditar, botonEstado);
    encabezado.append(informacion, acciones);

    const separador = document.createElement("div");
    separador.className = "lesson-editor";

    const encabezadoContenidos = document.createElement("div");
    encabezadoContenidos.className = "section-head";

    const subtitulo = document.createElement("h3");
    subtitulo.textContent = "Lecciones y recursos";

    const botonAgregarContenido = document.createElement("button");
    botonAgregarContenido.type = "button";
    botonAgregarContenido.className = "btn-primary";
    botonAgregarContenido.textContent = "+ Agregar contenido";

    botonAgregarContenido.addEventListener("click", () => {
        mostrarFormularioContenido(nivel.id_nivel, null, tarjeta);
    });

    encabezadoContenidos.append(subtitulo, botonAgregarContenido);

    const lista = document.createElement("div");
    lista.className = "lista-contenidos";
    lista.textContent = "Cargando contenidos...";

    separador.appendChild(encabezadoContenidos);
    tarjeta.append(encabezado, separador, lista);

    return tarjeta;
}

// ======================================
// FORMULARIO DE NIVEL
// ======================================

function mostrarFormularioNivel(nivel = null, tarjetaReferencia = null) {
    document.getElementById("formularioNivel")?.remove();

    const esEdicion = nivel !== null;

    const formulario = document.createElement("form");
    formulario.id = "formularioNivel";
    formulario.className = "content-card";

    const titulo = document.createElement("h2");
    titulo.textContent = esEdicion ? "Editar nivel" : "Agregar nivel";

    const grupoTitulo = crearCampoNivel(
        "Título del nivel",
        "titulo",
        "text",
        nivel?.titulo || ""
    );

    const grupoDescripcion = crearCampoNivel(
        "Descripción",
        "descripcion",
        "textarea",
        nivel?.descripcion || ""
    );

    const grupoOrden = crearCampoNivel(
        "Orden del nivel",
        "orden",
        "number",
        nivel?.orden || obtenerSiguienteOrden()
    );

    const grupoPrecio = crearCampoNivel(
        "Precio",
        "precio",
        "number",
        nivel?.precio ?? 0
    );

    grupoOrden.querySelector("input").min = "1";
    grupoOrden.querySelector("input").step = "1";

    grupoPrecio.querySelector("input").min = "0";
    grupoPrecio.querySelector("input").step = "0.01";

    const acciones = document.createElement("div");
    acciones.className = "section-head";

    const botonGuardar = document.createElement("button");
    botonGuardar.type = "submit";
    botonGuardar.className = "btn-primary";
    botonGuardar.textContent = esEdicion ? "Guardar cambios" : "Crear nivel";

    const botonCancelar = document.createElement("button");
    botonCancelar.type = "button";
    botonCancelar.className = "btn-secondary";
    botonCancelar.textContent = "Cancelar";
    botonCancelar.addEventListener("click", () => formulario.remove());

    acciones.append(botonCancelar, botonGuardar);

    formulario.append(
        titulo,
        grupoTitulo,
        grupoDescripcion,
        grupoOrden,
        grupoPrecio,
        acciones
    );

    if (tarjetaReferencia) {
        tarjetaReferencia.parentNode.insertBefore(
            formulario,
            tarjetaReferencia
        );
    } else {
        const contenedor = document.getElementById("contenedorNiveles");
        contenedor.parentNode.insertBefore(formulario, contenedor);
    }

    formulario.scrollIntoView({ behavior: "smooth", block: "center" });

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const datos = {
            titulo: formulario.elements.titulo.value.trim(),
            descripcion: formulario.elements.descripcion.value.trim() || null,
            orden: Number(formulario.elements.orden.value),
            precio: Number(formulario.elements.precio.value)
        };

        if (
            !datos.titulo ||
            !Number.isInteger(datos.orden) ||
            datos.orden <= 0 ||
            !Number.isFinite(datos.precio) ||
            datos.precio < 0
        ) {
            alert("Verifica el título, el orden y el precio del nivel.");
            return;
        }

        botonGuardar.disabled = true;
        botonGuardar.textContent = "Guardando...";

        try {
            if (esEdicion) {
                await peticionAPIPersonalizar(
                    `/niveles/${nivel.id_nivel}`,
                    "PUT",
                    datos
                );
            } else {
                await peticionAPIPersonalizar(
                    `/cursos/${idCursoPersonalizar}/niveles`,
                    "POST",
                    datos
                );
            }

            formulario.remove();
            alert(esEdicion
                ? "Nivel actualizado correctamente."
                : "Nivel creado correctamente."
            );

            await cargarNivelesCurso(idCursoPersonalizar);

        } catch (error) {
            console.error("Error al guardar nivel:", error);
            alert(error.message);

            botonGuardar.disabled = false;
            botonGuardar.textContent =
                esEdicion ? "Guardar cambios" : "Crear nivel";
        }
    });
}

function crearCampoNivel(etiquetaTexto, nombre, tipo, valor) {
    const grupo = document.createElement("div");
    grupo.className = "form-group";

    const etiqueta = document.createElement("label");
    etiqueta.textContent = etiquetaTexto;
    etiqueta.htmlFor = `nivel-${nombre}`;

    let campo;

    if (tipo === "textarea") {
        campo = document.createElement("textarea");
        campo.rows = 3;
    } else {
        campo = document.createElement("input");
        campo.type = tipo;
    }

    campo.id = `nivel-${nombre}`;
    campo.name = nombre;
    campo.required = nombre !== "descripcion";
    campo.value = valor;

    grupo.append(etiqueta, campo);
    return grupo;
}

function obtenerSiguienteOrden() {
    const tarjetas = document.querySelectorAll(
        "#contenedorNiveles > .content-card"
    );

    let mayorOrden = 0;

    tarjetas.forEach((tarjeta) => {
        const texto = tarjeta.querySelector("h2")?.textContent || "";
        const coincidencia = texto.match(/Nivel\s+(\d+)/i);

        if (coincidencia) {
            mayorOrden = Math.max(mayorOrden, Number(coincidencia[1]));
        }
    });

    return mayorOrden + 1;
}

// ======================================
// ACTIVAR / DESACTIVAR NIVEL
// ======================================

async function cambiarEstadoNivel(nivel) {
    const activo = Number(nivel.activo) === 1;

    if (!confirm(
        activo
            ? "¿Deseas desactivar este nivel?"
            : "¿Deseas activar este nivel?"
    )) {
        return;
    }

    try {
        await peticionAPIPersonalizar(
            `/niveles/${nivel.id_nivel}/estado`,
            "PATCH",
            { activo: activo ? 0 : 1 }
        );

        alert("Estado del nivel actualizado correctamente.");
        await cargarNivelesCurso(idCursoPersonalizar);

    } catch (error) {
        console.error("Error al cambiar estado:", error);
        alert(error.message);
    }
}

// ======================================
// CONSULTAR CONTENIDOS
// ======================================

async function cargarContenidosNivel(idNivel, contenedor) {
    try {
        const datos = await consultarAPIPersonalizar(
            `/niveles/${idNivel}/contenidos`
        );

        const contenidos = Array.isArray(datos)
            ? datos
            : datos.contenidos || datos.contenido || datos.data || [];

        contenedor.innerHTML = "";

        if (!Array.isArray(contenidos) || contenidos.length === 0) {
            const vacio = document.createElement("p");
            vacio.textContent = "Todavía no hay lecciones en este nivel.";
            contenedor.appendChild(vacio);
            return;
        }

        contenidos.forEach((contenido, indice) => {
            contenedor.appendChild(
                crearElementoContenido(contenido, indice, idNivel)
            );
        });

    } catch (error) {
        console.error(
            `Error al cargar contenidos del nivel ${idNivel}:`,
            error
        );

        contenedor.textContent =
            "No se pudieron cargar los contenidos de este nivel.";
    }
}

// ======================================
// MOSTRAR CONTENIDO
// ======================================

function crearElementoContenido(contenido, indice, idNivel) {
    const elemento = document.createElement("div");
    elemento.className = "lesson-editor";

    const informacion = document.createElement("div");

    const etiqueta = document.createElement("span");
    etiqueta.className = "badge";
    etiqueta.textContent = contenido.tipo || "Contenido";

    const titulo = document.createElement("h3");
    titulo.textContent =
        contenido.titulo || `Lección ${indice + 1}`;

    const descripcion = document.createElement("p");
    descripcion.textContent =
        contenido.descripcion || "Sin descripción.";

    informacion.append(etiqueta, titulo, descripcion);

    const acciones = document.createElement("div");
    acciones.className = "acciones-contenido";

    const botonEditar = document.createElement("button");
    botonEditar.type = "button";
    botonEditar.className = "btn-secondary";
    botonEditar.textContent = "Editar";

    botonEditar.addEventListener("click", () => {
        const tarjeta = elemento.closest(".content-card");

        mostrarFormularioContenido(
            idNivel,
            contenido,
            tarjeta,
            elemento
        );
    });

    const botonEliminar = document.createElement("button");
    botonEliminar.type = "button";
    botonEliminar.className = "btn-secondary";
    botonEliminar.textContent = "Eliminar";

    botonEliminar.addEventListener("click", () => {
        eliminarContenido(contenido, idNivel);
    });

    acciones.append(botonEditar, botonEliminar);
    elemento.append(informacion, acciones);

    return elemento;
}

// ======================================
// FORMULARIO DE CONTENIDO
// ======================================

function mostrarFormularioContenido(
    idNivel,
    contenido = null,
    tarjetaNivel,
    elementoReferencia = null
) {
    document.getElementById("formularioContenido")?.remove();

    const esEdicion = contenido !== null;

    const formulario = document.createElement("form");
    formulario.id = "formularioContenido";
    formulario.className = "content-card";

    const tituloFormulario = document.createElement("h3");
    tituloFormulario.textContent = esEdicion
        ? "Editar lección o recurso"
        : "Agregar lección o recurso";

    // Tipo de contenido
    const grupoTipo = document.createElement("div");
    grupoTipo.className = "form-group";

    const etiquetaTipo = document.createElement("label");
    etiquetaTipo.textContent = "Tipo de contenido";
    etiquetaTipo.htmlFor = "contenido-tipo";

    const selectTipo = document.createElement("select");
    selectTipo.id = "contenido-tipo";
    selectTipo.name = "tipo";
    selectTipo.required = true;

    const tipos = [
        ["video", "Video"],
        ["texto", "Texto"],
        ["pdf", "PDF"],
        ["imagen", "Imagen"],
        ["enlace", "Enlace"]
    ];

    tipos.forEach(([valor, texto]) => {
        const opcion = document.createElement("option");
        opcion.value = valor;
        opcion.textContent = texto;
        selectTipo.appendChild(opcion);
    });

    selectTipo.value = contenido?.tipo || "texto";

    grupoTipo.append(etiquetaTipo, selectTipo);

    const grupoTitulo = crearCampoContenido(
        "Título",
        "titulo",
        "text",
        contenido?.titulo || ""
    );

    const grupoDescripcion = crearCampoContenido(
        "Descripción",
        "descripcion",
        "textarea",
        contenido?.descripcion || ""
    );

    const grupoOrden = crearCampoContenido(
        "Orden",
        "orden",
        "number",
        contenido?.orden || 1
    );

    grupoOrden.querySelector("input").min = "1";
    grupoOrden.querySelector("input").step = "1";

    const grupoURL = crearCampoContenido(
        "URL externa",
        "url_externa",
        "url",
        contenido?.url_externa || ""
    );

    const grupoRuta = crearCampoContenido(
        "Ruta del archivo",
        "ruta_archivo",
        "text",
        contenido?.ruta_archivo || ""
    );

    const grupoTexto = crearCampoContenido(
        "Texto de la lección",
        "texto_contenido",
        "textarea",
        contenido?.texto_contenido || ""
    );

    const ayuda = document.createElement("p");
    ayuda.textContent =
        "Para videos, enlaces, PDF e imágenes proporciona una URL o ruta. Para contenido de tipo texto, escribe el contenido de la lección.";

    // Mostrar campos según el tipo seleccionado
    function actualizarCamposContenido() {
        const tipo = selectTipo.value;

        grupoURL.hidden = tipo === "texto";
        grupoRuta.hidden = tipo === "texto";
        grupoTexto.hidden = tipo !== "texto";

        grupoTexto.querySelector("textarea").required = tipo === "texto";
    }

    selectTipo.addEventListener("change", actualizarCamposContenido);
    actualizarCamposContenido();

    const acciones = document.createElement("div");
    acciones.className = "section-head";

    const botonGuardar = document.createElement("button");
    botonGuardar.type = "submit";
    botonGuardar.className = "btn-primary";
    botonGuardar.textContent = esEdicion
        ? "Guardar cambios"
        : "Agregar contenido";

    const botonCancelar = document.createElement("button");
    botonCancelar.type = "button";
    botonCancelar.className = "btn-secondary";
    botonCancelar.textContent = "Cancelar";

    botonCancelar.addEventListener("click", () => {
        formulario.remove();
    });

    acciones.append(botonCancelar, botonGuardar);

    formulario.append(
        tituloFormulario,
        grupoTipo,
        grupoTitulo,
        grupoDescripcion,
        grupoOrden,
        grupoURL,
        grupoRuta,
        grupoTexto,
        ayuda,
        acciones
    );

    if (elementoReferencia) {
        elementoReferencia.parentNode.insertBefore(
            formulario,
            elementoReferencia
        );
    } else {
        const lista = tarjetaNivel.querySelector(".lista-contenidos");
        tarjetaNivel.insertBefore(formulario, lista);
    }

    formulario.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const tipo = selectTipo.value;
        const url = formulario.elements.url_externa.value.trim();
        const ruta = formulario.elements.ruta_archivo.value.trim();
        const texto = formulario.elements.texto_contenido.value.trim();

        const datos = {
            tipo,
            titulo: formulario.elements.titulo.value.trim(),
            descripcion:
                formulario.elements.descripcion.value.trim() || null,
            ruta_archivo: tipo === "texto" ? null : (ruta || null),
            url_externa: tipo === "texto" ? null : (url || null),
            texto_contenido: tipo === "texto" ? (texto || null) : null,
            orden: Number(formulario.elements.orden.value)
        };

        if (!datos.titulo) {
            alert("El título es obligatorio.");
            return;
        }

        if (!Number.isInteger(datos.orden) || datos.orden <= 0) {
            alert("El orden debe ser un entero positivo.");
            return;
        }

        if (tipo === "texto" && !texto) {
            alert("Debes escribir el texto de la lección.");
            return;
        }

        if (tipo !== "texto" && !url && !ruta) {
            alert("Debes proporcionar una URL externa o una ruta de archivo.");
            return;
        }

        if (
            url &&
            !validarURLContenido(url)
        ) {
            alert("La URL externa no tiene un formato válido.");
            return;
        }

        botonGuardar.disabled = true;
        botonGuardar.textContent = "Guardando...";

        try {
            if (esEdicion) {
                await peticionAPIPersonalizar(
                    `/contenidos/${contenido.id_contenido}`,
                    "PUT",
                    datos
                );
            } else {
                await peticionAPIPersonalizar(
                    `/niveles/${idNivel}/contenidos`,
                    "POST",
                    datos
                );
            }

            formulario.remove();

            alert(esEdicion
                ? "Contenido actualizado correctamente."
                : "Contenido agregado correctamente."
            );

            await cargarContenidosNivel(
                idNivel,
                tarjetaNivel.querySelector(".lista-contenidos")
            );

        } catch (error) {
            console.error("Error al guardar contenido:", error);
            alert(error.message);

            botonGuardar.disabled = false;
            botonGuardar.textContent = esEdicion
                ? "Guardar cambios"
                : "Agregar contenido";
        }
    });
}

// ======================================
// CREAR CAMPOS DE CONTENIDO
// ======================================

function crearCampoContenido(etiquetaTexto, nombre, tipo, valor) {
    const grupo = document.createElement("div");
    grupo.className = "form-group";

    const etiqueta = document.createElement("label");
    etiqueta.textContent = etiquetaTexto;
    etiqueta.htmlFor = `contenido-${nombre}`;

    let campo;

    if (tipo === "textarea") {
        campo = document.createElement("textarea");
        campo.rows = 4;
    } else {
        campo = document.createElement("input");
        campo.type = tipo;
    }

    campo.id = `contenido-${nombre}`;
    campo.name = nombre;
    campo.value = valor;
    campo.required = nombre === "titulo" || nombre === "orden";

    grupo.append(etiqueta, campo);

    return grupo;
}

// ======================================
// VALIDAR URL
// ======================================

function validarURLContenido(valor) {
    try {
        const url = new URL(valor);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

// ======================================
// ELIMINAR CONTENIDO
// ======================================

async function eliminarContenido(contenido, idNivel) {
    const titulo = contenido.titulo || "este contenido";

    if (!confirm(`¿Seguro que deseas eliminar "${titulo}"?`)) {
        return;
    }

    try {
        await peticionAPIPersonalizar(
            `/contenidos/${contenido.id_contenido}`,
            "DELETE"
        );

        alert("Contenido eliminado correctamente.");

        const tarjeta = document.querySelector(
            `#contenedorNiveles .content-card`
        );

        // Volver a consultar el contenido del nivel afectado.
        if (tarjeta) {
            const tarjetas = document.querySelectorAll(
                "#contenedorNiveles > .content-card"
            );

            for (const tarjetaNivel of tarjetas) {
                const lista = tarjetaNivel.querySelector(".lista-contenidos");

                if (!lista) continue;

                const existeContenido = [...lista.children].some((elemento) => {
                    return elemento.textContent.includes(titulo);
                });

                if (existeContenido) {
                    await cargarContenidosNivel(idNivel, lista);
                    break;
                }
            }
        }

    } catch (error) {
        console.error("Error al eliminar contenido:", error);
        alert(error.message);
    }
}

// ======================================
// ESTADOS VACÍOS Y ERRORES
// ======================================

function mostrarSinNiveles(contenedor) {
    const tarjeta = document.createElement("div");
    tarjeta.className = "content-card empty-state";

    const icono = document.createElement("span");
    icono.textContent = "∑";

    const mensaje = document.createElement("p");
    mensaje.textContent =
        "Este curso todavía no tiene niveles registrados.";

    tarjeta.append(icono, mensaje);
    contenedor.appendChild(tarjeta);
}

function mostrarErrorCurso(mensaje) {
    document.getElementById("tituloCurso").textContent =
        "No se pudo cargar el curso";

    document.getElementById("descripcionCurso").textContent =
        mensaje;

    document.getElementById("estadoCurso").textContent = "";
    document.getElementById("contenedorNiveles").innerHTML = "";
}
