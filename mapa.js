/**
 * Módulo de mapa con Leaflet + OpenStreetMap + Leaflet.heat.
 * Expone una API sencilla sobre window.MapaControl para inicialización,
 * actualización con reportes filtrados y selección de coordenadas por clic.
 */
(function () {
  const CENTRO_POR_DEFECTO = [11.2258, -74.1897];
  const ZOOM_POR_DEFECTO = 17;

  let mapaInstancia = null;
  let capaMarcadores = null;
  let capaCalor = null;
  let marcadorSeleccion = null;
  let callbackSeleccion = null;

  /**
   * Escapa texto básico para evitar inyección HTML dentro de los popups.
   */
  function escaparTexto(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Resuelve el color del marcador según el nivel de criticidad.
   */
  function colorPorNivel(nivel) {
    if (nivel === "Alto") return "#d92d20";
    if (nivel === "Medio") return "#f79009";
    return "#16a34a";
  }

  /**
   * Construye el HTML del popup de un reporte.
   */
  function construirPopupHtml(reporte, vias = {}) {
    const infoVia = vias && reporte.cuadra ? vias[reporte.cuadra] : null;
    const nombreCuadra =
      infoVia && typeof infoVia === "object" && infoVia.nombre
        ? `${infoVia.nombre} (${reporte.cuadra})`
        : reporte.cuadra || "Sin cuadra";

    const puntaje =
      reporte.criticidad && typeof reporte.criticidad.puntaje === "number"
        ? reporte.criticidad.puntaje
        : "-";
    const nivel =
      reporte.criticidad && reporte.criticidad.nivel
        ? reporte.criticidad.nivel
        : "Sin nivel";

    const bloqueFoto = reporte.foto
      ? `<div style="margin-top:8px;">
           <img src="${escaparTexto(reporte.foto)}" alt="Evidencia ${escaparTexto(reporte.id)}"
                style="max-width:220px;width:100%;height:auto;border-radius:6px;display:block;" />
         </div>`
      : `<div style="margin-top:6px;font-size:12px;color:#666;">Sin fotografía adjunta</div>`;

    return `
      <div style="min-width:200px;font-family:system-ui,sans-serif;font-size:13px;line-height:1.4;">
        <strong>${escaparTexto(reporte.id)}</strong> · <span style="font-weight:600;color:${colorPorNivel(nivel)};">${escaparTexto(nivel)} (${escaparTexto(puntaje)}/10)</span><br/>
        <span><strong>Cuadra:</strong> ${escaparTexto(nombreCuadra)}</span><br/>
        <span><strong>Categoría:</strong> ${escaparTexto(reporte.categoria)}</span><br/>
        <span><strong>Actor:</strong> ${escaparTexto(reporte.actor)}</span><br/>
        <span><strong>Fecha/Hora:</strong> ${escaparTexto(reporte.fecha_hora)}</span>
        ${bloqueFoto}
      </div>
    `;
  }

  /**
   * Inicializa el mapa de Leaflet sobre el id del contenedor HTML.
   */
  function inicializarMapa(contenedorId = "mapa", opciones = {}) {
    if (typeof L === "undefined") {
      throw new Error("Leaflet (L) no está cargado. Verifica el <script> de Leaflet en index.html.");
    }

    const centro = Array.isArray(opciones.centro) ? opciones.centro : CENTRO_POR_DEFECTO;
    const zoom = typeof opciones.zoom === "number" ? opciones.zoom : ZOOM_POR_DEFECTO;

    if (mapaInstancia) {
      mapaInstancia.setView(centro, zoom);
      return mapaInstancia;
    }

    mapaInstancia = L.map(contenedorId).setView(centro, zoom);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(mapaInstancia);

    capaMarcadores = L.layerGroup().addTo(mapaInstancia);

    if (typeof L.heatLayer === "function") {
      capaCalor = L.heatLayer([], {
        radius: 25,
        blur: 18,
        maxZoom: 18,
        max: 1.0
      }).addTo(mapaInstancia);
    }

    mapaInstancia.on("click", (evento) => {
      const { lat, lng } = evento.latlng;
      marcarUbicacionSeleccionada(lat, lng);
      if (typeof callbackSeleccion === "function") {
        callbackSeleccion({ lat, lng });
      }
    });

    return mapaInstancia;
  }

  /**
   * Coloca o mueve un marcador visual cuando el usuario selecciona un punto en el mapa.
   */
  function marcarUbicacionSeleccionada(lat, lng) {
    if (!mapaInstancia) return;
    if (typeof lat !== "number" || typeof lng !== "number") return;

    if (marcadorSeleccion) {
      marcadorSeleccion.setLatLng([lat, lng]);
    } else {
      marcadorSeleccion = L.circleMarker([lat, lng], {
        radius: 8,
        color: "#1d4ed8",
        weight: 2,
        fillColor: "#3b82f6",
        fillOpacity: 0.75
      })
        .addTo(mapaInstancia)
        .bindPopup("Ubicación seleccionada para nuevo reporte");
    }
  }

  /**
   * Registra una función que recibirá { lat, lng } al hacer clic en el mapa.
   */
  function alSeleccionarUbicacion(fn) {
    callbackSeleccion = typeof fn === "function" ? fn : null;
  }

  /**
   * Renderiza marcadores y actualiza la capa de calor con los reportes indicados.
   */
  function renderizarReportesEnMapa(reportes = [], opciones = {}) {
    if (!mapaInstancia || !capaMarcadores) return;

    const vias = opciones.vias || {};
    const ajustarVista = Boolean(opciones.ajustarVista);

    capaMarcadores.clearLayers();

    const puntosCalor = [];
    const coordenadasValidas = [];

    for (let i = 0; i < reportes.length; i++) {
      const rep = reportes[i];
      if (!rep) continue;

      const lat = Number(rep.lat);
      const lng = Number(rep.lng);
      if (Number.isNaN(lat) || Number.isNaN(lng)) continue;

      coordenadasValidas.push([lat, lng]);

      const puntaje =
        rep.criticidad && typeof rep.criticidad.puntaje === "number"
          ? rep.criticidad.puntaje
          : 5;
      const nivel = rep.criticidad && rep.criticidad.nivel ? rep.criticidad.nivel : "Medio";
      const color = colorPorNivel(nivel);

      const marcador = L.circleMarker([lat, lng], {
        radius: 7,
        color: "#111827",
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.9
      });

      marcador.bindPopup(construirPopupHtml(rep, vias));
      marcador.addTo(capaMarcadores);

      // Intensidad normalizada entre ~0.25 y 1.0 para que Leaflet.heat sea legible
      const intensidad = Math.min(1, Math.max(0.25, puntaje / 10));
      puntosCalor.push([lat, lng, intensidad]);
    }

    if (capaCalor && typeof capaCalor.setLatLngs === "function") {
      capaCalor.setLatLngs(puntosCalor);
    }

    if (ajustarVista && coordenadasValidas.length > 0) {
      const bounds = L.latLngBounds(coordenadasValidas);
      mapaInstancia.fitBounds(bounds, { padding: [24, 24], maxZoom: 18 });
    }
  }

  if (typeof window !== "undefined") {
    window.MapaControl = {
      inicializarMapa,
      renderizarReportesEnMapa,
      alSeleccionarUbicacion,
      marcarUbicacionSeleccionada
    };
  }
})();