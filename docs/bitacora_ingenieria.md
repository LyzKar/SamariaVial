# Bitácora de Ingeniería — Reto No. 2
**Proyecto:** Monitor de Obstrucción del Espacio Público (Alrededores Universidad del Magdalena)  
**Asistente de IA utilizado:** Gemini (apoyo en estructuración de módulos JS, esquemas JSON, integración Leaflet/Leaflet.heat y documentación)

---

## 1. Reglas de criticidad y justificación de pesos
* **Modelo de criticidad (`datos/criterios.json` y `criticidad.js`):** Se adoptó el esquema estándar del reto (`puntaje_maximo: 10`), combinando peso por **categoría**, peso por **tipo de vía** (`arterial` vs. `secundaria`) y peso por **franja horaria** (`pico` vs. `valle`) según los intervalos en `horas_pico` (`06:30-08:30`, `11:30-14:00`, `17:00-19:30`), clasificando el resultado en `Bajo` (`[0, 3]`), `Medio` (`[4, 6]`) y `Alto` (`[7, 10]`).
* **Justificación de vías (`datos/vias.json`):** Clasificar las cuadras como `arterial` o `secundaria` permite reflejar que una obstrucción en un corredor de mayor flujo impacta más la movilidad que en una vía local. Se añadió además la entrada `fuera_del_registro` para registrar puntos detectados fuera de las cuadras mapeadas sin forzarlos a una cuadra incorrecta ni perder la observación.

## 2. Criterios aplicados en campo y patrones observados
* **Categorías independientes:** Se manejan por separado `doble_fila`, `via_prohibida`, `bloqueo_rampa_cebra_paradero` e `invasion_anden`.
* **Casos borde en campo:**
  * *Calles estrechas de un solo sentido con vehículos a ambos lados:* Aun sin señal visible de prohibido parquear en el tramo, se documentó la obstrucción efectiva del paso y se clasificó según el tipo de bloqueo (`doble_fila` en calzada, `bloqueo_rampa_cebra_paradero` en infraestructura peatonal/paradero o `invasion_anden` en andén).
  * *Vehículos de servicio público (taxis):* Al no existir actor específico de taxi en el catálogo (`vehiculo_particular`, `motocicleta`, `vehiculo_carga_descargando`, `mobiliario_comercial`), se clasificaron como `vehiculo_particular` dejando constancia en notas de campo (nunca como `mobiliario_comercial`).
  * *Estacionamiento en zona permitida sin obstrucción:* No se registró como incidente de obstrucción.
* **Patrones preliminares de la zona:** En el recorrido inicial de la tarde (`2026-11-26`, `15:15`–`15:43`, franja `valle`) se concentraron incidencias de `via_prohibida`, `invasion_anden` y `doble_fila` en corredores y tramos cercanos a la Universidad del Magdalena, alcanzando puntajes `Medio` (`5`–`6`) y `Alto` (`7`) en vías arteriales.

## 3. Problemas en campo / desarrollo y arquitectura construida
* **Arquitectura:** Módulos JS puros cargados vía `<script src="...">` (`criticidad.js`, `filtros.js`, `resumen.js`), capa de mapa con Leaflet + OpenStreetMap + `Leaflet.heat` (`mapa.js`), gestión de captura, `localStorage`, fusión sin duplicados por `id` y exportación/importación JSON (`captura.js`), e interfaz integrada en `index.html`.
* **Pruebas y pendientes:** Se validaron cálculos de criticidad, filtros, indicadores, mapa y captura local; queda pendiente completar los 30 registros reales en dos franjas, adjuntar evidencias anonimizadas y generar los PDFs finales en `documentos/`.

## 4. Bitácora de iteración: fallos reales de la IA

### Fallo 1: Ruta incorrecta de `criticidad.js` en `index.html` (`404` y `ReferenceError`)
* **Lo que se pidió:** Mostrar cómo hacer la prueba de `criticidad.js` con un `index.html` base y ejecutar en consola la evaluación de casos usando `fetch` sobre los archivos JSON.
* **Lo que entregó:** Un ejemplo de `index.html` que referenciaba `<script src="js/criticidad.js"></script>` mientras el archivo estaba en la raíz del proyecto.
* **Cómo lo notaron:** Al abrir en Live Server y ejecutar la prueba en la consola, apareció `404 (Not Found)` para `/js/criticidad.js`, rechazo por tipo MIME (`nosniff`) y `ReferenceError: Can't find variable: calcularCriticidad`.
* **Cómo lo corrigieron:** Se corrigió la ruta del script en `index.html` a `./criticidad.js` (y se verificó la ubicación real del archivo antes de volver a probar).
* **Instrucción final:** *"En tu `index.html`, cambia la etiqueta `<script>` a la ruta real donde está el archivo: `<script src="./criticidad.js"></script>`."*
![Consola con error 404 y ReferenceError](/Users/theknight/Desktop/programacion/Git/Control-de-mal-parqueo-y-espacio-publico/evidencias/falla1.jpg)

### Fallo 2: Unificar `via_prohibida` dentro de `doble_fila` en lugar de mantener categorías independientes
* **Lo que se pidió:** Armar `datos/reportes.json` calculando la `criticidad` de los registros ingresados.
* **Lo que entregó:** Una propuesta que unificaba los registros de `"via_prohibida"` bajo `"doble_fila"` para evitar agregar una nueva categoría a `criterios.json`.
* **Cómo lo notaron:** Se contrastó con la aclaración del docente sobre tratar las categorías de forma independiente y se revisó `reportes_2.json` junto con `criterios.json` y `resumen.js`.
* **Cómo lo corrigieron:** Se mantuvo `"via_prohibida"` como categoría independiente en `reportes.json`, se agregó su peso en `criterios.json` y `resumen.js`, y se recalcularon los valores de `criticidad`.
* **Instrucción final:** Agregar `"via_prohibida"` a `criterios.categoria` y a `porCategoria` en `resumen.js`, y calcular `criticidad` de cada reporte según esa clave independiente.
