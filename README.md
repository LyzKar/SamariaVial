# Control y Monitoreo de Obstrucción del Espacio Público

Aplicación web interactiva para el registro, análisis espacial y evaluación de criticidad de incidentes de obstrucción vehicular y ocupación indebida del espacio público en los alrededores de la **Universidad del Magdalena (Santa Marta, Colombia)**.

El sistema funciona íntegramente en el navegador mediante **JavaScript puro (Vanilla JS)** sin necesidad de servidor backend, facilitando su despliegue local, trabajo en campo y demostración en vivo.

---

## Características Principales

* **Cálculo Automático de Criticidad (`criticidad.js`):** Evalúa cada incidente en una escala de **0 a 10 puntos** ponderando la gravedad de la infracción, la jerarquía de la vía y la franja horaria (hora pico vs. hora valle), clasificándolo en nivel **Bajo** (`0-3`), **Medio** (`4-6`) o **Alto** (`7-10`).
* **Visualización Geoespacial (`mapa.js`):** Mapa interactivo desarrollado con **Leaflet**, **OpenStreetMap** y **Leaflet.heat** que incluye:
  * Marcadores diferenciados por color según el nivel de criticidad.
  * Ventanas emergentes (*popups*) con detalles del reporte y evidencia fotográfica.
  * Capa de mapa de calor ponderado para identificar puntos críticos de congestión.
  * Captura de coordenadas `{ lat, lng }` directamente mediante clic sobre el mapa.
* **Filtrado Multidimensional (`filtros.js`):** Permite segmentar los reportes en tiempo real por cuadra, sector, tipo de vía, categoría de obstrucción, actor involucrado, origen del reporte, nivel de criticidad, puntaje mínimo, franja horaria y rango de fechas/horas.
* **Tablero de Indicadores (`resumen.js`):** Calcula métricas operativas dinámicas sobre los datos filtrados: total de incidentes, distribución por nivel/categoría/actor, puntaje promedio y máximo, y detección automática de la cuadra con mayor criticidad acumulada.
* **Captura y Persistencia Local (`captura.js`):** Formulario ciudadano/de campo con validación de datos, geolocalización del dispositivo, almacenamiento persistente en `localStorage` sin duplicados y herramientas de **importación/exportación en formato JSON**.

---

## Estructura del Proyecto

```text
Control-de-mal-parqueo-y-espacio-publico-main/
├── index.html             # Interfaz principal (tablero, filtros, mapa, tabla y formulario)
├── criticidad.js          # Motor de cálculo de puntajes y niveles de criticidad
├── filtros.js             # Lógica pura de filtrado multicriterio sin mutación de estado
├── resumen.js             # Generación de estadísticas e indicadores agregados
├── mapa.js                # Controlador de mapa Leaflet, marcadores, popups y heatmap
├── captura.js             # Gestión de formularios, localStorage e importación/exportación JSON
├── README.md              # Documentación del proyecto
└── datos/
    ├── criterios.json     # Configuración de pesos, franjas pico y rangos de criticidad
    ├── vias.json          # Catálogo georreferenciado de cuadras, sectores y jerarquía vial
    ├── reportes.json      # Base de datos inicial de incidentes levantados en campo
    └── imgs/              # Evidencia fotográfica anonimizada de los reportes (img1.jpeg - img18.jpeg)
```

---

## Modelo de Clasificación y Criticidad

### 1. Categorías de Obstrucción
* `doble_fila`: Estacionamiento en doble fila u obstrucción directa de carril activo (incluye bloqueo en vías estrechas de un solo sentido).
* `via_prohibida`: Estacionamiento en tramo o costado no habilitado.
* `bloqueo_rampa_cebra_paradero`: Obstrucción de pasos peatonales, rampas de accesibilidad o paraderos de transporte público.
* `invasion_anden`: Ocupación del espacio peatonal por vehículos, mercancía o mobiliario comercial.

### 2. Actores Registrados
* `vehiculo_particular` (incluye vehículos de servicio público tipo taxi documentados en notas de campo).
* `motocicleta`
* `vehiculo_carga_descargando`
* `mobiliario_comercial` (mesas, vitrinas o mercancía instalada por establecimientos).

### 3. Ponderación (`datos/criterios.json`)

| Dimensión | Valores y Pesos |
| :--- | :--- |
| **Categoría** | `doble_fila` (3), `via_prohibida` (3), `bloqueo_rampa_cebra_paradero` (3), `invasion_anden` (2) |
| **Jerarquía Vial** | `arterial` (3), `secundaria` (1) — incluye categoría `fuera_del_registro` para calles aledañas |
| **Franja Horaria** | `pico` (3): `06:30-08:30`, `11:30-14:00`, `17:00-19:30` \| `valle` (1): resto del día |

---

## Cómo Ejecutar el Proyecto

Dado que la aplicación carga archivos locales mediante `fetch` (`datos/reportes.json`, `datos/vias.json`, `datos/criterios.json`), es necesario servir el directorio a través de un servidor HTTP local para evitar restricciones CORS del navegador:

### Opción 1: Con Python
```bash
# Desde la carpeta raíz del proyecto
python -m http.server 8000
```
Luego abre en tu navegador: `http://localhost:8000`

### Opción 2: Con VS Code (Live Server)
1. Abre la carpeta del proyecto en **Visual Studio Code**.
2. Haz clic derecho sobre `index.html` y selecciona **"Open with Live Server"**.

### Opción 3: Con Node.js (`npx`)
```bash
npx serve .
```

---

## Tecnologías Utilizadas

* **HTML5 / CSS3 / JavaScript (ES6+)** — Arquitectura modular desacoplada mediante funciones puras.
* **[Leaflet.js](https://leafletjs.com/)** — Renderizado de mapas interactivos.
* **[Leaflet.heat](https://github.com/Leaflet/Leaflet.heat)** — Visualización de densidad mediante mapas de calor.
* **[OpenStreetMap](https://www.openstreetmap.org/)** — Cartografía base.
* **Web Storage API (`localStorage`)** — Persistencia de nuevos reportes creados desde el navegador.
