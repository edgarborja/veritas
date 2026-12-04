# Panel de revisión de diseño — Accesibilidad (WCAG 2.2 AA)

**Alcance:** `viewer/index.html`, `viewer/style.css`, `viewer/src/**/*.js` (estado del árbol de trabajo a 3 dic. 2026),
contrastado con `01-informe-ux.md` §8 y `02-sistema-visual.md`. Capturas consultadas: `05-observacion-tablet`,
`06b-observacion-nota-escrita-tablet`, `07-guardado-deshacer-tablet`, `05-observacion-phone`, `03-biblioteca-tablet`.
**Método:** lectura de código y capturas; contrastes calculados con la fórmula WCAG 2.x (script propio). No se ha
probado con un lector de pantalla real ni con zoom real en un iPad: los hallazgos sobre zoom y lectores son
inferencias a partir del CSS y el JS, y conviene confirmarlos en el dispositivo.

Usuarios de referencia: personas mayores o poco técnicas, en tableta vertical (834 × 1112 CSS px en las capturas).

---

## Resumen

| Prioridad | N.º | Temas |
|---|---|---|
| Bloqueante | 3 | Foco que se pierde al repintar tras guardar; barra fija + cabecera fija con zoom 200 % / poca altura; impresión con Ctrl+P en blanco o de otro libro |
| Importante | 11 | «Deshacer» inalcanzable con teclado en 6 s; foco perdido en «Cambiar»/«Cancelar»/etc.; reintento automático que roba el foco; búsqueda sin anuncios; `lang` ausente en lista y título de la ficha; valoración por puntos ilegible en teléfono; estados de avance distinguidos solo por color; nota obligatoria sin asociación; zonas táctiles < 44; segmentos del teléfono de 12 px; pie de impresión no soportado en Safari |
| Menor | 12 | Ver el final |

Lo que está bien hecho (conservar): contraste de **todo el texto** ≥ 4,5:1; nombres accesibles de los botones cortos
del teléfono (cumplen 2.5.3); avance con `aria-label` «Observación 3 de 9, decidida» y `aria-current="step"`;
`announce()` cambia título y enfoca el `h1`; enlace «Saltar al contenido»; diálogo de ayuda nativo con `showModal`;
`prefers-reduced-motion` anula todo; tipos de observación con nombre escrito; sin atajos para decidir.

---

## Contrastes medidos

Texto (mínimo 4,5:1). Todos cumplen; los ajustados están en negrita.

| Primer plano | papel `#f7f5f0` | blanco | pergamino `#f3eee2` | `--wash` `#efebe2` | franja ámbar `#f6ecd9` | franja rosa `#f7e6e2` |
|---|---|---|---|---|---|---|
| `--ink` | 15,63 | 17,03 | 14,71 | 14,31 | 14,53 | 14,09 |
| `--ink-2` | 7,24 | 7,89 | 6,81 | 6,63 | 6,73 | 6,53 |
| `--ink-3` | 5,23 | 5,70 | **4,92** | **4,79** | **4,86** | **4,72** |
| `--accent` | 7,70 | 8,39 | 7,25 | 7,05 | 7,16 | 6,94 |
| `--red` | 6,65 | 7,25 | 6,26 | 6,09 | — | 5,99 |
| `--amber` | 6,13 | 6,68 | 5,77 | 5,61 | 5,70 | — |
| `--blue` | 6,95 | 7,57 | 6,54 | — | — | — |
| `--grey` | 5,71 | 6,22 | 5,37 | — | — | — |
| `--green` | 5,82 | 6,34 | 5,48 | — | — | — |

Blanco sobre `--accent` 8,39; sobre `--accent-hover` 11,09; sobre `--night` 14,53; sobre `--ink` (botón elegido) 17,03.
Barra de decisión (papel al 95 %): `--ink-2` 7,29, `--accent` 7,75.

No texto (mínimo 3:1 para controles y gráficos necesarios):

