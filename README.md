# Joart Digital — herramientas

**Uso diario (guárdalo en favoritos):** `panel.html` — *Joart Core*.
- **Nuevo:** registras el pedido (dictado, chat de WhatsApp pegado o a mano) con modelo o personalizado, medidas, cantidad, detalles e imágenes. No cotiza. Va a Sheets y ClickUp.
- **Proyectos:** buscas al cliente, abres su ficha y generas la cotización o la carta de agradecimiento (media carta, firmada por Jorge Gama, para el empaque; menciona el mini exhibidor y el sticker de vinil de regalo) con lo registrado (cambias cantidades o detalles). PDF + mensaje de WhatsApp con enlace.
  - **Días de Descuento:** la promoción terminó. Ya no hay selector ni fechas; el panel solo conserva el cálculo para pedidos que ya la tenían guardada.
- **Más:** configurador, asistente, video del render, láminas (solo lectura: lo que dice la pestaña «Láminas» del Sheets). Las cuentas bancarias de las cotizaciones están en CONFIG dentro de panel.html.

**Asistente (`asistente.html`):** sin IA, solo código. Cuatro secciones: **Hoy** (atrasados, entregas de hoy, por pagar, por producir, láminas), **Semana** (tablero domingo–sábado con atrasados y próxima semana), **Preguntar** (motor en `asistente-motor.js`: corrige errores de dedo, recuerda el contexto, dice «Entendí: …») y **Notas** (título y viñetas como el Bloc de notas; casillas, sangría, búsqueda, fijar, .txt; se guardan en el equipo y se sincronizan con la pestaña «Notas asistente» del Sheets). Solo cuenta pedidos firmes (Imprimir, Repetir, Enviar): Hacer render, Corregir render y En revisión no entran en por pagar ni por producir. Verifica qué Sheets lee (`SHEET_ID_OK`) y avisa en rojo si es otro. Se actualiza solo cada 2 min. Sección **Herramientas** (`asistente-herramientas.js`): factura desde la CSF en PDF (RFC, razón social, CP, régimen; quita el IVA al monto), datos de paquete (contacto, medidas de Producción y dirección pegada) y prompt de render por proyecto. El chat también responde folio, teléfono, número de cliente, estadísticas, precios de catálogo y datos que faltan. Pruebas: `node tests/motor.test.js`, `node tests/semana.test.js`, `node tests/herramientas.test.js`.

**Video del render (`video-render.html`):** subes el render aprobado, escribes negocio y folio, y genera en el navegador un video vertical de 8 s en estilo cómic Spiderverse (fondo crema con puntos halftone, contorno de tinta, desfase terracota/verde, recuadros con sombra dura, Jost, golpes de sonido; dibujado «a dos» a 12 dibujos por segundo; paleta #f4f1de #e07a5f #3d405b #81b29a #f2cc8f) armado cuadro por cuadro a 30 fps fijos (MP4 H.264 + AAC con WebCodecs y `vendor/mp4-muxer.js`; si el navegador no puede, graba en tiempo real) para mandarlo por WhatsApp. No usa servidor.

**Para el cliente:** `configurador.html` (exhibidor en 3D con su logo), `mi-pedido.html?codigo=JD-XXXXX` (estatus en vivo) y `aprobar-render.html`. `seguimiento.html` redirige a Mi pedido.

**Código compartido:** `joart-core.js` (precios, modelos, fórmula de personalizados con niveles/escalones/separadores, lectura de pedidos dictados). `vendor/` trae Three.js.

Backend: Google Apps Script (no está en este repo; localiza cada pedido por su código, no por número de fila). Los estatus y pagos se llevan en el Sheet, no en el panel.

### Notas con tareas (asistente)
La nota «Pendientes» trae tres títulos fijos (ENVIAR, IMPRIMIR, OTROS); lo que se escribe debajo de cada uno va en un recuadro redondeado de su color. Un día se pone con `@mañana` o con los botones. Vistas: Notas, Por día y Enfoque (una tarea a la vez con temporizador). Lógica en `asistente-tareas.js`; pruebas con `node tests/tareas.test.js`. «En revisión» no existe para el asistente hasta que pasa a Imprimir.
