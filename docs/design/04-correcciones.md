# Veritas — Correcciones tras el panel (ronda 1)

Consolida los cinco informes de `03-panel/` y la prueba con el worker real. Donde los expertos discrepan, la decisión
del coordinador está marcada **Decisión**. Cada punto remite al informe de origen para el detalle; aplique allí los
valores concretos salvo que aquí se diga otra cosa. Orden de trabajo: A (bloqueantes) → B → C.

## Cambios ya hechos en los datos (no requieren trabajo, solo usarlos)

- `conflict.statement` es ahora **la paráfrasis de lo que dice el libro** (antes era la formulación del informe, que a
  veces mezclaba comentario de la IA). La formulación del informe llega aparte en `conflict.flagged` (voz de la IA).
- `conflict.excerpt` (opcional, **apagado por defecto** hasta que el propietario decida sobre licencias):
  `{ text, translation_es }` — el fragmento literal del libro y, si el libro no está en español, la traducción
  automática del párrafo. Puede ser `null` o no existir.
- `library.name` es «Biblioteca del Reino» (ya no se trunca). La cabecera debe truncar con elegancia nombres largos.
- El demo ya cita la **Reina-Valera 1909** (dominio público) en `demo-data.js`: la RVR1960 tiene derechos y el
  repositorio es público. La versión bíblica que se muestra debe salir de los datos: `framework.bible_version`
  (paquete real: «RVR1960»; demo: «RV1909»), con «RVR1960» solo como respaldo. Elimine `BIBLE_VERSION` fijo.

## A. Bloqueantes

1. **Tres voces sin mezcla** (usuario B1, B2).
   - «El libro dice» muestra `statement` con una etiqueta discreta «resumen de la IA». Si hay `excerpt`, un plegable
     «Ver el texto del libro» muestra el texto literal (con `lang` del libro) y, si existe, «Traducción automática del
     párrafo». Si no hay `excerpt`: una línea «Puede comprobarlo en el libro, p. 26.» (o sin página si no la hay).
   - La relación del pasaje («contradice / pone en duda / matiza») sale de junto a la referencia bíblica y pasa al
     bloque «Por qué se señala · IA · borrador»: «La IA cree que este pasaje *pone en duda* lo que dice el libro.»
   - `flagged` va en «Ver el razonamiento completo», como «Cómo lo formuló el análisis».
2. **La pregunta** (usuario B3). **Decisión:** se mantiene una sola pregunta (sencillez), con una línea fija debajo,
   en tipografía de interfaz: «Es correcta si el libro dice eso y el pasaje plantea de verdad esa dificultad.» La
   Ayuda define las tres respuestas con esa misma regla (ver redacción, punto de «Sí, es correcta»).
3. **Botones de decisión de igual peso en todos los anchos** (dirección visual, redacción §8). **Decisión:** botones
   de dos líneas con la misma estructura, palabra principal + aclaración: «**Sí** / es correcta», «**En parte** / hay
   que corregirla», «**No** / no es correcta». Mismo alto siempre. En teléfono, la aclaración puede ocultarse
   visualmente pero queda en el nombre accesible. Los valores del protocolo no cambian.
4. **La barra de decisión no tapa lo que se juzga** (dirección visual B1, accesibilidad B2): `max-height: 50dvh`;
   al escribir la nota se ocultan la pregunta y las salidas; «Ver lo que dijeron los revisores» va en el cuerpo, no
   en la barra; `scroll-padding-top/bottom` igual a la altura de cabecera y barra; con zoom alto (o poca altura de
   ventana) la barra deja de ser fija.
5. **Rejilla única** (dirección visual B2): dos anchos de contenido, 728 px (lectura) y 1168 px (observación a dos
   columnas, biblioteca), mismo borde izquierdo en todas las pantallas de cada ancho.
6. **Hover solo con ratón** (dirección visual B3): todos los `:hover` dentro de `@media (hover: hover)`; estados
   `:active` en todos los controles; al avanzar a la siguiente observación, el foco va al título de la observación
   (no queda sobre un botón).