| Elemento | Razón | Resultado |
|---|---|---|
| `--control` (bordes, puntos vacíos) sobre papel / blanco | 3,23 / 3,52 | Cumple |
| `--control` sobre `--wash` (botón secundario al pasar el cursor) | 2,96 | Por debajo (solo hover; menor) |
| `--line-2` (segmentos «sin decidir» del teléfono) sobre papel | **1,55** | **No cumple** |
| `--line` (pips apagados de la valoración) sobre papel | **1,22** | **No cumple** |
| Ámbar frente a rojo (puntos «informe cambió» / «sin guardar») | **1,09** entre sí | Indistinguibles sin color |
| Pestaña elegida (blanco) sobre `--wash` | 1,12 | Depende del peso de letra y la sombra |
| Contorno de foco `--accent` sobre papel / pergamino | 7,70 / 7,25 | Cumple |
| Línea del temporizador del aviso | 4,16 | Decorativa |

Observación: `--ink-3` cumple AA con poco margen (4,72–4,92) en los fondos tintados. El informe pide 4,5, así que no
es un fallo. Aun así, para lectores mayores conviene subir los versículos de contexto a ≈ 7:1 (p. ej. `#5a554d`)
y atenuarlos solo por tamaño o cursiva (menor, M1).

---

## Bloqueantes

### B1. El foco se pierde de forma imprevisible unos 6 s después de cada decisión
- **Evidencia:** `views/observation.js:133` vuelve a pintar los puntos (`paintDots`, que hace `clear(dots…)`) y la
  barra (`panel.refresh()`) cada vez que la sesión emite un evento. `session.js:146` envía la decisión a los 6 s
  (`UNDO_MS`) y `session.js:197` emite `saved`. `views/decide.js:210-214` solo protege el caso de un `textarea` con
  foco; si el foco está en un botón de decisión, en «Decidir después» o en un punto del avance, se destruye ese nodo.
  Lo mismo ocurre en `views/close.js:119`.
- **Impacto:** el uso normal es decidir, llegar a la observación siguiente, leer y tabular hasta la barra. Justo
  entonces se envía la decisión anterior y el foco salta a `<body>`. Quien usa teclado o VoiceOver/TalkBack pierde su
  sitio y tiene que volver a recorrer la página. Pasa en casi todas las observaciones. Incumple 2.4.3 (orden del foco)
  y 3.2.1/3.2.2 (cambio de contexto no pedido).
- **Arreglo:** no recrear nodos que no han cambiado. En `paintDots`, actualizar `class` y `aria-label` de los `<a>`
  existentes en lugar de `clear()`. En `refresh()`, volver a pintar solo si cambia el estado visible de *este* objetivo
  (`session.mine(target)`). Como red de seguridad, guardar antes de repintar un selector estable del elemento con foco
  (`data-focus-key="choice-agree"`, `"defer"`, `"dot-3"`…) y devolver el foco a su equivalente después.

### B2. Con zoom al 200 % (o con poca altura) la barra fija y la cabecera fija dejan muy poco sitio para leer y tapan el foco
- **Evidencia:** `style.css:95-103` (`.top` siempre `position: sticky`, 56–60 px), `style.css:525-543` (`.review .decide`
  fija, `max-height: 80vh`). No hay `scroll-padding` en ningún sitio. En la captura `06b-observacion-nota-escrita-tablet`,
  a tamaño normal, la barra con la nota abierta ya ocupa ≈ 34 % de la pantalla. Al 200 % en tableta vertical
  (≈ 417 × 556 CSS px, diseño de teléfono): cabecera 56 px + barra con nota (pregunta, botones, etiqueta, `textarea` de
  96 px, pie, salidas) ≈ 330–445 px. Quedan unos 55–170 px para el texto bíblico. Con la franja ámbar del «informe
  cambió» queda casi nada. Lo mismo pasa en un teléfono en horizontal (≈ 375 px de alto) sin zoom.
