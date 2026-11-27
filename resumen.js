/**
 * Resuelve el puntaje numérico de un reporte (usa reporte.criticidad.puntaje
 * o calcula al vuelo con calcularCriticidad si está disponible).
 */
function obtenerPuntajeReporte(reporte, vias, criterios) {
  if (
    reporte &&
    reporte.criticidad &&
    typeof reporte.criticidad.puntaje === "number" &&
    !Number.isNaN(reporte.criticidad.puntaje)
  ) {
    return reporte.criticidad.puntaje;
  }

  if (typeof calcularCriticidad === "function" && criterios) {
    return calcularCriticidad(reporte, vias || {}, criterios).puntaje;
  }

  return 0;
}

/**
 * Resuelve el nivel de criticidad de un reporte ("Bajo", "Medio", "Alto").
 */
function obtenerNivelReporte(reporte, vias, criterios) {
  if (reporte && reporte.criticidad && reporte.criticidad.nivel) {
    return reporte.criticidad.nivel;
  }

  if (typeof calcularCriticidad === "function" && criterios) {
    return calcularCriticidad(reporte, vias || {}, criterios).nivel;
  }

  return "Bajo";
}

/**
 * Obtiene el nombre legible de una cuadra desde vias.json (Opción B o string).
 */
function obtenerNombreCuadra(cuadra, vias = {}) {
  if (!cuadra) return "Sin cuadra";
  const info = vias && vias[cuadra];
  if (!info) return cuadra;
  if (typeof info === "string") return cuadra;
  return info.nombre || cuadra;
}

/**
 * Genera los indicadores resumidos a partir de una lista de reportes (filtrada o completa).
 * Nunca muta el arreglo recibido.
 *
 * @param {Array} reportes - Lista de reportes
 * @param {Object} opciones - { vias, criterios }
 * @returns {Object}
 */
function generarResumen(reportes = [], opciones = {}) {
  const lista = Array.isArray(reportes) ? reportes : [];
  const vias = opciones.vias || {};
  const criterios = opciones.criterios || null;

  const porNivel = {
    Alto: 0,
    Medio: 0,
    Bajo: 0
  };

  const porCategoria = {
    doble_fila: 0,
    via_prohibida: 0,
    bloqueo_rampa_cebra_paradero: 0,
    invasion_anden: 0
  };

  const porActor = {
    vehiculo_particular: 0,
    motocicleta: 0,
    vehiculo_carga_descargando: 0,
    mobiliario_comercial: 0
  };

  const acumuladoPorCuadra = {};

  let sumaPuntajes = 0;
  let puntajeMaximo = 0;

  for (let i = 0; i < lista.length; i++) {
    const rep = lista[i];
    if (!rep) continue;

    const puntaje = obtenerPuntajeReporte(rep, vias, criterios);
    const nivel = obtenerNivelReporte(rep, vias, criterios);
    const categoria = rep.categoria || "sin_categoria";
    const actor = rep.actor || "sin_actor";
    const cuadra = rep.cuadra || "sin_cuadra";

    sumaPuntajes += puntaje;
    if (puntaje > puntajeMaximo) {
      puntajeMaximo = puntaje;
    }

    porNivel[nivel] = (porNivel[nivel] || 0) + 1;
    porCategoria[categoria] = (porCategoria[categoria] || 0) + 1;
    porActor[actor] = (porActor[actor] || 0) + 1;

    if (!acumuladoPorCuadra[cuadra]) {
      acumuladoPorCuadra[cuadra] = {
        cuadra,
        nombre: obtenerNombreCuadra(cuadra, vias),
        puntajeTotal: 0,
        cantidadReportes: 0
      };
    }
    acumuladoPorCuadra[cuadra].puntajeTotal += puntaje;
    acumuladoPorCuadra[cuadra].cantidadReportes += 1;
  }

  const totalReportes = lista.length;
  const puntajePromedio =
    totalReportes > 0 ? Number((sumaPuntajes / totalReportes).toFixed(2)) : 0;

  // Determinar la cuadra con mayor puntaje acumulado (y desempate por cantidad de reportes)
  let cuadraCritica = null;
  const entradasCuadra = Object.values(acumuladoPorCuadra);

  for (let i = 0; i < entradasCuadra.length; i++) {
    const actual = entradasCuadra[i];
    if (
      !cuadraCritica ||
      actual.puntajeTotal > cuadraCritica.puntajeTotal ||
      (actual.puntajeTotal === cuadraCritica.puntajeTotal &&
        actual.cantidadReportes > cuadraCritica.cantidadReportes)
    ) {
      cuadraCritica = actual;
    }
  }

  return {
    totalReportes,
    puntajePromedio,
    puntajeMaximo,
    porNivel,
    porCategoria,
    porActor,
    cuadraCritica,
    porCuadra: acumuladoPorCuadra
  };
}

if (typeof window !== "undefined") {
  window.generarResumen = generarResumen;
}