7. **Rol lector sin barra** (dirección visual B4): el lector no tiene barra fija; en su lugar, al final de la
   observación, la decisión final del responsable si existe.
8. **Foco estable** (accesibilidad B1): repintar los puntos de avance y la barra sin destruir el elemento con foco
   (actualizar atributos/clases en sitio), y devolver el foco en «Cambiar», «Cancelar», «Leer más», «Ver el pasaje
   completo», «Reintentar» y en el cierre.
9. **Impresión fiable** (accesibilidad B3): vaciar `#print-root` tras imprimir (`afterprint`) y que imprimir desde el
   menú del navegador en una ficha imprima esa ficha; pie «Contenido privado. No distribuir.» y paginación que
   funcionen también en Safari (pie como elemento repetido con `position: fixed` en `@media print`, no solo
   `@page` margin boxes). Botón «Imprimir informe» también en el cierre del libro.

## B. Importantes

10. **Rastro de «Decidir después»** (usuario): en el cierre, «Quedan 2 para después» separadas de «sin ver»; leyenda
    de los puntos de avance (decidida · para después · actual · sin ver) en la Ayuda y como `title`; en Inicio, si
    hay aplazadas en el libro en curso, «Lleva 3 de 9 · 2 para después».
11. **Decisión desactualizada** (usuario, redacción): sin alarma. Texto: «El análisis de esta observación se
    actualizó después de su decisión del 12 de marzo. Su decisión anterior fue *En parte*. ¿Sigue valiendo?» con su
    nota anterior visible. En Inicio: «1 decisión suya necesita revisarse».
12. **Sensibilidad teológica del detalle** (usuario §5): el razonamiento completo usa solo etiquetas del `framework`
    (ya en lenguaje llano), sin códigos (T6, A01, E08) salvo un código pequeño al final para quien deba citarlo, y en
    condicional: «Según el análisis, …». Las advertencias y la tesis de la ficha llevan delante «Según las partes
    leídas:» con «¿Qué se leyó?» al lado, visible, no tras un enlace escondido.
13. **Etiqueta de posible contradicción en la lista** (usuario §5): en la Biblioteca, texto neutro («1 posible
    contradicción») con el punto de color pequeño, sin píldora roja. La píldora de color queda para la observación.
14. **Semántica del color** (dirección visual): los colores de tipo de observación no se reutilizan para estados del
    sistema (avance, conexión, errores). Estados: azul tinta (actual), gris (sin ver), negro (decidida), y para
    «para después» un anillo, no un color. Puntos de avance con forma distinta, no solo color (accesibilidad §1).
15. **Aviso «Guardado · Deshacer»** (accesibilidad §5, usuario): no tapa controles; se pausa mientras tiene foco o el
    puntero encima; alcanzable con teclado (situarlo en el DOM junto a la barra); 10 s en vez de 6; anunciado con
    `aria-live="polite"`. «Añadir una nota» aparece en la observación recién decidida (al volver), no en la siguiente.
16. **Áreas táctiles de 44 px** en avisos, enlaces `.link`, pestañas y segmentos de avance (accesibilidad §7). En
    teléfono, la valoración por dimensiones visible como lista de texto.
17. **Idioma**: `lang` en títulos originales y en el fragmento literal; nota obligatoria enlazada a su pista con
    `aria-describedby`; «Guardar» desactivado con `aria-disabled` (sigue en el tabulador).
18. **Anuncios en la Biblioteca**: «12 libros» al buscar o cambiar de pestaña (`aria-live`); el reintento automático
    no mueve el foco ni repite anuncios.
19. **Contraste**: subir `--ink-3` para los versículos de contexto; elementos gráficos ≥ 3:1.
20. **Tokens** (dirección visual §7): escala de letra 14·16·18·21·28·34 (13 solo para números de versículo); radios
    8·12·16·20; un solo estilo de plegable en todo el producto.

## C. Redacción