- **Impacto:** quien amplía (el perfil típico de este público) no puede leer el pasaje mientras escribe la nota.
  Al tabular por el contenido (plegables, «Ver el pasaje completo», enlaces del razonamiento) el elemento con foco
  queda debajo de la barra o de la cabecera. Incumple 2.4.11 (foco no tapado, mínimo) y el espíritu de 1.4.10 (reflow).
  El informe pide expresamente que funcione al 200 %.
- **Arreglo:**
  1. `html { scroll-padding-top: var(--top-h); scroll-padding-bottom: calc(var(--bar-h) + 16px); }`. `--bar-h` ya se
     mide en `observation.js:143`.
  2. `@media (max-height: 560px) { .top { position: static; } .review .decide { position: static; max-height: none; margin-top: var(--s6); } }`.
     Con poca altura la barra pasa al final del contenido. Así ocurre al 200 % en tableta y en teléfono horizontal.
  3. Mientras se escribe la nota, encoger la barra: ocultar la pregunta repetida o el `textarea` a 3 filas sin
     `min-height: 96px`, y dejar que el contenido siga visible.
  4. Comprobarlo en un iPad real con zoom de Safari al 200 % y con «Texto más grande».

### B3. Imprimir con el menú del navegador da una página en blanco o el informe de otro libro
- **Evidencia:** `style.css:798` oculta en impresión todo menos `#print-root`. `#print-root` solo se rellena en
  `print.js:49-77` al pulsar «Imprimir informe», y nunca se vacía.
- **Impacto:** quien pulsa Compartir → Imprimir en el iPad, o Ctrl/Cmd+P, en cualquier pantalla obtiene una hoja vacía.
  Peor: después de imprimir el libro A, imprimir desde la ficha del libro B saca el informe de A, con «Mi decisión» de
  A. Para un público que imprime para leer en papel, esto es un fallo grave de comprensión y de confianza (no es un
  criterio WCAG concreto, pero bloquea la tarea de impresión del §8).
- **Arreglo:** vaciar `#print-root` en `afterprint` y al cambiar de ruta. Aplicar `body > *:not(#print-root){display:none}`
  solo cuando `#print-root` tiene contenido (`body.printing`, que pone y quita `printReport`). Sin informe preparado,
  dejar una hoja de estilos de impresión mínima de la pantalla actual (sin cabecera, sin barra fija, tinta negra).

---

## Importantes

### I1. «Deshacer» dura 6 s y es casi inalcanzable con teclado o lector de pantalla
- **Evidencia:** `shell.js:142-161` (aviso con `setTimeout` de 6000 ms, sin pausa al pasar el cursor ni al recibir
  foco). El aviso va después de `<main>` en el DOM (`index.html:24`), mientras el foco salta al `h1` de la pantalla
  nueva (`observation.js:124`). Botones de acción de 36 px de alto (`style.css:634`). Captura `07-guardado-deshacer-tablet`.
- **Impacto:** para llegar a «Deshacer» con tabulador hay que cruzar flechas, 9 puntos, paneles y barra: imposible en
  6 s. Una persona mayor que lee despacio el aviso tampoco llega con el dedo. Existe la alternativa «Cambiar», así que no
  es un fallo estricto de 2.2.1, pero sí la red de seguridad principal del diseño.
- **Arreglo:** pausar el temporizador con `mouseenter`/`focusin`/`touchstart` en el aviso y reanudarlo al salir.
  Subir el plazo a ≥ 10 s, o ajustarlo con `UNDO_MS`. Al llegar a la pantalla nueva, añadir junto al avance un enlace
  persistente «Deshacer la última decisión» mientras siga retenida. Anunciar «Guardado. Puede deshacerlo durante 10
  segundos».

