# Veritas — Panel de revisión: dirección visual

- Fecha: 3 de diciembre de 2026
- Material revisado: `docs/design/02-sistema-visual.md`, `viewer/style.css` (827 líneas) y las capturas de
  `docs/design/capturas/`.
- Alcance de la revisión: abrí unas 60 de las 102 capturas. Vi las pantallas 01 a 13b y los estados 20 a 30 en
  tableta (la referencia), y las variantes de escritorio y teléfono de las pantallas principales (inicio, biblioteca,
  ficha, observación en sus estados, cierre, ayuda). No abrí las variantes de escritorio y teléfono de la mayoría de
  los estados 20 a 30 ni algunas de 02b, 03c, 03d, 10, 11b, 11c y 13.
- Límite: las transiciones y los estados hover, pressed y focus se juzgan por el CSS y por lo poco que dejan ver las
  capturas estáticas. No ejecuté el visor.
- No se modificó ningún archivo del proyecto. Los valores CSS son propuestas sin probar.

## Veredicto

La base es buena y tiene carácter: papel, tinta, un solo azul y la idea de las tres voces. Inicio, Bienvenida y la
observación en tableta ya parecen un producto editorial y no una plantilla.

Lo que impide firmarlo son cuatro fallos y una falta de disciplina:

1. La barra de decisión crece hasta tapar lo que se está juzgando.
2. La rejilla salta entre pantallas.
3. El hover de escritorio hace que un botón parezca elegido de antemano.
4. La pantalla de lectura tiene una barra fija rota.
5. El sistema tiene demasiados valores casi iguales: 14 tamaños de letra, 10 radios y 4 estilos de plegable.

---

## 1. Bloqueante

### B1. La barra de decisión crece hasta tapar el contenido

Evidencia: `06b-observacion-nota-escrita-phone.png`, `13b-responsable-observacion-phone.png`,
`13b-responsable-observacion-tablet.png`, `06b-observacion-nota-escrita-tablet.png`.

- En teléfono, con la nota abierta, la barra ocupa unos 378 de 844 px (45 %) antes de que aparezca el teclado. Con
  el teclado en pantalla no queda pasaje a la vista. Se escribe «por qué no es correcta» sin poder leer lo que se
  juzga.
- En la vista de responsable, «Ver lo que dijeron los revisores» se abre dentro de la barra fija. En teléfono la
  barra llega al 46 % y corta «El libro dice» a media frase.
- `max-height: 80dvh` con `overflow-y: auto` permite una barra con desplazamiento propio sobre una página que
  también se desplaza.

Cambio propuesto: la barra contiene solo la pregunta, los tres botones, las dos salidas y, al componer, el campo.

```css
.review .decide { max-height: 50dvh; }
.review .decide.composing .ways-out { display: none; }      /* «Cancelar» ya devuelve a ellas */
.review .decide.composing .ask { display: none; }            /* el botón elegido ya dice qué se respondió */
.compose textarea { min-height: 72px; max-height: 22dvh; resize: none; field-sizing: content; }
@media (max-width: 599px) {
  .compose-foot { flex-direction: row; align-items: center; } /* aviso a la izquierda, acciones a la derecha */
}
```

`.peek` debe salir de la barra y renderizarse en el cuerpo, en `.decide-detail`, encima de «Ver el razonamiento
completo». Es lectura previa a decidir, no parte de la decisión.

### B2. La rejilla salta entre pantallas

Evidencia: `02-inicio-tablet.png` frente a `03-biblioteca-tablet.png` y `03c-biblioteca-contradicciones-tablet.png`;
en escritorio, `02-inicio-desktop.png`, `03-biblioteca-desktop.png`, `04-ficha-desktop.png` y
`05-observacion-desktop.png`.

- En tableta, Inicio, ficha, observación y cierre viven en una columna con margen de 77 px. Biblioteca y sus listas
  derivadas se pegan a 24 px. Al tocar «Ver» en Inicio, el título y el enlace «‹ Inicio» saltan 53 px a la izquierda.