21. Aplicar los cambios A y B de `03-panel/redaccion.md` y los textos revisados de Bienvenida y Ayuda, con estas
    decisiones: «¿El informe describe bien este libro?»; nunca «su equipo está apagado» («No hemos recibido respuesta
    de la biblioteca. Puede que el equipo donde se guarda no esté conectado.»); **Decisión** sobre el rol: la cabecera
    muestra solo el nombre; el rol se explica en Ayuda («Puede revisar» / «Puede consultar» / «Responsable de la
    biblioteca»), sin adivinar género; «Ha terminado su revisión de este libro»; sin «nosotros» sin referente salvo en
    mensajes del sistema; introducir «inteligencia artificial (IA)» en la Bienvenida.
22. Ayuda: «Si quiere usar Veritas en otro dispositivo, pida otro enlace a la persona responsable: cada enlace sirve
    para un solo dispositivo.»

## D. Arquitectura (de `03-panel/arquitectura.md`)

Ya resuelto en el worker (úselo):
- `review.list` ahora es **paginado**: `{ book, decisions, hidden, offset, next, total }`; pida páginas con `offset`
  hasta `next === null`. La ficha y la observación no deben esperar a esta llamada para mostrarse (B2).
- La importación rechaza observaciones sin `target_hash` o con un hash distinto del de su afirmación (I5), y cabeceras
  de libro que no quepan en un mensaje junto con la fila de la fuente (I6).
- Nuevo método `me.leave` (todos los roles): «Desvincular este dispositivo» debe llamarlo antes de borrar los datos
  locales, para que la clave deje de estar autorizada (I10). Si no hay respuesta, se desvincula igualmente en local y
  se dice: «Este dispositivo ya no abrirá la biblioteca. Si quiere retirar también su acceso, avise a la persona
  responsable.»

En el viewer:
- **B1** carrera al decidir de nuevo mientras se envía: borrar del mapa solo si `this.local.get(key) === entry`.
- **I1/I2 bandeja de salida**: decisiones pendientes de envío (incluidas las retenidas por «Deshacer» y las fallidas)
  en `localStorage` (son texto de la persona, no contenido de libros: permitido), reenviadas al arrancar y en
  `pagehide`/`visibilitychange`; el borrador de nota se borra solo cuando el worker confirma. Si al reenviar el
  objetivo ya cambió (`stale`), se conserva la nota y se muestra la franja de decisión desactualizada.
- **I3/I4**: un fallo al cargar páginas de `book.conflicts` deja el libro en estado de error con «Reintentar»; nunca
  «sin observaciones». Tras `stale`, `reload()` vuelve a pedir conflictos y afirmaciones.
- **I7**: la invitación sin respuesta no se pierde: guardarla en `sessionStorage` hasta que el canje responda
  `approved`/`denied`, y reintentar `pair` (no solo `info`).
- **I8**: un único arranque de la aplicación (sin doble router tras aprobar «Solicitar acceso»).
- **I9**: claves de almacenamiento con espacio de nombres propio (`veritas:` + id del worker para lo que dependa de
  él); la identidad del dispositivo bajo `veritas:identity`, migrando la clave antigua si existe.
- **I11**: búsqueda con espera de 400 ms y sin recargar la lista entera al cambiar de pestaña si ya la tiene; respetar
  el límite de 60 solicitudes por minuto (cuente las llamadas por pantalla en el documento).
- **M6**: ignorar `?demo` si la página se abrió con un enlace de invitación.
- Resto de importantes y menores del informe, a su criterio.

## Verificación al terminar

- `npm run build`, capturas en los tres anchos de las pantallas cambiadas y los estados nuevos (incluidos: aplazada,
  pedir otra opinión, fragmento literal abierto y ausente, impresión a PDF), sin errores de consola ni de CSP.
- Sustituir `docs/design/capturas/` por una **selección** de unas 12 capturas en tableta (≤ 3 MB en total) y mover el
  resto fuera del repositorio (`/private/tmp/claude-501/s/171401115810/scratchpad/capturas-completas/`).
- Guardar los guiones de Playwright usados en `scripts/screenshots.mjs` (contra `?demo`, sin datos reales), para que
  la verificación sea repetible.