### I2. El foco se pierde al pulsar «Cambiar», «Cancelar», «No cambiar», «Reutilizar esta nota», «Reintentar» o al soltar una opción
- **Evidencia:** `views/decide.js:57` («Cambiar» → `render()`), `:162-166` («Cancelar»), `:191` («No cambiar»),
  `:102-106` («Reutilizar»), `:92` + `session.retry` («Reintentar»), `:125-128` (al volver a pulsar la opción elegida
  no hay `textarea` al que llevar el foco). También `views/close.js:34-46` (tras decidir sobre el informe, la barra pasa
  a `renderDone` y el foco cae a `<body>`). Además: `views/observation.js:169` y `views/book.js:72,80` («Ver el pasaje
  completo», «Leer más», «Ver las N advertencias» se eliminan u ocultan con el foco puesto) y `views/help.js:13-24`
  («Desvincular» → «Cancelar» dentro del diálogo).
- **Impacto:** tras cada una de estas acciones, quien usa teclado o lector de pantalla queda «en ninguna parte» y debe
  empezar desde arriba. Incumple 2.4.3.
- **Arreglo:** después de cada `render()`, mover el foco a un destino lógico. «Cambiar» → primer botón de decisión.
  «Cancelar»/soltar opción → el botón de la opción que se estaba redactando. «Reutilizar» → el `textarea`.
  «Reintentar» → el mensaje de estado o el mismo botón recreado. Decidir en el cierre → el `h1` (que cambia de texto)
  o el botón «Siguiente libro». «Leer más» → el párrafo ampliado (`tabindex="-1"`). «Ver el pasaje completo» → el
  primer versículo nuevo. En la ayuda → el botón «Sí, desvincular» o «Desvincular este dispositivo».

### I3. El reintento automático cada 30 s roba el foco y repite el anuncio
- **Evidencia:** `views/gate.js:127` → `main.js` `connect()` → `gate.opening()` → `announce()` enfoca el `h1` «Abriendo…»
  y, si vuelve a fallar, el `h1` de «No hemos podido…». En pantallas internas, `shell.js:96` vuelve a ejecutar `run()`,
  que sustituye el contenido por el esqueleto.
- **Impacto:** quien está leyendo los datos técnicos, copiando la clave o a punto de pulsar «Solicitar acceso» pierde
  el foco cada medio minuto, y el lector vuelve a leer el título. Incumple 3.2.1/2.2.4 (interrupciones) en la práctica.
- **Arreglo:** el reintento silencioso no debe volver a dibujar la puerta. Mantener la pantalla y cambiar solo una línea
  de estado (`role="status"`: «Intentándolo de nuevo…»). Navegar y enfocar únicamente cuando la conexión tenga éxito.

### I4. La búsqueda y las pestañas de la biblioteca no anuncian resultados
- **Evidencia:** `views/library.js:104-110` (búsqueda con retardo de 350 ms), `:115-118` (pestañas), `:82-86` (estado
  vacío y «Cargando más libros…» sin `role="status"`).
- **Impacto:** un usuario de lector de pantalla escribe «Reino» y no sabe si la lista ha cambiado, cuántos libros hay o
  si no hay ninguno («Ningún libro coincide…» aparece en silencio). Incumple 4.1.3 (mensajes de estado).
- **Arreglo:** una región `role="status"` fija bajo las herramientas que diga, al terminar cada carga, «12 libros» /
  «Ningún libro coincide con “Reino”» / «Mostrando: Revisados, 3 libros». Poner `role="status"` también en la nota
  «Cargando más libros…».

### I5. Faltan marcas de idioma en títulos en otro idioma
- **Evidencia:** `views/library.js:162` (`book-title` sin `lang`) y `views/book.js:27` (`h1` de la ficha sin `lang`
  cuando el título está en el idioma original, es decir, sin `original_title`). Solo `home.js:41` y el «Título
  original» de `book.js:96` lo aplican. `print.js:57-58` tampoco. `demo.js:145` muestra que el campo `language` existe.