- En escritorio hay cuatro bordes izquierdos: 80 (cabecera y observación), 120 (ficha), 200 (biblioteca) y 300
  (inicio y cierre). Ninguno coincide con la cabecera salvo la observación.

Cambio propuesto: dos anchos y ninguno más.

```css
.page, .page.narrow            { max-width: 728px; }   /* lectura: inicio, biblioteca, cierre, estados */
.page.wide, .page.book-page    { max-width: 1168px; }  /* trabajo: ficha y observación, alineadas con la cabecera */
.book-grid { grid-template-columns: minmax(0, 680px) 320px; justify-content: space-between; }
```

La biblioteca usaría la fila de dos líneas de tableta en todos los anchos desde 600 px (columna de 728). Es mejor
fila que la de escritorio, donde el autor queda en una columna a x=646 que no se alinea con nada. Así se puede
eliminar la rejilla `1fr 250px 160px`.

### B3. En escritorio, el hover hace que un botón parezca preseleccionado

Evidencia: `07-guardado-deshacer-desktop.png`. Tras pulsar «Sí» la pantalla avanza a la observación 6 y «Sí, es
correcta» aparece con relleno `--wash` y borde tinta, porque el cursor sigue encima.

Esto contradice el principio 5 («sin valores por defecto») en el momento central del producto. Además, de los 21
`:hover` del CSS solo `.choice` está dentro de `@media (hover: hover)`. En iPad, que es el dispositivo de
referencia, el resto queda pegado tras cada toque.

```css
@media (hover: hover) {
  .choice:hover { background: var(--surface); border-color: var(--ink); }  /* solo borde, sin relleno */
  /* mover aquí TODOS los demás :hover (.btn, .top nav a, .icon-btn, .step-arrow, .dot, .fold summary…) */
}
.choice:active { background: var(--wash); transform: scale(0.985); }
```

Al cambiar de observación conviene además quitar el foco del botón pulsado y llevarlo al contenido.

### B4. La barra de lectura está rota y sobra

Evidencia: `13-lector-observacion-tablet.png`. Al pie hay una barra fija con «Usted tiene acceso de lectura.», una
segunda línea cortada por el borde inferior y, encima, un filete huérfano sin contenido.

Una barra fija y translúcida para un texto que no cambia ni se pulsa es ruido permanente.

Cambio propuesto: para quien solo lee, no hay barra. La frase pasa al antetítulo («Tensión | Observación de la IA,
en borrador · Solo lectura») o a un `.quiet-note` bajo el avance. `.decide-detail` no debe pintar su `border-top`
cuando es lo último de la página.

---

## 2. Importante

### I1. Observación en escritorio: pregunta partida y columna izquierda vacía

Evidencia: `05-observacion-desktop.png`, `05b-observacion-pasajes-desktop.png`, `09-observacion-decidida-desktop.png`.

- «¿Es correcta esta / observación?» se parte en dos líneas porque los botones reservan 780 px. Es la frase más
  importante de la pantalla.
- Al desplazar por varios pasajes, la mitad izquierda queda en blanco: la afirmación del libro ya salió de la vista
  y es justo lo que hay que comparar.

```css
.review .decide { grid-template-columns: auto minmax(0, 660px); justify-content: space-between; }
.review .decide .question { white-space: nowrap; }
@media (min-width: 900px) {
  .voice-book { position: sticky; top: calc(var(--top-h) + var(--s4)); }
}
```

### I2. Los tres botones no pesan lo mismo

Evidencia: `05-observacion-tablet.png`, `11-cierre-pregunta-tablet.png`, `11-cierre-pregunta-desktop.png`.

«En parte: hay que corregirla» se parte en dos líneas y los otros dos no. El botón central se lee distinto, y eso
contradice «tres respuestas del mismo peso».

```css
@media (min-width: 600px) and (max-width: 899px) {
  .review .decide .choice { padding: 8px 6px; letter-spacing: -0.01em; white-space: nowrap; }
}
/* Cierre: no hay barra fija y sobra altura, así que se apilan en todos los anchos, como ya hace el teléfono */
.closing .choices { grid-template-columns: 1fr; max-width: 420px; }
```

