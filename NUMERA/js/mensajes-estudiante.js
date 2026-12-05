
/* =====================================
   MENSAJERÍA DEL ESTUDIANTE
===================================== */

const listaContactos = document.getElementById("listaContactos");
const chatNombre = document.getElementById("chatNombre");
const chatCurso = document.getElementById("chatCurso");
const chatMensajes = document.getElementById("chatMensajes");
const formMensaje = document.getElementById("formMensaje");
const mensajeAsunto = document.getElementById("mensajeAsunto");
const mensajeTexto = document.getElementById("mensajeTexto");
const mensajeError = document.getElementById("mensajeError");
const btnEnviarMensaje = document.getElementById("btnEnviarMensaje");
const mensajesEstado = document.getElementById("mensajesEstado");

let contactosMensajes = [];
let mensajesUsuario = [];
let contactoSeleccionado = null;
let enviandoMensaje = false;

/* =====================================
   INICIAR MÓDULO
===================================== */

if (listaContactos && chatMensajes && formMensaje) {
    iniciarMensajeria();
}

async function iniciarMensajeria() {
    try {
        const [datosContactos, datosMensajes] = await Promise.all([
            peticionAPI(`${API}/estudiante/mensajes/contactos`),
            peticionAPI(`${API}/estudiante/mensajes`)
        ]);

        contactosMensajes = Array.isArray(datosContactos.contactos)
            ? datosContactos.contactos
            : [];

        mensajesUsuario = Array.isArray(datosMensajes.mensajes)
            ? datosMensajes.mensajes
            : [];

        mensajesEstado.hidden = true;

        mostrarContactos();

        if (contactosMensajes.length > 0) {
            seleccionarContacto(contactosMensajes[0].id_contacto);
        } else {
            mostrarSinContactos();
        }

    } catch (error) {
        console.error("Error al iniciar mensajería:", error);

        mensajesEstado.textContent =
            "No fue posible cargar tus mensajes. " + error.message;

        listaContactos.innerHTML = "";
        chatMensajes.innerHTML = "";

        btnEnviarMensaje.disabled = true;
    }
}

/* =====================================
   MOSTRAR CONTACTOS
===================================== */

function mostrarContactos() {
    listaContactos.innerHTML = "";

    if (contactosMensajes.length === 0) {
        const mensaje = document.createElement("p");
        mensaje.className = "messages-status";
        mensaje.textContent =
            "No tienes contactos disponibles en tus cursos.";

        listaContactos.appendChild(mensaje);
        return;
    }

    contactosMensajes.forEach(contacto => {
        const tarjeta = document.createElement("div");

        tarjeta.className = "message-contact";
        tarjeta.dataset.idContacto = contacto.id_contacto;

        const avatar = document.createElement("div");
        avatar.className = "user-avatar";

        avatar.textContent =
            obtenerIniciales(contacto.nombre_completo);

        const informacion = document.createElement("div");
        informacion.className = "message-contact-info";

        const nombre = document.createElement("strong");
        nombre.textContent =
            contacto.nombre_completo || "Contacto";

        const curso = document.createElement("small");
        curso.textContent =
            contacto.cursos_relacionados || "Curso NUMERA";

        informacion.append(nombre, curso);
        tarjeta.append(avatar, informacion);

        tarjeta.addEventListener("click", () => {
            seleccionarContacto(contacto.id_contacto);
        });

        listaContactos.appendChild(tarjeta);
    });
}

function obtenerIniciales(nombre) {
    return String(nombre || "U")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(parte => parte.charAt(0).toUpperCase())
        .join("");
}

/* =====================================
   SELECCIONAR CONTACTO
===================================== */

async function seleccionarContacto(idContacto) {
    contactoSeleccionado = contactosMensajes.find(
        contacto =>
            Number(contacto.id_contacto) === Number(idContacto)
    );

    if (!contactoSeleccionado) return;

    document.querySelectorAll(".message-contact").forEach(tarjeta => {
        tarjeta.classList.toggle(
            "active",
            Number(tarjeta.dataset.idContacto) === Number(idContacto)
        );
    });

    chatNombre.textContent =
        contactoSeleccionado.nombre_completo;

    chatCurso.textContent =
        contactoSeleccionado.cursos_relacionados || "Contacto académico";

    btnEnviarMensaje.disabled = false;

    mensajeError.hidden = true;
    mensajeError.textContent = "";

    mostrarConversacion();

    await marcarMensajesRecibidos();
}

/* =====================================
   FILTRAR CONVERSACIÓN
===================================== */

function obtenerMensajesConversacion() {
    if (!contactoSeleccionado) return [];

    const idContacto = Number(contactoSeleccionado.id_contacto);

    return mensajesUsuario
        .filter(mensaje => {
            const idOtroUsuario = Number(
                Number(mensaje.es_entrada) === 1
                    ? mensaje.id_remitente
                    : mensaje.id_destinatario
            );

            return idOtroUsuario === idContacto;
        })
        .sort((a, b) => {
            return new Date(a.fecha_envio) - new Date(b.fecha_envio);
        });
}