- **Impacto:** VoiceOver lee *The Gospel of the Kingdom* con fonética española, a veces ininteligible. Incumple 3.1.2
  (idioma de las partes) y el requisito expreso del §8.
- **Arreglo:** función única `titleLang(row)` = `row.language && row.language !== "es" && !row.original_title ? row.language : null`,
  aplicada en `bookRow`, en el `h1` de la ficha, en el enlace de vuelta (`back-text`) de la observación y del cierre,
  y en la portada impresa. Si el contrato trae `original_title`, mostrarlo también en la fila de la biblioteca con su `lang`.

### I6. La valoración por dimensiones es ilegible en teléfono (para todos) y poco visible en tableta
- **Evidencia:** `views/book.js:136` (pips `aria-hidden`), `style.css:755` (`.dim-value { display: none }` en < 600 px),
  `style.css:440-441` (pip apagado `--line` sobre papel, 1,22:1).
- **Impacto:** en teléfono, el lector de pantalla no oye ninguna valoración (el texto está oculto y los pips, también).
  Quien ve apenas distingue los pips apagados, así que «2 de 4» parece «2». Incumple 1.1.1/1.3.1 y 1.4.11.
- **Arreglo:** no ocultar `.dim-value` en teléfono; ponerlo debajo del nombre si falta sitio. Pips apagados con borde
  `--control` (3,23:1) y fondo transparente. Si se mantienen los pips, `aria-hidden` está bien siempre que el texto
  siga presente.

### I7. Estados del avance que solo se distinguen por el color
- **Evidencia:** `style.css:476-477` (tableta: «el informe cambió» y «sin guardar» son el mismo punto de 6 px con
  anillo; solo cambia ámbar/rojo, con 1,09:1 entre sí). `style.css:764-768` (teléfono: segmentos de 4 px; «sin decidir»
  `--line-2` sobre papel 1,55:1; ámbar, rojo y negro solo por color). Captura `05-observacion-phone`: los segmentos
  vacíos apenas se ven.
- **Impacto:** con daltonismo rojo-verde (≈ 8 % de los hombres, más frecuente con la edad junto a cataratas) no se
  distingue qué observación falló al guardar, que es justo la que hay que reintentar. Incumple 1.4.1 y, en teléfono,
  1.4.11.
- **Arreglo:** formas distintas. «Sin guardar»: punto con «!» o rombo. «Informe cambió»: anillo discontinuo o
  triángulo pequeño. En teléfono, segmentos «sin decidir» con borde `--control` de 1 px. Añadir bajo el avance una
  leyenda en texto cuando haya alguno de estos estados: «1 sin guardar · 1 con el informe cambiado».

### I8. Nota obligatoria: pista no asociada y botón «Guardar» que desaparece del tabulador
- **Evidencia:** `views/decide.js:139-150` (`textarea` sin `aria-describedby` ni `aria-required`; `save.disabled = true`
  mientras está vacía; la pista «Escriba una nota para guardar.» no está enlazada al campo).
- **Impacto:** con teclado, «Guardar» desactivado no recibe foco. El usuario tabula de la nota a «Cancelar» y no
  encuentra cómo guardar ni por qué. El lector de pantalla no anuncia que la nota es obligatoria. Debilita 3.3.2 y 1.3.1.
- **Arreglo:** `aria-required="true"` y `aria-describedby="<id pista> <id contador>"` en el `textarea`. Usar
  `aria-disabled="true"` en lugar de `disabled`: el botón sigue enfocable y, al pulsarlo vacío, enfoca el campo y
  muestra la pista en una región `role="status"`. Mantener el tono sin rojo.