Si a 600–700 px sigue sin caber, conviene usar ahí las etiquetas cortas del teléfono.

### I3. Tres filas de navegación antes del contenido en tableta

Evidencia: `05-observacion-tablet.png`. Hay franja, cabecera, «‹ libro», avance y antetítulo: el primer panel
empieza hacia y≈245 de 1112. En la fila de avance, «5 de 9» queda pegado a la flecha derecha y lejos de los puntos
que describe.

Cambio propuesto: en 600–899 px, «‹ libro» y el avance comparten fila como en escritorio (caben en 680 px porque el
título ya trunca). La columna apilada de `.review-top` y `.steps` debe aplicar solo por debajo de 600 px. El
contador va junto a los puntos: `.steps-count { order: 0; margin-left: var(--s2); }`. Se ganan 44 px de lectura.

### I4. Los puntos de avance codifican demasiado en 10 px

Evidencia: `08-observacion-informe-cambio-tablet.png` (tres anillos concéntricos),
`25-estado-no-se-pudo-guardar-tablet.png`, `27-estado-informe-actualizado-tablet.png`.

Hay vacío, lleno, medio, diana ámbar, diana roja y anillo exterior para «actual». El anillo significa a la vez
«actual» y «atención», y cuando se combinan nadie puede descifrarlo.

Cambio propuesto: «actual» se marca con forma y los estados con relleno.

```css
.dot[aria-current="step"] span { outline: 0; width: 20px; border-radius: 5px; }   /* píldora, como un control de página */
.dot.stale span, .dot.failed span { width: 10px; height: 10px; box-shadow: none; } /* punto lleno, sin anillo */
```

La franja de la barra ya explica en palabras qué pasa con esa observación.

### I5. Ámbar, rojo e índigo significan dos cosas cada uno

Evidencia: `08-observacion-informe-cambio-tablet.png` (antetítulo «Tensión» en ámbar, punto ámbar y franja ámbar
por «el informe cambió»), `03-biblioteca-tablet.png` (etiqueta roja de tipo junto a «El informe cambió» en ámbar),
`02b-inicio-responsable-tablet.png` (punto índigo para «esperan su decisión final», el color de «Interpretación en
disputa»), `25-estado-no-se-pudo-guardar-tablet.png` (rojo de fallo junto al rojo de «Posible contradicción»).

El principio 3 reserva los cuatro tonos para el tipo de observación. Hoy también pintan estados del sistema.

Cambio propuesto: los tonos quedan solo para los tipos. Los estados van en tinta con icono.

```css
.book-state.changed, .next-changed { color: var(--ink); }   /* más un icono de «actualizado», sin punto de color */
.dot.stale span { background: var(--ink-2); }
.strip { background: var(--wash); }                         /* neutra */
.attention .type-dot:not(.tone-red) { display: none; }      /* punto solo cuando la fila habla de un tipo */
```

El fallo al guardar puede conservar el rojo: es una convención universal y es transitorio.

### I6. La fila de libro es ruidosa y redundante

Evidencia: `03-biblioteca-tablet.png`, `03-biblioteca-desktop.png`, `03c-biblioteca-contradicciones-tablet.png`,
`03-biblioteca-phone.png`.

- La etiqueta roja en negrita pesa más que el título, y la baja o no de línea según lo largo que sea este.
- En la lista «Libros con una posible contradicción» se repite en las cuatro filas.
- «Por revisar» se repite en todas las filas de la pestaña «Por revisar».

Cambio propuesto:

- La etiqueta va siempre en la línea del autor: «● Posible contradicción · Rut Zaldívar · 2016», con
  `.flag { font-weight: 500; }`.
- Se oculta en las listas ya filtradas por ese criterio.
- `.book-state` se muestra solo cuando difiere de la pestaña activa («En curso · 3 de 9», «El informe cambió»).
- En teléfono cada fila pierde así una o dos líneas y los títulos quedan alineados.

### I7. Cuatro estilos de plegable

Evidencia: `03-biblioteca-tablet.png` («Libros de menor relevancia… 5», sin flecha, no parece pulsable),
`04-ficha-tablet.png` (flecha a la derecha, peso 600), `05-observacion-tablet.png` (flecha pegada al texto, peso
500), `13b-responsable-observacion-tablet.png` (enlace subrayado sin flecha).

