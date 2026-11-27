/**
 * Módulo de captura, persistencia en localStorage e importación/exportación JSON
 * para nuevos reportes de obstrucción del espacio público.
 */
(function () {
  const CLAVE_STORAGE = "reto2_reportes_locales_v1";

  const CATEGORIAS_VALIDAS = [
    "doble_fila",
    "via_prohibida",
    "bloqueo_rampa_cebra_paradero",
    "invasion_anden"
  ];

  const ACTORES_VALIDOS = [
    "vehiculo_particular",
    "motocicleta",
    "vehiculo_carga_descargando",
    "mobiliario_comercial"
  ];

  function procesarImagenArchivo(file, opciones = {}) {
    const maxAncho = opciones.maxAncho || 800;
    const calidad = typeof opciones.calidad === "number" ? opciones.calidad : 0.7;

    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(null);
        return;
      }

      if (!file.type || !file.type.startsWith("image/")) {
        reject(new Error("El archivo seleccionado no es una imagen válida."));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("No se pudo decodificar la imagen."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxAncho) {
            height = Math.round((height * maxAncho) / width);
            width = maxAncho;
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL("image/jpeg", calidad);
          resolve(dataUrl);
        };
        img.src = reader.result;
      };

      reader.readAsDataURL(file);
    });
  }

  /**
   * Formatea una fecha/hora actual o Date a "AAAA-MM-DDTHH:MM".
   */
  function formatearFechaHoraLocal(fecha = new Date()) {
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /**
   * Genera el siguiente ID correlativo tipo "MP-012" a partir de una lista de reportes.
   */
  function generarSiguienteId(reportesExistentes = []) {
    let maxNum = 0;
    for (let i = 0; i < reportesExistentes.length; i++) {
      const id = reportesExistentes[i] && reportesExistentes[i].id;
      if (typeof id !== "string") continue;
      const match = id.match(/(\d+)$/);
      if (match) {
        const num = Number(match[1]);
        if (!Number.isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return `MP-${String(maxNum + 1).padStart(3, "0")}`;
  }

  /**
   * Lee los reportes guardados en localStorage.
   */
  function obtenerReportesLocales() {
    if (typeof localStorage === "undefined") return [];
    try {
      const crudo = localStorage.getItem(CLAVE_STORAGE);
      if (!crudo) return [];
      const parseado = JSON.parse(crudo);
      return Array.isArray(parseado) ? parseado : [];
    } catch (error) {
      console.error("Error leyendo reportes locales de localStorage:", error);
      return [];
    }
  }

  /**
   * Guarda el arreglo de reportes locales en localStorage.
   */
  function guardarReportesLocales(listaLocales) {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(listaLocales));
  }

  /**
   * Limpia los reportes almacenados en localStorage.
   */
  function limpiarReportesLocales() {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(CLAVE_STORAGE);
  }

  /**
   * Combina los reportes base (datos/reportes.json) con los reportes locales
   * evitando duplicados por `id` (priorizando la versión más reciente si coincide el id).
   */
  function combinarReportes(reportesBase = [], reportesLocales = []) {
    const mapaPorId = new Map();
    const orden = [];

    const agregar = (rep) => {
      if (!rep || !rep.id) return;
      if (!mapaPorId.has(rep.id)) {
        orden.push(rep.id);
      }
      mapaPorId.set(rep.id, rep);
    };

    if (Array.isArray(reportesBase)) {
      reportesBase.forEach(agregar);
    }
    if (Array.isArray(reportesLocales)) {
      reportesLocales.forEach(agregar);
    }

    return orden.map((id) => mapaPorId.get(id));
  }

  /**
   * Valida los datos de entrada antes de construir el reporte.
   * Devuelve { valido: boolean, errores: string[] }.
   */
  function validarEntradaReporte(datos, contexto = {}) {
    const errores = [];
    const vias = contexto.vias || null;
    const existentes = contexto.reportesExistentes || [];

    if (!datos || typeof datos !== "object") {
      return { valido: false, errores: ["No se recibieron datos del reporte."] };
    }

    const lat = Number(datos.lat);
    const lng = Number(datos.lng);
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      errores.push("La latitud (lat) es obligatoria y debe ser un número válido.");
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      errores.push("La longitud (lng) es obligatoria y debe ser un número válido.");
    }

    if (!datos.cuadra || typeof datos.cuadra !== "string" || !datos.cuadra.trim()) {
      errores.push("Debes seleccionar una cuadra.");
    } else if (vias && Object.keys(vias).length > 0 && !Object.prototype.hasOwnProperty.call(vias, datos.cuadra.trim())) {
      errores.push(`La cuadra "${datos.cuadra}" no existe en vias.json.`);
    }

    if (!datos.categoria || !CATEGORIAS_VALIDAS.includes(datos.categoria)) {
      errores.push(`Categoría inválida. Usa una de: ${CATEGORIAS_VALIDAS.join(", ")}.`);
    }

    if (!datos.actor || !ACTORES_VALIDOS.includes(datos.actor)) {
      errores.push(`Actor inválido. Usa una de: ${ACTORES_VALIDOS.join(", ")}.`);
    }

    const fechaHora = datos.fecha_hora || formatearFechaHoraLocal();
    if (!fechaHora || Number.isNaN(Date.parse(fechaHora))) {
      errores.push("La fecha y hora (fecha_hora) no es válida.");
    }

    if (datos.id && Array.isArray(existentes)) {
      const duplicado = existentes.some((r) => r && r.id === datos.id);
      if (duplicado) {
        errores.push(`Ya existe un reporte con el ID "${datos.id}".`);
      }
    }

    return {
      valido: errores.length === 0,
      errores
    };
  }

  /**
   * Crea un nuevo reporte, calcula su criticidad y lo guarda en localStorage.
   * Devuelve { ok: boolean, reporte?: Object, errores?: string[] }.
   */
  function crearYGuardarReporte(datosEntrada, contexto = {}) {
    const vias = contexto.vias || {};
    const criterios = contexto.criterios || null;
    const reportesBase = contexto.reportesBase || [];
    const localesActuales = obtenerReportesLocales();
    const todosExistentes = combinarReportes(reportesBase, localesActuales);

    const validacion = validarEntradaReporte(datosEntrada, {
      vias,
      reportesExistentes: todosExistentes
    });

    if (!validacion.valido) {
      return { ok: false, errores: validacion.errores };
    }

    const idFinal =
      datosEntrada.id && String(datosEntrada.id).trim()
        ? String(datosEntrada.id).trim()
        : generarSiguienteId(todosExistentes);

    const fechaHoraFinal =
      datosEntrada.fecha_hora && String(datosEntrada.fecha_hora).trim()
        ? String(datosEntrada.fecha_hora).trim()
        : formatearFechaHoraLocal();

    const fotoLimpia =
      datosEntrada.foto && String(datosEntrada.foto).trim()
        ? String(datosEntrada.foto).trim()
        : null;

    const reporteBase = {
      id: idFinal,
      origen: datosEntrada.origen === "campo" ? "campo" : "ciudadano",
      fecha_hora: fechaHoraFinal,
      lat: Number(datosEntrada.lat),
      lng: Number(datosEntrada.lng),
      cuadra: String(datosEntrada.cuadra).trim(),
      categoria: datosEntrada.categoria,
      actor: datosEntrada.actor,
      foto: fotoLimpia
    };

    let criticidad = { puntaje: 0, nivel: "Bajo" };
    if (typeof calcularCriticidad === "function" && criterios) {
      const calculo = calcularCriticidad(reporteBase, vias, criterios);
      criticidad = {
        puntaje: calculo.puntaje,
        nivel: calculo.nivel
      };
    }

    const reporteCompleto = {
      ...reporteBase,
      criticidad
    };

    localesActuales.push(reporteCompleto);
    guardarReportesLocales(localesActuales);

    return {
      ok: true,
      reporte: reporteCompleto
    };
  }

  /**
   * Importa un arreglo de reportes (desde objeto o texto JSON), recalcula criticidad
   * si falta o si se solicita, y fusiona en localStorage sin duplicar IDs existentes
   * en la lista de referencia.
   */
  function importarReportesJSON(contenidoOrArray, contexto = {}) {
    let listaEntrante;
    try {
      listaEntrante =
        typeof contenidoOrArray === "string"
          ? JSON.parse(contenidoOrArray)
          : contenidoOrArray;
    } catch (error) {
      return { ok: false, errores: ["El contenido JSON no es válido."], importados: 0 };
    }

    if (!Array.isArray(listaEntrante)) {
      return { ok: false, errores: ["El JSON importado debe ser un arreglo de reportes."], importados: 0 };
    }

    const vias = contexto.vias || {};
    const criterios = contexto.criterios || null;
    const reportesBase = contexto.reportesBase || [];
    const localesActuales = obtenerReportesLocales();
    const idsConocidos = new Set(
      combinarReportes(reportesBase, localesActuales)
        .map((r) => r && r.id)
        .filter(Boolean)
    );

    const errores = [];
    let importados = 0;

    for (let i = 0; i < listaEntrante.length; i++) {
      const item = listaEntrante[i];
      if (!item || !item.id) {
        errores.push(`Elemento #${i + 1} sin ID válido.`);
        continue;
      }

      if (idsConocidos.has(item.id)) {
        // Evita duplicados por ID
        continue;
      }

      const validacion = validarEntradaReporte(item, { vias });
      if (!validacion.valido) {
        errores.push(`Reporte ${item.id}: ${validacion.errores.join(" ")}`);
        continue;
      }

      let criticidad = item.criticidad;
      if (
        !criticidad ||
        typeof criticidad.puntaje !== "number" ||
        !criticidad.nivel
      ) {
        if (typeof calcularCriticidad === "function" && criterios) {
          const calc = calcularCriticidad(item, vias, criterios);
          criticidad = { puntaje: calc.puntaje, nivel: calc.nivel };
        } else {
          criticidad = { puntaje: 0, nivel: "Bajo" };
        }
      }

      const normalizado = {
        id: String(item.id).trim(),
        origen: item.origen === "campo" ? "campo" : "ciudadano",
        fecha_hora: String(item.fecha_hora),
        lat: Number(item.lat),
        lng: Number(item.lng),
        cuadra: String(item.cuadra).trim(),
        categoria: item.categoria,
        actor: item.actor,
        foto: item.foto ? String(item.foto).trim() : null,
        criticidad
      };

      localesActuales.push(normalizado);
      idsConocidos.add(normalizado.id);
      importados++;
    }

    guardarReportesLocales(localesActuales);

    return {
      ok: errores.length === 0,
      importados,
      errores
    };
  }

  /**
   * Descarga un arreglo de reportes como archivo JSON en el navegador.
   */
  function exportarReportesJSON(reportes, nombreArchivo = "reportes-exportados.json") {
    const lista = Array.isArray(reportes) ? reportes : [];
    const blob = new Blob([JSON.stringify(lista, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  /**
   * Obtiene coordenadas actuales mediante geolocalización del navegador.
   */
  function obtenerGeolocalizacionActual(opciones = {}) {
    return new Promise((resolve, reject) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        reject(new Error("La geolocalización no está disponible en este navegador."));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
        },
        (err) => {
          reject(new Error(err.message || "No se pudo obtener la ubicación actual."));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          ...opciones
        }
      );
    });
  }

  if (typeof window !== "undefined") {
    window.CapturaControl = {
      CLAVE_STORAGE,
      CATEGORIAS_VALIDAS,
      ACTORES_VALIDOS,
      procesarImagenArchivo,
      formatearFechaHoraLocal,
      generarSiguienteId,
      obtenerReportesLocales,
      guardarReportesLocales,
      limpiarReportesLocales,
      combinarReportes,
      validarEntradaReporte,
      crearYGuardarReporte,
      importarReportesJSON,
      exportarReportesJSON,
      obtenerGeolocalizacionActual
    };
  }
})();