### I9. Zonas táctiles por debajo de los 44 × 44 px exigidos por el informe
- **Evidencia (todas cumplen el mínimo AA de 24 px de 2.5.8, pero no el requisito del proyecto):**
  - Acciones del aviso «Deshacer», «Añadir una nota», «Reintentar», «Ver»: 36 px de alto (`style.css:634`); cerrar
    aviso: 32 × 32 (`style.css:636`).
  - «Reintentar» de la franja de error: `.btn.small` 36 px (`style.css:220`, `decide.js:92`).
  - Enlaces `.link` con `min-height: 24px` (`style.css:194`): «Cambiar», «Leer más», «Ver las N advertencias»,
    «¿Qué se leyó?», «Reutilizar esta nota», «Ver el pasaje completo», «Ordenar por título».
  - Pestañas de la biblioteca: 42 px (`style.css:341`).
- **Impacto:** las acciones de recuperación (deshacer, reintentar) son justo las que tienen la zona más pequeña. Con
  temblor o poca precisión, un fallo de toque.
- **Arreglo:** `min-height: 44px` en `.toast-action`, `.btn.small` (o no usar `.small` para «Reintentar») y `.link`
  (con `display: inline-flex; align-items: center` o un área ampliada con `padding` y margen negativo). `.toast-close`
  44 × 44. Pestañas a 44.

### I10. Segmentos del avance en teléfono: 12 px de alto como enlaces
- **Evidencia:** `style.css:763` (`.dot { height: 12px }` en < 600 px). Cada segmento es un `<a>` (`observation.js:54`).
- **Impacto:** imposible acertar con el dedo, sobre todo con más de 9 observaciones (con 20, cada segmento mide ≈ 15 px
  de ancho). Además, la fila queda justo bajo las flechas, así que un toque fallido puede navegar a otra observación.
  Probable fallo de 2.5.8 con muchas observaciones; fallo seguro del requisito de 44 px.
- **Arreglo:** en teléfono, que los segmentos sean solo indicador (`aria-hidden`, sin enlace) y que la navegación se
  haga con las flechas y «5 de 9». O bien dar a cada enlace 44 px de alto con el segmento visual de 4–8 px centrado
  dentro. El informe ya aceptó que en teléfono sean «segmentos de una barra».

### I11. El pie «Contenido privado. No distribuir.» y la paginación no salen en Safari ni en Firefox
- **Evidencia:** `style.css:792-796` usa cajas de margen `@bottom-left`/`@bottom-right`. Safari (el navegador del iPad
  de referencia) y Firefox no las admiten; Chrome solo desde la versión 131.
- **Impacto:** en el dispositivo de referencia el informe impreso no lleva el aviso en cada página ni el número de
  página (requisito del §8). Solo aparece en la portada y al final.
- **Arreglo:** no confiar en las cajas de margen. Repetir el aviso en el encabezado de cada `.print-observation`
  (`print-label` discreto) o usar un `position: fixed; bottom: 0` en impresión, que Safari repite en cada página.
  Aceptar que el número de página depende del navegador y documentarlo.

---

## Menores

- **M1. Versículos de contexto con margen justo:** `--ink-3` 4,92:1 sobre pergamino y 4,86 sobre la franja ámbar
  (`style.css:12, 502-503`). Cumple, pero el informe dice «atenuar por peso o tamaño, no por contraste». Propuesta:
  `#5a554d` (≈ 6,3:1 sobre pergamino) y cursiva o un tamaño algo menor para distinguirlos.
- **M2. Campo de búsqueda solo con marcador de posición:** `views/library.js:102` usa `placeholder` + `aria-label`, sin
  etiqueta visible. Al escribir desaparece el rótulo, y el gris por defecto del marcador varía por navegador (≈ 2,3–4,6:1).
  Añadir `::placeholder { color: var(--ink-2); opacity: 1 }` o una etiqueta visible «Buscar».
- **M3. Formulario técnico:** `views/gate.js:48` muestra el error en `role="status"`, pero no marca el campo
  (`aria-invalid`, `aria-describedby`) ni lo enfoca. Añadir ambos y enfocar el campo.