/* =====================================
   MOSTRAR MENSAJES
===================================== */

function mostrarConversacion() {
    chatMensajes.innerHTML = "";

    const conversacion = obtenerMensajesConversacion();

    if (conversacion.length === 0) {
        const vacio = document.createElement("div");
        vacio.className = "messages-empty";
        vacio.textContent =
            "Todavía no hay mensajes con este contacto. ¡Puedes iniciar la conversación!";

        chatMensajes.appendChild(vacio);
        return;
    }

    conversacion.forEach(mensaje => {
        const entrada = Number(mensaje.es_entrada) === 1;

        const burbuja = document.createElement("div");

        burbuja.className =
            `chat-message ${entrada ? "received" : "sent"}`;

        if (mensaje.asunto) {
            const asunto = document.createElement("span");
            asunto.className = "chat-subject";
            asunto.textContent = mensaje.asunto;

            burbuja.appendChild(asunto);
        }

        const texto = document.createElement("div");
        texto.textContent = mensaje.texto || "";

        const fecha = document.createElement("small");
        fecha.textContent = formatearFechaMensaje(mensaje.fecha_envio);

        burbuja.append(texto, fecha);
        chatMensajes.appendChild(burbuja);
    });

    chatMensajes.scrollTop = chatMensajes.scrollHeight;
}

/* =====================================
   FORMATEAR FECHA
===================================== */

function formatearFechaMensaje(fecha) {
    if (!fecha) return "";

    const fechaNormalizada = String(fecha).replace(" ", "T");
    const valor = new Date(fechaNormalizada);

    if (Number.isNaN(valor.getTime())) {
        return String(fecha);
    }

    return valor.toLocaleString("es-MX", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

/* =====================================
   MARCAR MENSAJES COMO LEÍDOS
===================================== */

async function marcarMensajesRecibidos() {
    if (!contactoSeleccionado) return;

    const conversacion = obtenerMensajesConversacion();

    const pendientes = conversacion.filter(mensaje =>
        Number(mensaje.es_entrada) === 1 &&
        Number(mensaje.leido) === 0
    );

    if (pendientes.length === 0) return;

    for (const mensaje of pendientes) {
        try {
            await peticionAPI(
                `${API}/estudiante/mensajes/${mensaje.id_mensaje}/leido`,
                {
                    method: "PATCH"
                }
            );

            mensaje.leido = 1;

        } catch (error) {
            console.error(
                "No se pudo marcar el mensaje como leído:",
                error
            );
        }
    }
}

/* =====================================
   ENVIAR MENSAJE
===================================== */

formMensaje.addEventListener("submit", async event => {
    event.preventDefault();

    if (!contactoSeleccionado || enviandoMensaje) {
        return;
    }

    const texto = mensajeTexto.value.trim();
    const asunto = mensajeAsunto.value.trim();

    if (!texto) {
        mostrarErrorMensaje("Escribe un mensaje antes de enviarlo.");
        return;
    }

    enviandoMensaje = true;
    btnEnviarMensaje.disabled = true;
    btnEnviarMensaje.textContent = "Enviando...";

    mensajeError.hidden = true;
    mensajeError.textContent = "";

    try {
        await peticionAPI(`${API}/estudiante/mensajes`, {
            method: "POST",
            body: JSON.stringify({
                destinatario: contactoSeleccionado.nombre_usuario,
                asunto,
                texto
            })
        });

        mensajeTexto.value = "";
        mensajeAsunto.value = "";

        await cargarMensajesActualizados();

    } catch (error) {
        console.error("Error al enviar mensaje:", error);
        mostrarErrorMensaje(error.message);

    } finally {
        enviandoMensaje = false;
        btnEnviarMensaje.disabled = !contactoSeleccionado;
        btnEnviarMensaje.textContent = "Enviar";
        mensajeTexto.focus();
    }
});

/* =====================================
   ACTUALIZAR CONVERSACIÓN
===================================== */

async function cargarMensajesActualizados() {
    const datos = await peticionAPI(
        `${API}/estudiante/mensajes`
    );

    mensajesUsuario = Array.isArray(datos.mensajes)
        ? datos.mensajes
        : [];

    mostrarConversacion();
}

/* =====================================
   MOSTRAR ERRORES
===================================== */

function mostrarErrorMensaje(texto) {
    mensajeError.textContent = texto;
    mensajeError.hidden = false;
}

/* =====================================
   SIN CONTACTOS DISPONIBLES
===================================== */

function mostrarSinContactos() {
    contactoSeleccionado = null;

    chatNombre.textContent = "Sin contactos disponibles";
    chatCurso.textContent =
        "Necesitas estar inscrita en un curso para contactar a su instructor.";

    chatMensajes.innerHTML = "";

    const mensaje = document.createElement("div");
    mensaje.className = "messages-empty";
    mensaje.textContent =
        "Cuando tengas un curso inscrito, aparecerá aquí tu instructor.";

    chatMensajes.appendChild(mensaje);

    btnEnviarMensaje.disabled = true;
}
