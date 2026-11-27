/**
 * Convierte una cadena "HH:MM" a minutos desde las 00:00 (ej. "06:30" -> 390).
 */
function horaAMinutos(horaStr) {
  if (!horaStr || typeof horaStr !== "string") return null;
  const partes = horaStr.trim().split(":");
  if (partes.length < 2) return null;
  const horas = Number(partes[0]);
  const minutos = Number(partes[1]);
  if (Number.isNaN(horas) || Number.isNaN(minutos)) return null;
  return horas * 60 + minutos;
}

/**
 * Extrae "HH:MM" desde fecha_hora (ej. "2026-11-26T12:15" -> "12:15").
 */
function extraerHoraHHMM(fechaHora) {
  if (!fechaHora || typeof fechaHora !== "string") return "";
  if (fechaHora.includes("T")) {
    return fechaHora.split("T")[1].slice(0, 5);
  }
  const match = fechaHora.match(/(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

/**
 * Deduce si la hora del reporte cae en "pico" o "valle" usando intervalos cerrados.
 */
function determinarFranja(fechaHora, horasPico = []) {
  const horaStr = extraerHoraHHMM(fechaHora);
  const minutosReporte = horaAMinutos(horaStr);
  if (minutosReporte === null) return "valle";

  for (let i = 0; i < horasPico.length; i++) {
    const rango = horasPico[i];
    if (typeof rango !== "string" || !rango.includes("-")) continue;
    const [inicioStr, finStr] = rango.split("-");
    const inicioMin = horaAMinutos(inicioStr);
    const finMin = horaAMinutos(finStr);
    if (inicioMin === null || finMin === null) continue;

    // Intervalo cerrado: [inicioMin, finMin]
    if (minutosReporte >= inicioMin && minutosReporte <= finMin) {
      return "pico";
    }
  }

  return "valle";
}

/**
 * Obtiene el tipo de vía ("arterial" o "secundaria") desde vias.json según la cuadra.
 */
function obtenerTipoVia(cuadra, vias = {}) {
  const infoVia = vias[cuadra];
  if (!infoVia) return "secundaria";
  if (typeof infoVia === "string") return infoVia;
  return infoVia.tipo || "secundaria";
}

/**
 * Convierte el puntaje final en "Bajo", "Medio" o "Alto" según los rangos en criterios.json.
 */
function determinarNivel(puntaje, niveles = {}) {
  for (const [nombreNivel, rango] of Object.entries(niveles)) {
    if (!Array.isArray(rango) || rango.length < 2) continue;
    const min = Number(rango[0]);
    const max = Number(rango[1]);
    if (puntaje >= min && puntaje <= max) {
      return nombreNivel;
    }
  }
  return "Bajo";
}

/**
 * Calcula la criticidad de un reporte a partir de vias.json y criterios.json.
 * Devuelve { puntaje, nivel, franja, tipoVia, detalle }.
 */
function calcularCriticidad(reporte, vias, criterios) {
  const pesosCategoria = (criterios && criterios.categoria) || {};
  const pesosVia = (criterios && criterios.via) || {};
  const pesosFranja = (criterios && criterios.franja) || {};
  const horasPico = (criterios && criterios.horas_pico) || [];
  const niveles = (criterios && criterios.niveles) || {};
  const puntajeMaximo = Number((criterios && criterios.puntaje_maximo) ?? 10);

  const categoriaKey = reporte && reporte.categoria;
  const cuadraKey = reporte && reporte.cuadra;
  const fechaHora = reporte && reporte.fecha_hora;

  const tipoVia = obtenerTipoVia(cuadraKey, vias);
  const franja = determinarFranja(fechaHora, horasPico);

  const pesoCategoria = Number(pesosCategoria[categoriaKey] ?? 0);
  const pesoVia = Number(pesosVia[tipoVia] ?? 0);
  const pesoFranja = Number(pesosFranja[franja] ?? 0);

  const sumaBruta = pesoCategoria + pesoVia + pesoFranja;
  const puntaje = Math.min(sumaBruta, puntajeMaximo);
  const nivel = determinarNivel(puntaje, niveles);

  return {
    puntaje,
    nivel,
    franja,
    tipoVia,
    detalle: {
      categoria: pesoCategoria,
      via: pesoVia,
      franja: pesoFranja,
      sumaBruta,
      topeAplicado: sumaBruta > puntajeMaximo
    }
  };
}

// Exposición opcional en window para inspección clara en consola y otros scripts
if (typeof window !== "undefined") {
  window.calcularCriticidad = calcularCriticidad;
}