- **M4. Contador de caracteres ruidoso:** `views/decide.js:143` con `aria-live="polite"` habla en cada pulsación a
  partir de 1800. Anunciar solo en 1800, 1900 y 2000. `maxlength` corta sin aviso lo que se pega: avisar.
- **M5. `aria-pressed` en «Sí, es correcta»:** `decide.js:121`. El botón guarda al momento, pero se anuncia como
  conmutador «no pulsado». Quitar `aria-pressed` a «Sí»; en «En parte» y «No», `aria-expanded` + `aria-controls` del
  campo de nota es más fiel.
- **M6. Orden visual y orden de foco en teléfono:** `style.css:758-761`. Visualmente: ‹ 5 de 9 › y debajo los
  segmentos. En el DOM: ‹, segmentos, ›. Se resuelve con I10.
- **M7. Flechas ← → globales:** `observation.js:134-139` navegan aunque el foco esté en un botón de decisión o en un
  `summary`, donde la flecha se espera para desplazarse. Limitarlas a cuando el foco está en `body`, en el `h1` o en
  el avance. No es fallo de 2.1.4 (no son teclas de carácter).
- **M8. Estado de conexión solo en `title` y color:** `shell.js:37` (`title` no llega de forma fiable al lector ni al
  tacto). Incluir el estado en el texto oculto del botón (`.sr`: «La biblioteca no responde»). En teléfono «Ayuda»
  desaparece (`style.css:726`) y solo se llega tocando el nombre: valorar un icono «?» con nombre accesible.
- **M9. Pliegues de la biblioteca sin indicador visual:** `views/library.js:47-48` no añade la flecha `icon-down`
  (captura `03-biblioteca-tablet`, «Libros de menor relevancia… 5» parece texto). Añadir el icono como en los demás
  `details`.
- **M10. Indicación de estado débil en pestañas y navegación:** la pestaña elegida se distingue por fondo blanco sobre
  `--wash` (1,12:1) más negrita (`style.css:342`); el enlace actual de la cabecera solo por tinta y peso
  (`style.css:133`). Añadir subrayado inferior de 2 px o un borde `--control`.
- **M11. Botón «Imprimir informe»:** `print.js:11-12` lo desactiva con el foco dentro (el foco se pierde) y los
  mensajes «Preparando…» / «No se pudo preparar» no se anuncian. Usar `aria-disabled` y una región `role="status"`.
- **M12. Aviso de fallo y texto truncado:** el aviso persistente de fallo (`main.js:61`, `ms: 0`) usa la misma región
  `polite`. Para un fallo, mejor `role="alert"`, y en pantallas sin barra (`--bar-h: 0`) puede tapar contenido o el foco
  hasta cerrarlo. Además, títulos truncados con `text-overflow: ellipsis` (`.back-text`, `.brand`, `.book-author` en
  ≥ 600 px; `style.css:116-118, 183, 363`) no dejan ver el texto completo: permitir dos líneas.
  Impresión: etiquetas a 8,5 pt (`style.css:810, 819`) son pequeñas para lectores mayores; subir a 9,5–10 pt.

---

## Comprobaciones pendientes en dispositivo real

1. iPad + VoiceOver: recorrido completo de una observación, decidir, oír «Guardado», intentar «Deshacer» (I1),
   tabular en la barra durante el envío (B1).
2. iPad Safari con zoom de página al 200 % y con «Texto más grande» del sistema: observación con nota abierta y con
   franja ámbar (B2).
3. Reflow a 320 CSS px: el código no muestra desbordamientos (rejillas con `minmax(0,1fr)`, `flex-wrap`), pero
   `margin: auto calc(50% - 50vw)` en la barra (`style.css:529`) puede producir desplazamiento horizontal en
   escritorio con barras de desplazamiento clásicas (Windows). Verificar.
4. Imprimir desde Safari en iPad: portada, pie y cortes de página (B3, I11).