Cambio propuesto: dos estilos.

- **Fila**: ancho completo, texto a la izquierda, recuento en `--ink-2`, flecha a la derecha. Para `.fold`,
  `.more-book` y los pasajes plegados.
- **En línea**: texto y flecha juntos. Para `.reasoning` y `.peek`, sin subrayado.

`.fold summary` necesita el icono `icon-down` y el recuento entre paréntesis, como dice la especificación.

### I8. La relación con el pasaje es lo más débil del panel

Evidencia: `05-observacion-tablet.png` («Mateo 12:28  RVR1960  · pone en duda»),
`09-observacion-decidida-phone.png` (la relación baja a una línea propia que empieza por «· »).

«Contradice», «pone en duda» y «matiza» son la tesis de la observación. Hoy van en gris de 14 px detrás de la sigla
de la versión.

```css
.ref-relation { order: 2; color: var(--ink); font-weight: 600; }
.ref-relation::before { content: none; }
.ref-version { order: 3; margin-left: auto; }   /* la versión, discreta, al extremo derecho */
```

### I9. El contexto bíblico domina al versículo citado

Evidencia: `05-observacion-tablet.png`: cuatro de cinco líneas del pasaje van en `--ink-3` (4,92:1 sobre
pergamino). Los números de versículo en sans 600 son lo más negro del párrafo.

```css
.verse.ctx { color: var(--ink-2); }              /* 6,81:1; sigue distinguiéndose de la tinta */
.verses sup { font-weight: 500; color: var(--ink-3); font-variant-numeric: tabular-nums; }
.verse:not(.ctx) sup { color: var(--ink-3); }
```

### I10. La barra de «decidida» duplica el cuerpo y mueve el botón

Evidencia: `09-observacion-decidida-tablet.png` («Continuar» a la izquierda, bajo el texto), frente a
`10-razonamiento-tablet.png` («Continuar» a la derecha, en la misma fila), y `09-observacion-decidida-phone.png`
(cuatro filas, botón sin ancho completo).

- El botón principal cambia de sitio según lo larga que sea la respuesta.
- La misma decisión se lee dos veces a 300 px de distancia («USTED…» en el cuerpo y «SU DECISIÓN…» en la barra).

```css
.review .decide .mine { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
@media (max-width: 599px) { .review .decide .mine { grid-template-columns: 1fr; } .mine .btn { width: 100%; } }
```

En el cuerpo, la entrada «Usted» debería aparecer solo si lleva nota.

### I11. El aviso tapa contenido y controles

Evidencia: `27-estado-informe-actualizado-tablet.png` (cubre «Ver el razonamiento completo»),
`07-guardado-deshacer-phone.png` (cubre dos líneas del pasaje), `07-guardado-deshacer-desktop.png` (monta sobre el
borde del panel).

En las tres se ve además un muñón oscuro al final de la línea de tiempo, junto a la esquina redondeada.

```css
.review-in { padding-bottom: 76px; }                      /* carril libre para el aviso sobre la barra */
.toast-timer { left: 16px; right: 16px; width: auto; bottom: 6px; border-radius: 1px; }
```

### I12. Demasiados valores casi iguales

Evidencia: `viewer/style.css`.

- **Letra**: 14 tamaños distintos además de los 6 tokens, entre ellos 17 px en 11 sitios, 19, 21, 22, 30, 34 y 36.
  Los títulos de pantalla usan 32, 34, 36 y 40 para el mismo nivel jerárquico.
- **Radios**: 10 valores (6, 8, 10, 12, 13, 14, 16, 18, 20, 22).

Cambio propuesto:

- Escala de letra: 14 · 16 · 18 · 21 · 28 · 34, con 40 solo en Bienvenida. Todo `h1` a 34 (28 en teléfono). Los
  usos de 17 px pasan a 16 o 18.
- Radios: 8 (interiores), 12 (controles y botones, incluido `.large`), 16 (decisión, aviso, paneles en teléfono),
  20 (paneles y tarjetas).
