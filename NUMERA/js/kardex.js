
document.addEventListener('DOMContentLoaded', () => {

    const API_KARDEX_URL =
        'http://localhost:8081/NUMERA/backend/api/estudiante/kardex';

    const totalCursos = document.getElementById('totalCursos');
    const cursosCompletados = document.getElementById('cursosCompletados');
    const cursosEnProgreso = document.getElementById('cursosEnProgreso');

    const filtroCurso = document.getElementById('filtroCurso');
    const filtroEstado = document.getElementById('filtroEstado');

    const btnFiltrar = document.getElementById('btnFiltrar');
    const btnLimpiarFiltros = document.getElementById('btnLimpiarFiltros');

    const kardexBody = document.getElementById('kardexBody');

    let cursosKardex = [];

    // Evitar insertar contenido HTML proveniente directamente de la API.
    function escaparHTML(valor) {
        return String(valor ?? '').replace(/[&<>"']/g, caracter => {
            const equivalencias = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            };

            return equivalencias[caracter];
        });
    }

    // Convertir fechas de MariaDB al formato DD/MM/AAAA.
    function formatearFecha(fecha) {

        if (!fecha) {
            return '—';
        }

        const partes = String(fecha).substring(0, 10).split('-');

        if (partes.length !== 3) {
            return '—';
        }

        const [anio, mes, dia] = partes;

        if (!anio || !mes || !dia) {
            return '—';
        }

        return `${dia}/${mes}/${anio}`;
    }

    // Consultar los datos del Kardex.
    async function cargarKardex() {

        kardexBody.innerHTML = `
            <tr>
                <td colspan="6" class="kardex-message">
                    Cargando tu Kardex...
                </td>
            </tr>
        `;

        try {

            const respuesta = await fetch(API_KARDEX_URL, {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Accept': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (!respuesta.ok || !datos.exito) {
                throw new Error(
                    datos.mensaje || 'No se pudo consultar el Kardex.'
                );
            }

            cursosKardex = Array.isArray(datos.cursos)
                ? datos.cursos
                : [];

            actualizarEstadisticas(datos.estadisticas || {});
            llenarFiltroCursos();
            mostrarCursos(cursosKardex);

        } catch (error) {

            console.error('Error al cargar el Kardex:', error);

            kardexBody.innerHTML = `
                <tr>
                    <td colspan="6" class="kardex-message">
                        ${escaparHTML(error.message)}
                        <br><br>
                        <button type="button" id="btnReintentarKardex">
                            Intentar nuevamente
                        </button>
                    </td>
                </tr>
            `;

            const btnReintentar = document.getElementById(
                'btnReintentarKardex'
            );

            if (btnReintentar) {
                btnReintentar.addEventListener('click', cargarKardex);
            }
        }
    }

    // Actualizar las tarjetas de estadísticas.
    function actualizarEstadisticas(estadisticas) {

        totalCursos.textContent =
            estadisticas.total_cursos ?? cursosKardex.length;

        cursosCompletados.textContent =
            estadisticas.completados ?? 0;

        cursosEnProgreso.textContent =
            estadisticas.en_progreso ?? 0;
    }

    // Crear opciones de filtro con los cursos reales.
    function llenarFiltroCursos() {

        filtroCurso.innerHTML = `
            <option value="">Todos los cursos</option>
        `;

        cursosKardex.forEach(curso => {

            const opcion = document.createElement('option');

            opcion.value = String(curso.id_curso);
            opcion.textContent = curso.titulo || 'Curso sin título';

            filtroCurso.appendChild(opcion);
        });
    }

    // Dibujar las filas de la tabla.
    function mostrarCursos(cursos) {

        if (!cursos.length) {

            kardexBody.innerHTML = `
                <tr>
                    <td colspan="6" class="kardex-message">
                        No hay cursos que coincidan con los filtros seleccionados.
                    </td>
                </tr>
            `;

            return;
        }

        kardexBody.innerHTML = cursos.map(curso => {

            const porcentaje = Math.min(
                100,
                Math.max(0, Number(curso.porcentaje) || 0)
            );

            const completado = curso.estado === 'completado';

            const estadoTexto = completado
                ? 'Completado'
                : 'Incompleto';

            const claseEstado = completado
                ? 'status-completado'
                : 'status-incompleto';

            return `
                <tr>
                    <td>
                        <span class="kardex-course-name">
                            ${escaparHTML(curso.titulo)}
                        </span>
                    </td>

                    <td class="progress-cell">
                        <div class="progress-small">
                            <div style="width: ${porcentaje}%;"></div>
                        </div>

                        ${porcentaje.toFixed(0)}%
                    </td>

                    <td>
                        ${formatearFecha(curso.fecha_inscripcion)}
                    </td>

                    <td>
                        ${escaparHTML(curso.ultimo_nivel || '—')}
                    </td>

                    <td>
                        ${formatearFecha(curso.fecha_finalizacion)}
                    </td>

                    <td>
                        <span class="status-pill ${claseEstado}">
                            ${estadoTexto}
                        </span>
                    </td>
                </tr>
            `;

        }).join('');
    }

    // Aplicar ambos filtros sobre los datos ya cargados.
    function aplicarFiltros() {

        const idCursoSeleccionado = filtroCurso.value;
        const estadoSeleccionado = filtroEstado.value;

        const cursosFiltrados = cursosKardex.filter(curso => {

            const coincideCurso =
                !idCursoSeleccionado ||
                String(curso.id_curso) === idCursoSeleccionado;

            const coincideEstado =
                !estadoSeleccionado ||
                curso.estado === estadoSeleccionado;

            return coincideCurso && coincideEstado;
        });

        mostrarCursos(cursosFiltrados);
    }

    // Eventos de los filtros.
    btnFiltrar.addEventListener('click', aplicarFiltros);

    filtroCurso.addEventListener('change', aplicarFiltros);
    filtroEstado.addEventListener('change', aplicarFiltros);

    btnLimpiarFiltros.addEventListener('click', () => {

        filtroCurso.value = '';
        filtroEstado.value = '';

        mostrarCursos(cursosKardex);
    });

    // Iniciar.
    cargarKardex();

});
