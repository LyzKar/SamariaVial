/**
 * Obtiene el objeto de vía asociado a la cuadra de un reporte.
 */
function obtenerInfoViaReporte(reporte, vias = {}) {
  if (!reporte || !reporte.cuadra || !vias) return null;
  const entrada = vias[reporte.cuadra];
  if (!entrada) return null;
  if (typeof entrada === "string") {
    return { tipo: entrada, nombre: "", sector: "" };
  }
  return entrada;
}

/**
 * Deduce la franja ("pico" o "valle") de un reporte si se pasan criterios.
 */
function obtenerFranjaReporte(reporte, criterios) {
  if (!reporte || !reporte.fecha_hora) return null;
  const horasPico = criterios && Array.isArray(criterios.horas_pico)
    ? criterios.horas_pico
    : null;
  if (!horasPico) return null;

  if (typeof determinarFranja === "function") {
    return determinarFranja(reporte.fecha_hora, horasPico);
  }

  // Respaldo por si filtros.js se usa sin cargar criticidad.js antes
  const match = String(reporte.fecha_hora).match(/(\d{2}):(\d{2})/);
  if (!match) return "valle";
  const minutosReporte = Number(match[1]) * 60 + Number(match[2]);

  for (let i = 0; i < horasPico.length; i++) {
    const rango = horasPico[i];
    if (typeof rango !== "string" || !rango.includes("-")) continue;
    const [ini, fin] = rango.split("-");
    const [h1, m1] = ini.trim().split(":").map(Number);
    const [h2, m2] = fin.trim().split(":").map(Number);
    if ([h1, m1, h2, m2].some(Number.isNaN)) continue;
    if (minutosReporte >= h1 * 60 + m1 && minutosReporte <= h2 * 60 + m2) {
      return "pico";
    }
  }
  return "valle";
}

/**
 * Normaliza fechas/horas para comparación cronológica segura.
 * Si el filtro viene solo como "AAAA-MM-DD" y es "hasta", incluye todo el día.
 */
function parsearLimiteFecha(valor, esHasta = false) {
  if (!valor || typeof valor !== "string") return null;
  const limpio = valor.trim();
  if (!limpio) return null;

  let iso = limpio;
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    iso = esHasta ? `${limpio}T23:59:59` : `${limpio}T00:00:00`;
  }
  const timestamp = Date.parse(iso);
  return Number.isNaN(timestamp) ? null : timestamp;
}

/**
 * Filtra un arreglo de reportes según los criterios activos.
 * Nunca muta el arreglo original: devuelve un nuevo arreglo.
 *
 * @param {Array} reportes - Lista de reportes
 * @param {Object} filtrosActivos - { cuadra, sector, tipoVia, categoria, actor, origen, nivel, puntajeMin, franja, desde, hasta }
 * @param {Object} opciones - { vias, criterios }
 * @returns {Array}
 */
function filtrarReportes(reportes = [], filtrosActivos = {}, opciones = {}) {
  if (!Array.isArray(reportes)) return [];

  const filtros = filtrosActivos || {};
  const vias = opciones.vias || {};
  const criterios = opciones.criterios || null;

  const tsDesde = parsearLimiteFecha(filtros.desde, false);
  const tsHasta = parsearLimiteFecha(filtros.hasta, true);
  const tienePuntajeMin =
    filtros.puntajeMin !== undefined &&
    filtros.puntajeMin !== null &&
    filtros.puntajeMin !== "" &&
    !Number.isNaN(Number(filtros.puntajeMin));
  const puntajeMinNum = tienePuntajeMin ? Number(filtros.puntajeMin) : null;

  return reportes.filter((reporte) => {
    if (!reporte) return false;

    // 1. Cuadra exacta
    if (filtros.cuadra && filtros.cuadra !== "todas") {
      if (reporte.cuadra !== filtros.cuadra) return false;
    }

    // 2. Sector (desde vias.json Opción B o campo directo)
    if (filtros.sector && filtros.sector !== "todos") {
      const infoVia = obtenerInfoViaReporte(reporte, vias);
      const sectorReporte = (infoVia && infoVia.sector) || reporte.sector || "";
      if (sectorReporte !== filtros.sector) return false;
    }

    // 3. Tipo de vía ("arterial" | "secundaria") desde vias.json
    if (filtros.tipoVia && filtros.tipoVia !== "todas") {
      const infoVia = obtenerInfoViaReporte(reporte, vias);
      const tipoViaReporte = infoVia && infoVia.tipo;
      if (tipoViaReporte !== filtros.tipoVia) return false;
    }

    // 4. Categoría
    if (filtros.categoria && filtros.categoria !== "todas") {
      if (reporte.categoria !== filtros.categoria) return false;
    }

    // 5. Actor
    if (filtros.actor && filtros.actor !== "todos") {
      if (reporte.actor !== filtros.actor) return false;
    }

    // 6. Origen ("campo" | "ciudadano")
    if (filtros.origen && filtros.origen !== "todos") {
      if (reporte.origen !== filtros.origen) return false;
    }

    // 7. Nivel de criticidad ("Bajo" | "Medio" | "Alto")
    if (filtros.nivel && filtros.nivel !== "todos") {
      let nivelReporte = reporte.criticidad && reporte.criticidad.nivel;
      if (!nivelReporte && typeof calcularCriticidad === "function" && criterios) {
        nivelReporte = calcularCriticidad(reporte, vias, criterios).nivel;
      }
      if (nivelReporte !== filtros.nivel) return false;
    }

    // 8. Puntaje mínimo
    if (tienePuntajeMin) {
      let puntajeReporte =
        reporte.criticidad && typeof reporte.criticidad.puntaje === "number"
          ? reporte.criticidad.puntaje
          : null;
      if (puntajeReporte === null && typeof calcularCriticidad === "function" && criterios) {
        puntajeReporte = calcularCriticidad(reporte, vias, criterios).puntaje;
      }
      if (puntajeReporte === null || puntajeReporte < puntajeMinNum) return false;
    }

    // 9. Franja horaria ("pico" | "valle")
    if (filtros.franja && filtros.franja !== "todas") {
      const franjaReporte = obtenerFranjaReporte(reporte, criterios);
      if (franjaReporte !== filtros.franja) return false;
    }

    // 10. Rango de fechas / horas
    if (tsDesde !== null || tsHasta !== null) {
      const tsReporte = reporte.fecha_hora ? Date.parse(reporte.fecha_hora) : NaN;
      if (Number.isNaN(tsReporte)) return false;
      if (tsDesde !== null && tsReporte < tsDesde) return false;
      if (tsHasta !== null && tsReporte > tsHasta) return false;
    }

    return true;
  });
}

if (typeof window !== "undefined") {
  window.filtrarReportes = filtrarReportes;
}