- El control segmentado conserva su par 13/10, que es concéntrico y correcto.

### I13. Medida de línea excesiva en el texto de la IA

Evidencia: `10-razonamiento-tablet.png`: sans de 16 px a 680 px da unos 85 caracteres por línea. La especificación
fija 55–75.

```css
.why-text, .facts dd, .reasoning p { max-width: 34rem; }
```

### I14. Cabecera y barra dejan leer el texto que pasa por detrás

Evidencia: `09-observacion-decidida-tablet.png` («aprobación de Dios.» legible bajo «Inicio / Biblioteca»),
`10-razonamiento-tablet.png` (bajo la barra de decisión).

```css
.top, .review .decide {
  background: rgba(247, 245, 240, 0.86);
  backdrop-filter: saturate(1.8) blur(24px); -webkit-backdrop-filter: saturate(1.8) blur(24px);
}
```

### I15. El cierre no tiene peso de final

Evidencia: `11b-cierre-gracias-tablet.png`, `11c-cierre-quedan-tablet.png`.

Dos titulares compiten («Ha revisado las 4 observaciones.» a 32 y «Gracias. Este libro queda revisado.» a 24) y
todo queda pegado arriba con un 60 % de página vacía debajo.

Cambio propuesto: cuando el libro queda revisado, el `h1` pasa a ser «Este libro queda revisado.» y el recuento
baja a subtítulo. El bloque se centra ópticamente, como las pantallas de entrada:

```css
.closing { min-height: calc(100dvh - var(--top-h) - 96px); display: grid; align-content: center; padding-bottom: 12vh; }
```

### I16. No hay estados pressed ni transiciones

Evidencia: `viewer/style.css`. Hay un solo `transition` (la flecha de los plegables) y un solo `:active`
(`.choice`). No lo comprobé en el visor en marcha.

```css
.btn, .choice, .tabs button, .top nav a, .icon-btn, .step-arrow {
  transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease, transform 0.08s ease;
}
.btn:active { transform: scale(0.98); }
.btn.primary:active { background: #123257; }
.help[open] { animation: slide 0.32s cubic-bezier(0.2, 0.8, 0.2, 1); }
```

La entrada de cada observación debería llevar dirección: desplazamiento horizontal de 12 px según se avance o se
retroceda, en lugar de subir siempre 6 px.

---

## 3. Pulido

| # | Qué | Evidencia | Cambio |
|---|---|---|---|
| P1 | Mancha clara arriba a la izquierda en todas las capturas. Probablemente es la sombra del enlace «Saltar al contenido», aparcado en `top: -80px` con `--shadow-float`. | Cualquier captura, esquina superior izquierda de la franja | `.skip:not(:focus) { box-shadow: none; }` |
| P2 | La píldora «IA · borrador» en blanco sobre pergamino llama más la atención que el versículo, y se repite por pasaje. | `05b-observacion-pasajes-tablet.png` | `.ai-tag { background: transparent; border-color: rgba(29, 28, 26, 0.2); }` |
| P3 | Nombres de persona en versalitas («SAMUEL», «USTED»). Con las etiquetas de sección suman ocho rótulos en mayúsculas en una pantalla. | `09-observacion-decidida-tablet.png` | `.others-who { text-transform: none; letter-spacing: 0; color: var(--ink); font-size: var(--t-ui); }` |
| P4 | El foco del campo de nota es un marco azul de 3 px, lo más pesado de la pantalla. | `06b-observacion-nota-escrita-tablet.png` | `textarea:focus-visible, input:focus-visible { outline: 2px solid var(--accent); box-shadow: 0 0 0 4px rgba(29, 78, 137, 0.18); }` |
| P5 | Se ve el tirador nativo de redimensionar. | `06b-observacion-nota-escrita-tablet.png` | `resize: none` y crecimiento automático (ver B1) |
| P6 | La ✕ nativa del buscador sale en azul del sistema. | `03d-biblioteca-sin-resultados-tablet.png` | `input[type="search"]::-webkit-search-cancel-button { -webkit-appearance: none; }` y botón propio con el icono de cierre |
| P7 | La pestaña activa cambia de peso (500 a 600) y desplaza unos 2 px a sus vecinas. | `02-inicio-tablet.png` frente a `03-biblioteca-tablet.png` | Mismo peso 500 en ambas; activa en `--ink` con filete inferior de 2 px |
| P8 | La tarjeta de revisión «Sin observaciones» tiene una banda vacía al pie: el botón abarca tres filas y solo hay dos. | `30-libro-sin-observaciones-tablet.png` | `.review-card .btn { grid-row: 1 / -1; align-self: center; }` con filas explícitas, o `display: flex` |
| P9 | «Ver toda la biblioteca ›» queda suelto a la derecha en tableta y a la izquierda en teléfono, y duplica la navegación. | `02-inicio-tablet.png` | Quitarlo, o hacerlo última fila de «Requiere atención» |
| P10 | La silueta de carga no se parece a ninguna pantalla. | `26-estado-cargando-tablet.png` | En observación, usar `sk-panel` ×2 y la barra; en ficha, título y tarjeta |
| P11 | «Más sobre este libro» abierto muestra diez rótulos en mayúsculas seguidos y quince afirmaciones sin agrupar. | `04b-ficha-mas-tablet.png` | Rótulos `h3` en caja normal, 16/600 tinta; afirmaciones agrupadas por tipo con recuento |
| P12 | En teléfono, la ayuda solo se abre tocando el nombre. | `02-inicio-phone.png` | Icono «?» de 44 px junto al nombre |
| P13 | «No se pudo guardar su decisión.» omite «Su nota sigue aquí.», que la especificación promete. | `25-estado-no-se-pudo-guardar-tablet.png` | Restituir la frase cuando haya nota |
| P14 | Los puntos de «Abriendo…» quedan pegados al título y alineados al borde. | `20-estado-abriendo-tablet.png` | `.pulse { margin-top: var(--s6); }` y puntos de 6 px |

---

## 4. Lo que ya está excelente y debe protegerse

- **Las tres voces**: tarjeta blanca con filete para el libro, pergamino plano para la Escritura, sans para la IA.
  Se entiende sin leyenda (`05-observacion-tablet.png`). Los paneles deben seguir sin sombra.
- **Inicio**: una tarjeta, un botón, una línea de avance. Es la pantalla más cercana a Apple del conjunto
  (`02-inicio-tablet.png`). No conviene añadirle nada.
- **Bienvenida y pantallas de entrada**: columna de 560 px, serifa de 18–22, centrado óptico con `margin-bottom:
  8vh`, y un texto que explica la tarea sin jerga (`01-bienvenida-tablet.png`, `21-estado-sin-respuesta-tablet.png`).
- **Paleta**: papel cálido, tinta y un solo azul de acción. Botones de decisión neutros y elegido en tinta, sin
  verde ni rojo (`06b-observacion-nota-escrita-tablet.png`).
- **Control segmentado**: radios concéntricos 13/10 y sombra mínima (`03-biblioteca-tablet.png`).
- **Avance en teléfono como barra de segmentos** (`05-observacion-phone.png`). Es mejor solución que los puntos.
- **El aviso «Guardado · Deshacer · Añadir una nota»** como sustituto de los diálogos de confirmación.
- **Valoración por dimensiones** con cuatro segmentos y «2 de 4», sin total (`04b-ficha-mas-tablet.png`).
- **Detalle tipográfico**: `text-wrap: balance` en títulos y `pretty` en lectura, cifras tabulares, zonas táctiles de
  44 px, contrastes verificados y comillas latinas.

---

## 5. Orden de trabajo sugerido

1. B1, B3 y B4 (la barra de decisión y sus estados). Es el corazón del producto.
2. B2 e I6 (dos anchos, fila de libro única). Se elimina CSS.
3. I4, I5 e I8 (significado del color y de los puntos).
4. I1, I2, I3 e I10 (disposición de la observación en los tres anchos).
5. I12 (consolidar la escala y los radios). Conviene hacerlo de una vez y volver a capturar las 102 pantallas.
6. El resto de I y P.
