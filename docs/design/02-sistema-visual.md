# Veritas — Sistema visual y especificación de pantallas (n.º 2)

- Fecha: 3 de diciembre de 2026
- Base: `docs/design/01-informe-ux.md` (el brief) y las once respuestas del propietario a sus preguntas abiertas.
- Alcance: solo el *viewer*. Implementado en `viewer/` (`index.html`, `style.css`, `src/`).
- Capturas: `docs/design/capturas/` (todas en modo demostración, con datos inventados), con el nombre
  `NN-pantalla-{desktop|tablet|phone}.png` a 1280 × 800, 834 × 1112 y 390 × 844.
- Para verlo: `npm run build && node scripts/serve.mjs` y abrir `http://localhost:5173/?demo` (sección 7).

**Revisión 2 (3 de diciembre de 2026):** aplicadas las correcciones de `04-correcciones.md` tras el panel de expertos
(`03-panel/`). Los tokens de la sección 2 están al día; **la sección 9 describe todo lo que cambió y, donde contradiga a
las secciones 3 a 6, manda la 9**. Las capturas de `capturas/` son una selección en tableta; el juego completo se
regenera con `scripts/screenshots.mjs`.

Este documento describe lo que está construido. Donde me aparto del informe de UX lo digo y lo justifico (sección 6).

---

## 1. Principios

1. **Una página, una pregunta.** Cada pantalla responde a una sola cosa y tiene un único botón principal (azul tinta).
   En la observación no hay botón principal: hay tres respuestas del mismo peso.
2. **Tres voces, tres tratamientos.** El libro habla en serifa sobre papel blanco; la Escritura, en serifa sobre un
   fondo pergamino; la IA, en la tipografía de la interfaz y siempre con su etiqueta «IA · borrador». Nadie debería
   confundir quién dice qué.
3. **El color informa, no decora.** Hay un solo color de acción (azul tinta). Rojo, ámbar, índigo y gris se reservan
   para el tipo de observación y siempre acompañan a su nombre escrito. Las respuestas del revisor son neutras.
4. **Se lee como un libro.** Texto de lectura a 18 px con interlineado de 1,6 y columnas de 55 a 75 caracteres.
   La interfaz se aparta: pocas líneas, mucho aire, ninguna caja que no contenga algo.
5. **La herramienta no opina por usted.** Sin valores por defecto, sin puntajes, sin verde ni rojo en los botones, sin
   diálogos de confirmación; «Deshacer» en su lugar.
6. **Los problemas se dicen donde ocurren**, con palabras de persona: qué pasó, si se perdió algo y qué hacer.

## 2. Tokens

Definidos como variables CSS en `viewer/style.css` (`:root`).

### 2.1 Color

| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#f7f5f0` | Fondo de la página |
| `--surface` | `#ffffff` | Tarjetas, panel «El libro dice», campos |
| `--scripture` | `#f3eee2` | Panel «La Escritura dice» |
| `--wash` | `#efebe2` | Fondos discretos: pestañas, estados al pasar el cursor, franja de demostración |
| `--ink` | `#1d1c1a` | Texto principal; estado «decidida» en el avance |
| `--ink-2` | `#55514a` | Texto secundario, etiquetas |
| `--ink-3` | `#5a554d` | Versículos de contexto, números de versículo |
| `--line` / `--line-2` | `#e3dfd5` / `#cdc7b9` | Separadores (decorativos) |
| `--control` | `#8f887a` | Borde de botones y campos; gráficos «apagados» (punto sin ver, pista de la barra de avance) |
| `--accent` | `#1d4e89` | Botón principal y enlaces; `--accent-hover` `#163c6b` |
| `--red` | `#a4281b` | Posible contradicción (y el botón «Sí, desvincular») |
| `--amber` | `#855000` | Tensión |
| `--blue` | `#4b4a9e` | Interpretación en disputa |
| `--grey` | `#5d6168` | Poco respaldo bíblico |
| `--night` | `#2a2927` | Aviso «Guardado · Deshacer» |

El tono de cada tipo de observación llega del paquete (`framework.conflict_classes[].tone`: `red`, `amber`, `blue`,
`grey`) y se traduce a estos colores.

**Contrastes verificados** (fórmula WCAG 2.1, calculados con un script; mínimo AA 4,5:1 para texto y 3:1 para bordes
de controles):

| Primer plano | Sobre papel | Sobre blanco | Sobre pergamino |
|---|---|---|---|
| `--ink` | 15,63 | 17,03 | 14,71 |
| `--ink-2` | 7,24 | 7,89 | 6,81 |
| `--ink-3` (versículos de contexto) | 6,78 | 7,39 | **6,38** |
| `--accent` | 7,70 | 8,39 | — |
| `--red` | 6,65 | 7,25 | — |
| `--amber` | 6,13 | 6,68 | — |
| `--blue` | 6,95 | 7,57 | — |
| `--grey` | 5,71 | 6,22 | — |
| `--control` (borde y gráficos, no texto) | 3,23 | 3,52 | 3,04 |

Blanco sobre `--accent`: 8,39. Blanco sobre `--night`: 14,53. `--accent` sobre `--accent-soft`: 7,25.
Los separadores (`--line`) son decorativos y no transmiten información por sí solos.

### 2.2 Tipografía

Solo tipografías del sistema; ningún recurso externo.

- **Lectura** (`--font-read`): `ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`.
  Para títulos de libro y de pantalla, lo que dice el libro, el texto bíblico, resúmenes, notas de las personas y la
  pregunta.
- **Interfaz** (`--font-ui`): `system-ui, -apple-system, "SF Pro Text", "Segoe UI", Roboto, sans-serif`.
  Para botones, navegación, etiquetas, avance y **todo lo que escribe la IA sobre una observación** («Por qué se
  señala», razonamiento).

| Papel | Tamaño / interlineado | Peso |
|---|---|---|
| Título de pantalla (`h1`) | 34 / 1,15 (28 en teléfono) | 600, serifa |
| Título de la tarjeta «Siguiente» | 28 / 1,15 (21 en teléfono) | 600, serifa |
| Lo que dice el libro | 21 / 1,5 (18 en teléfono) | 400, serifa |
| Lectura (versículos, resumen, advertencias) | 18 / 1,6–1,65 | 400, serifa |
| Pregunta de decisión | 21 / 1,3 (18 en tableta y teléfono) | 600, serifa |
| Interfaz | 16 / 1,5 | 400–600 |
| Etiqueta de sección | 14 / 1,3, versalitas con espaciado 0,06 em | 600 |
| Secundario | 14 / 1,5 | 400–500 |

La escala tiene seis tamaños: **14 · 16 · 18 · 21 · 28 · 34**. Nada baja de 14 px, con una excepción deliberada: los **números de versículo** (voladitos, 13 px, peso 600), que son
referencia y no lectura. El tamaño de letra no es configurable; el diseño aguanta el zoom del navegador al 200 %.

### 2.3 Espaciado, radios, sombras, movimiento

- **Espaciado** en base 4: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 (`--s1` a `--s8`). Entre secciones de una pantalla, 48;
  dentro de una tarjeta, 24–32; entre párrafos, 12–16.
- **Radios**: cuatro. 8 (pestañas, foco, bloques de código), 12 (botones, botones de decisión, campos, franjas),
  16 (paneles y aviso), 20 (tarjetas «Siguiente» y de revisión); más 999 para las píldoras («IA · borrador»).
- **Sombras**: dos. `--shadow-card` (muy suave) solo para la tarjeta «Siguiente» y la tarjeta de revisión de la ficha:
  son lo único que «flota», porque contienen el botón principal. `--shadow-float` para el aviso y la hoja de ayuda.
  Los paneles de la observación no llevan sombra.
- **Movimiento**: una entrada de 0,2 s (opacidad y 6 px) al cambiar de observación; el aviso sube 8 px; la hoja de
  ayuda entra desde la derecha. Todo se anula con `prefers-reduced-motion`.
- **Zonas táctiles**: 44 × 44 px como mínimo en botones, enlaces de texto (`.link`), pestañas y acciones del aviso;
  los puntos de avance miden 24 × 44 (en teléfono son una tira que no se toca: se navega con las flechas).
- **Anchos**: dos. **728 px** (lectura: inicio, cierre, estados) y **1168 px** (dos columnas: observación, ficha,
  biblioteca; la cabecera usa el mismo). Por debajo de 900 px todo pasa a 728, con un solo borde izquierdo.
- **Foco**: contorno de 3 px en `--accent` con 2 px de separación, visible solo con teclado.

## 3. Componentes

| Componente | Especificación |
|---|---|
| **Botón principal** (`.btn.primary`) | Fondo `--accent`, texto blanco 16/600, alto 44 (52 con `.large`), radio 12/14. Uno por pantalla. |
| **Botón secundario** (`.btn`) | Fondo blanco, borde `--control`, texto tinta. `.quiet`: sin borde, texto `--accent`. `.danger`: borde y texto rojos (solo «Sí, desvincular»). |
| **Enlace de texto** (`.link`) | `--accent`, subrayado fino. Las dos salidas de la decisión («Decidir después», «Pedir otra opinión») usan gris tinta: son salidas legítimas, no decisiones de fondo. |
| **Botones de decisión** (`.choice`) | Tres, en rejilla de columnas iguales. Blanco, borde `--control` de 1,5 px, texto tinta 16/600, alto 56 (52 en tableta, 48 en teléfono). Ninguno preseleccionado. El elegido que pide nota pasa a fondo tinta con texto blanco. Sin verde ni rojo. |
| **Barra de decisión** (`.review .decide`) | Fija al pie en los tres anchos, sobre papel translúcido con desenfoque. Contiene la pregunta, los tres botones y las dos salidas; crece para alojar el campo de nota. |
| **Campo de nota** (`.compose`) | Aparece bajo los botones solo cuando hace falta, con su pregunta como etiqueta y el foco dentro. «Guardar» está desactivado mientras la nota obligatoria esté vacía; debajo se lee «Escriba una nota para guardar.». Contador a partir de 1800 caracteres. Sin mensajes rojos. |
| **Tarjeta «Siguiente»** (`.next-card`) | Blanca, radio 22, sombra suave. Antetítulo «SIGUIENTE» en azul; título en serifa 30; autor; una línea de datos («9 observaciones · 1 posible contradicción · unos 10 min»); si procede, aviso ámbar; al pie, «Lleva 3 de 9» con una barra fina y el botón «Continuar». |
| **Fila de libro** (`.book`) | Título en serifa 18/600, una sola etiqueta roja «Posible contradicción» si la hay, autor y año, y mi estado a la derecha: «Por revisar», «En curso · 3 de 9», «Revisado» (verde, con marca), «El informe cambió» (ámbar) o «Sin analizar» (atenuado, sin enlace). |
| **Panel libro \| Escritura** (`.panel`) | «El libro dice»: blanco con filete; afirmación en serifa 21; página debajo. «La Escritura dice»: pergamino; referencia en serifa 600 seguida de «RVR1960» y la relación («contradice», «pone en duda», «matiza»); versículos citados en tinta y contexto en `--ink-3`; debajo, separado por un filete, «Por qué se señala» con la etiqueta «IA · borrador» y el texto en la tipografía de interfaz. El primer pasaje va abierto; los demás, plegados con referencia y relación visibles. |
| **Avance por puntos** (`.dots`) | Un punto por observación, enlazado. Vacío = sin decidir; lleno = decidida; medio = para después; ámbar con anillo = el informe cambió; rojo con anillo = sin guardar; anillo exterior = la actual. Al lado, «3 de 9» y flechas anterior/siguiente. En teléfono los puntos son segmentos de una barra. Cada punto tiene su texto para lectores de pantalla («Observación 3 de 9, decidida»). |
| **Aviso «Guardado · Deshacer»** (`.toast`) | Píldora oscura centrada sobre la barra de decisión, 6 s, con una línea que se consume. Acciones subrayadas: «Deshacer» y, tras un «Sí», «Añadir una nota». Si el envío falla, el aviso permanece: «No se pudo guardar su decisión. Su nota sigue aquí.» con «Reintentar» y «Ver». |
| **Franja** (`.strip`) | Dentro de la barra de decisión. Ámbar claro: «El informe cambió después de su decisión del 12 de noviembre. Antes respondió: *Sí, es correcta*.», con la nota anterior y «Reutilizar esta nota». Rosa claro: «No se pudo guardar. Su nota sigue aquí.» con «Reintentar». |
| **Etiqueta «IA · borrador»** (`.ai-tag`) | Píldora con borde fino. Acompaña a todo contenido escrito por la IA: la ficha, cada «Por qué se señala», el razonamiento y «Más sobre este libro». Sustituye al cartel amarillo permanente. |
| **Tipo de observación** | Punto de color + nombre escrito. Nunca solo color. |
| **Plegables** (`details`) | Fila de 56 px con el texto a la izquierda y una flecha que gira. Usados para pasajes adicionales, razonamiento, «Más sobre este libro», libros de menor relevancia y sin analizar. |
| **Estados de carga** | Siluetas con brillo lento (título, párrafos, tarjeta, filas o paneles, según la pantalla). A los 4 s: «Tarda más de lo normal…». Si la biblioteca pide pausa: «Un momento…». |
| **Estados vacíos y errores** (`.state`, `.gate`) | Título en serifa 24–32, una o dos frases y, como mucho, dos acciones. Sin iconos de alarma, sin códigos. |
| **Hoja de ayuda** (`dialog.help`) | Hoja lateral derecha de 480 px (pantalla completa en teléfono). Se cierra con Esc, con la X o tocando fuera. |

## 4. Pantallas

Tres anchos, como en el informe: **≥ 900 px** (portátil), **600–899 px** (tableta vertical, la referencia) y
**< 600 px** (teléfono). La cabecera lleva el nombre de la biblioteca, «Inicio», «Biblioteca», «Ayuda» y, a la
derecha, un punto de conexión con el nombre y la función («Marta · Revisión»); al pulsarlo se abre la ayuda, que dice
en palabras si la biblioteca responde. En teléfono quedan «Inicio», «Biblioteca» y el nombre.

### 4.1 Antes de entrar

| Estado | Contenido |
|---|---|
| Abriendo | «Abriendo «[biblioteca]»…» con tres puntos que laten. A los 4 s, «Tarda más de lo normal…». |
| Sin enlace | «Para entrar necesita un enlace de invitación» + enlace discreto «Tengo datos técnicos de conexión» (el formulario antiguo, ahí y solo ahí). |
| Enlace usado | «Este enlace ya se usó o caducó» + pedir uno nuevo. Sin claves ni «solicitar acceso». |
| Enlace de otra biblioteca | Pantalla propia con dos botones («Abrir «X»» / «Seguir con «Y»»). Sustituye al diálogo nativo. |
| Sin respuesta | «No hemos podido comunicarnos con «[biblioteca]»» + «Sus decisiones guardadas no se pierden» + última señal de vida si se conoce + «Reintentar»; reintento solo cada 30 s. Los datos técnicos (clave del dispositivo, «Solicitar acceso», «Desvincular») quedan plegados. |
| Biblioteca vacía | «Esta biblioteca aún está vacía» + «Reintentar». |
| Bienvenida (una vez) | Antetítulo «Bienvenida · [nombre]», nombre de la biblioteca en serifa 40, cuatro frases y un botón («Empezar»; para lectura, «Ver la biblioteca»). Texto distinto por función. |

Todas centradas en una columna de 560 px; en teléfono, alineadas arriba.

### 4.2 Inicio

Columna de 728 px. De arriba abajo: saludo; tarjeta «Siguiente» con «Continuar»; «Su avance» en una línea
(«**4** libros terminados · **1** en curso · **9** por revisar»); «Requiere atención» (máximo tres líneas, cada una
un enlace con «Ver»); «Ver toda la biblioteca».

- «Continuar» lleva a la observación donde se quedó si el libro está empezado, o a la ficha si es nuevo.
- La persona responsable ve además «N observaciones esperan su decisión final».
- Si no queda nada: la tarjeta dice «No queda ningún libro por revisar.» y el botón pasa a «Ver la biblioteca».
- **Teléfono**: el pie de la tarjeta se apila y «Continuar» ocupa todo el ancho.
- Quien solo lee no tiene Inicio: entra directamente a la Biblioteca.

### 4.3 Biblioteca

Columna de 928 px. Título, buscador, tres pestañas («Por revisar · Revisados · Todos», control segmentado), una línea
con «Lo más urgente, primero.» y el enlace «Ordenar por título», y la lista. Al final, plegados: «Libros de menor
relevancia para el tema (n)» y «Sin analizar (n)». Las filas llegan por páginas al acercarse al final
(«Cargando más libros…»).

| Ancho | Fila |
|---|---|
| ≥ 900 | Una línea: título (+ etiqueta) · autor y año · estado a la derecha |
| 600–899 | Dos líneas: título (+ etiqueta) / autor y año; estado a la derecha |
| < 600 | Apilado: título, etiqueta, autor, estado |

Las listas a las que se llega desde «Requiere atención» (posibles contradicciones, decisiones desactualizadas,
decisión final) usan la misma lista sin buscador ni pestañas, con «‹ Inicio». Sin resultados: «Ningún libro coincide
con «…».».

### 4.4 Ficha del libro

- **≥ 900**: dos columnas. A la izquierda (680 px): «‹ Inicio/Biblioteca», título, título original si es traducción,
  autor · año · editorial, la línea «IA · borrador — Análisis preliminar hecho por IA sobre una muestra del libro.
  ¿Qué se leyó?», y las secciones «De qué trata» (seis líneas y «Leer más»), «Tesis del autor», «Antes de usar este
  libro» (tres advertencias y «Ver las N»), «Más sobre este libro» (cerrado) e «Imprimir informe». A la derecha, fija
  al desplazar, la **tarjeta de revisión**: «9 observaciones por revisar», el desglose por tipo, «Lleva 3 de 9» y el
  botón («Empezar la revisión» / «Continuar la revisión» / «Repasar la revisión» / «Opinar sobre el informe» si no
  hay observaciones / «Ver las observaciones» para lectura).
- **600–899**: una columna; la tarjeta de revisión va justo bajo la cabecera, con el botón a la derecha.
- **< 600**: igual, con el botón a todo el ancho.

«Más sobre este libro» contiene: cómo argumenta, aportes, fortalezas, debilidades, límites del análisis, para qué
sirve, con qué cuidados, relevancia y profundidad, valoración preliminar por dimensiones (ocho renglones con cuatro
segmentos y «2 de 4», sin total) y «Todas las afirmaciones evaluadas (n)», que se cargan al abrirlo. Solo la persona
responsable ve, al final de la valoración, «Valoración orientativa: 55 de 100. Solo usted ve este número; no es un
veredicto.».

### 4.5 Observación

Orden fijo: posibles contradicciones, tensiones, en disputa, poco respaldo.

- **Arriba**: «‹ [título del libro]» y el avance (puntos, «5 de 9», flechas).
- **Antetítulo**: punto y nombre del tipo en su color + «Observación de la IA, en borrador».
- **Cuerpo**: panel «El libro dice» y panel «La Escritura dice»; debajo, «Ver el razonamiento completo» (firmeza del
  respaldo bíblico con su código pequeño, problema señalado, nota del análisis, solidez del argumento, uso
  recomendado, razonamiento, objeción registrada, ubicación en el archivo y referencia interna); debajo, una vez
  decidida, «Decisiones sobre esta observación» (la mía con su nota, la decisión final, las de otras personas).
- **Barra de decisión**, fija al pie: pregunta, tres botones, «Decidir después · Pedir otra opinión». Decidida:
  «SU DECISIÓN  En parte: hay que corregirla · 27 de noviembre · Cambiar» y el botón «Continuar».

| Ancho | Disposición |
|---|---|
| ≥ 900 | Dos columnas (libro \| Escritura). Barra en una fila: pregunta y salidas a la izquierda, botones a la derecha. |
| 600–899 | Una columna de 680 px. Barra apilada: pregunta, botones en fila con su texto completo, salidas centradas. |
| < 600 | Una columna. Avance como barra de segmentos. Botones en fila con texto corto («Sí · En parte · No») bajo la pregunta completa. |

Comportamiento: «Sí» y «Decidir después» guardan al instante y avanzan a la siguiente sin decidir; «En parte», «No» y
«Pedir otra opinión» abren el campo de nota. Flechas del teclado para anterior/siguiente; ninguna tecla decide.
Quien solo lee ve «Usted tiene acceso de lectura.» en la barra y las decisiones finales en el cuerpo. La persona
responsable lee bajo la pregunta «Su decisión es la final para esta biblioteca.» y puede abrir «Ver lo que dijeron los
revisores (n)» antes de decidir.

### 4.6 Cierre del libro

Columna de 728 px. Título según el caso («Ha revisado las 9 observaciones.» / «Ha revisado 7 de 9 observaciones.» /
«Le quedan 6 observaciones por revisar.» / «Este libro no tiene observaciones.»), resumen («6 correctas · 2 por
corregir · 1 no correcta») con «Repasar», y «Sobre el informe en conjunto»: «¿Describe bien este libro el informe?»
con los mismos tres botones y salidas. Tras decidir: «Gracias. Este libro queda revisado.» + «Siguiente libro»
(principal) y «Volver al inicio». Si quedan observaciones «para después», se dice y el libro sigue en curso.
Si quedan observaciones sin revisar, la pregunta sobre el informe no aparece todavía y el botón es «Continuar la
revisión». En teléfono, los tres botones se apilan con su texto completo.

### 4.7 Ayuda

Quién soy y si la biblioteca responde; qué es esto; los cuatro tipos de observación; las tres respuestas; qué pasa con
las decisiones; qué se guarda en el dispositivo; y, plegados al final, «Datos técnicos de la conexión» y «Desvincular
este dispositivo» (con confirmación dentro de la propia hoja, sin diálogo nativo). Los textos de Bienvenida y Ayuda
están en `viewer/src/views/gate.js` y `viewer/src/views/help.js` para que el propietario los edite.

### 4.8 Impresión

«Imprimir informe» en la ficha compone un documento aparte (no la pantalla): portada breve (biblioteca, título, autor,
«Análisis preliminar hecho por IA. Borrador sin aprobar.», fecha, quién imprime, qué se leyó), de qué trata, tesis,
advertencias, cada observación con sus pasajes, mi decisión y la final, la decisión sobre el informe y la valoración
por dimensiones. Tinta negra, sin fondos; una observación no se parte entre páginas; pie en todas las páginas:
«Contenido privado. No distribuir.» y número de página.

## 5. Estados (sección 7 del informe)

| Estado | Dónde y cómo |
|---|---|
| Primera visita, enlace usado, sin enlace, sin respuesta al abrir, biblioteca vacía | Pantallas de 4.1 |
| Sin respuesta dentro de la aplicación | En el lugar del contenido: mismo texto, «Reintentar», reintento solo cada 30 s. El punto de la cabecera pasa a anillo ámbar. |
| Sin respuesta al guardar | Aviso persistente con «Reintentar» y «Ver»; el punto de esa observación pasa a rojo; al volver a ella, franja «No se pudo guardar. Su nota sigue aquí.» |
| Cargando | Siluetas; «Tarda más de lo normal…» a los 4 s; a los 15 s, «sin respuesta» |
| Pausa pedida | «Un momento…» y reintento automático |
| Libro sin observaciones | Tarjeta: «Sin observaciones — El análisis no señaló observaciones en las partes leídas.» y «Opinar sobre el informe» |
| Decisión desactualizada | Inicio (tarjeta y «Requiere atención»), fila («El informe cambió»), punto ámbar y franja en la observación |
| El informe cambia mientras reviso | Aviso «Este informe acaba de actualizarse. Le mostramos la versión nueva.»; se recarga ese libro, se conserva la posición y la nota |
| Lectura | Mismas pantallas sin pregunta ni botones |
| Sin permiso | Aviso «Su invitación no permite esta acción.» |
| Libro que no existe | «No encontramos este libro.» + «Ir a la biblioteca» |
| Error inesperado | «Algo no salió bien. No es culpa suya.» + «Reintentar» · «Volver al inicio» |

## 6. Desviaciones del informe de UX

1. **La barra de decisión es fija también en portátil.** El informe la ponía «al pie del contenido» a partir de 900 px.
   En 1280 × 800 quedaba fuera de la vista con casi cualquier pasaje; la pregunta debe estar siempre a la vista.
2. **En teléfono los tres botones van en fila con texto corto** («Sí · En parte · No») y no apilados a todo el ancho.
   Apilados, la barra tapaba un tercio de la pantalla de lectura. La pregunta completa queda justo encima y el nombre
   accesible de cada botón conserva el texto largo. En el cierre del libro, donde no hay barra fija, sí se apilan.
3. **En tableta y teléfono la tarjeta de revisión de la ficha va antes de «De qué trata»**, no después de las
   advertencias, para que el único botón principal se vea sin desplazar.
4. **La función se nombra sin género**: «Revisión», «Responsable», «Lectura» (el informe decía «revisora»). No se
   conoce el género de la persona invitada; y «la persona responsable» sustituye a «el propietario» en los textos.
5. **«La invitó Edgar»** pasa a «Le han invitado a revisar esta biblioteca.»: el contrato no trae el nombre de quien
   invita. Si se añade al contrato, basta cambiar una frase en `viewer/src/views/gate.js`.
6. **La nota en el cierre no es un campo siempre visible.** Usa el mismo formulario que la observación (aparece al
   elegir «En parte», «No» o «Pedir otra opinión», y con «Añadir una nota» tras un «Sí»): un solo comportamiento que
   aprender.
7. **Sin respuesta al guardar, la pantalla ya ha avanzado.** Es consecuencia de retener el envío 6 s para «Deshacer»
   (decisión del propietario). Se compensa con un aviso que no desaparece, el punto rojo y la franja al volver.
8. **El punto de conexión no abre un texto propio**: abre la hoja de ayuda, que empieza por ese dato. Un componente
   menos.
9. **Sin página impresa no se muestra «capítulo 4»**: el paquete no trae capítulo. Se muestra «p. 87» si existe; la
   página del archivo solo aparece en el razonamiento.
10. **Ediciones de una misma obra**: no se funden en una fila («2 ediciones»); la edición secundaria lleva la nota
    «otra edición». Fundirlas ocultaría informes que hay que revisar y, con listas paginadas, no es fiable.
11. **«Pedir otra opinión» cuenta como decidida** para el avance (así lo define el worker); solo «Decidir después»
    mantiene el libro en curso.
12. **Números de versículo a 13 px** (ver 2.2).

## 7. Modo demostración

`?demo` usa una biblioteca fingida que vive en la página (`viewer/src/demo.js` y `demo-data.js`): 16 libros, autores,
afirmaciones, extractos «literales» y explicaciones **inventados**, con versículos de la Reina-Valera 1909 (dominio
público; `framework.bible_version: "RV1909"`). Muestra la franja
«Demostración con datos inventados». No guarda nada: al recargar, empieza de nuevo.

| Dirección | Qué muestra |
|---|---|
| `?demo` | Revisión (Marta): bienvenida, inicio, biblioteca, ficha, observaciones, cierre |
| `?demo&rol=responsable` | Persona responsable (Andrés): decisión final, «Ver lo que dijeron los revisores», valoración orientativa |
| `?demo&rol=lector` | Lectura (Daniel) |
| `?demo&fallo=sin-respuesta` | La biblioteca no responde |
| `?demo&fallo=enlace` · `sin-enlace` · `vacia` | Enlace usado · sin enlace · biblioteca vacía |
| `?demo&fallo=guardar` | El envío de cada decisión falla (tarda 6 s en notarse: es el margen de «Deshacer») |
| `?demo&fallo=cambio` | El informe cambia al guardar la primera decisión |
| `?demo&fallo=lento` · `pausa` · `permiso` · `error` | Carga lenta · pausa pedida · sin permiso · error inesperado en la ficha |
| `?demo&fallo=observaciones` | Las observaciones de un libro no cargan (estado de error con «Reintentar») |
| `&rapido` | Casi sin latencia (para capturas) |

## 8. Lista de comprobación del anexo

- [x] En cada pantalla hay un único botón principal (la observación sin decidir no tiene ninguno: tres iguales).
- [x] En el inicio, «Continuar» es lo primero que se ve.
- [x] En la observación se distinguen de un vistazo tres voces: libro, Escritura, IA.
- [x] La pregunta está siempre junto a los botones (y siempre en pantalla).
- [x] Los tres botones de decisión pesan lo mismo y no usan verde ni rojo.
- [x] Ningún código aparece sin que la persona lo haya pedido (T y referencia interna, solo en el razonamiento).
- [x] No hay ningún número de puntaje en lista, ficha ni observación.
- [x] «IA · borrador» acompaña al contenido de la IA; no hay cartel permanente.
- [x] Todo tipo de observación se identifica por su nombre, no solo por color.
- [x] Funciona en tableta vertical sin tablas ni desplazamiento horizontal (comprobado también a 390 y 1280 px).
- [x] Cada estado de la sección 7 tiene su diseño; ninguno menciona worker, relay ni claves (salvo «datos técnicos»).
- [x] Solo tipografías del sistema; ningún recurso externo.

## 9. Revisión 2: lo que cambió tras el panel

### 9.1 Las tres voces de la observación

- **El libro** (`.voice-book`): la afirmación es `conflict.statement` y lleva la etiqueta discreta «resumen de la IA».
  Si la biblioteca envía `conflict.excerpt`, debajo hay un plegable «Ver el texto del libro» con el texto literal
  (con el `lang` del libro) y, si existe, «Traducción automática del párrafo». Si no lo envía: «Puede comprobarlo en
  el libro, p. 26.». En escritorio el panel queda fijo mientras se leen los pasajes.
- **La Escritura** (`.voice-scripture`): solo referencia, versión (de `framework.bible_version`; «RVR1960» es la
  reserva) y texto. Al pie: «Pasajes elegidos por la IA; puede haber otros.».
- **La IA** (`.why`, «Por qué se señala · IA · borrador»): aquí, y solo aquí, se dice la relación: «La IA cree que
  este pasaje **pone en duda** lo que dice el libro.». `conflict.flagged` aparece en «Ver el razonamiento completo»
  como «Cómo lo formuló el análisis». El razonamiento usa las etiquetas del marco en condicional («Respaldo bíblico,
  según el análisis») y deja los códigos para una última línea pequeña: «Para citar esta observación: A01 · T6 · E08».

### 9.2 La decisión

- Pregunta única y, debajo, la regla en la tipografía de interfaz: «Es correcta si el libro dice eso y el pasaje
  plantea de verdad esa dificultad.». La Ayuda define las tres respuestas con esa misma regla.
- Botones de dos líneas, misma estructura y **60 px de alto en todos los anchos**: «**Sí** / es correcta»,
  «**En parte** / hay que corregirla», «**No** / no es correcta». En teléfono la segunda línea no se dibuja, pero
  sigue en el nombre accesible.
- La barra (`.dock .decide`) mide como mucho la mitad de la pantalla (`50dvh`). Mientras se escribe la nota solo quedan
  los botones, el campo y «Cancelar / Guardar». «Ver lo que dijeron los revisores», la nota propia y las decisiones de
  otras personas están en el cuerpo (`.decide-detail`), no en la barra.
- Con poca altura (`max-height: 560px`: teléfono apaisado, zoom alto) ni la cabecera ni la barra quedan fijas.
  `scroll-padding` del documento iguala las alturas de cabecera y barra, para que el foco nunca quede tapado.
- Quien solo consulta no tiene barra: al final de la observación ve la decisión final, si existe.
- «Guardar» usa `aria-disabled` (sigue alcanzable con teclado y explica por qué no guarda); la nota obligatoria está
  enlazada a su aviso con `aria-describedby`.

### 9.3 Estados sin colores de alarma

Los colores de los tipos de observación no se usan para estados del sistema. Los estados se distinguen por forma y
por texto:

| Estado en el avance | Marca | En teléfono (tira) |
|---|---|---|
| La actual | píldora azul tinta | segmento azul, más alto |
| Decidida | punto negro | segmento negro |
| Para después | anillo negro | segmento hueco |
| Sin ver | punto gris pequeño | segmento gris |
| Volver a mirar (el análisis cambió) | rombo hueco | segmento a rayas |
| Sin guardar | rombo negro | segmento punteado |

Cada marca tiene su texto (`aria-label` y `title`), la leyenda está en la Ayuda y, si hay algo que atender, se dice
con palabras bajo la fila («1 para volver a mirar · 1 para después»). Las marcas se crean una vez y se actualizan en
su sitio: repintar no quita el foco.

- Franja (`.strip`): fondo `--wash`, texto tinta. La de «no se pudo guardar» añade un filete negro a la izquierda.
- Decisión desactualizada: «El análisis de esta observación se actualizó después de su decisión del 12 de marzo. Su
  decisión anterior fue *En parte*. ¿Sigue valiendo?», con la nota anterior visible. En inicio: «1 decisión suya
  necesita revisarse».
- Biblioteca: «● 1 posible contradicción» como texto neutro junto al autor; «Revisado» en tinta con marca; «Hay
  cambios que revisar» en tinta con icono. Conexión: nada mientras responde; «Sin respuesta» escrito cuando no.
- «Decidir después» deja rastro: inicio y ficha («Lleva 4 de 9 · 1 para después»), biblioteca y cierre («Queda 1
  para después», aparte de las que quedan sin ver).

### 9.4 Aviso, foco y movimiento

- El aviso dura 10 s, se detiene mientras tiene el foco o el cursor encima, y en la observación vive en el documento
  justo antes de la barra (`.dock .toast-slot`, `aria-live="polite"`): se alcanza con el tabulador y no tapa ningún
  control. Solo ofrece «Deshacer»; «Añadir una nota» está en la observación recién decidida, al volver a ella.
- Al avanzar, el foco va al título de la observación. «Cambiar», «Cancelar», «Leer más», «Ver el pasaje completo»,
  «Reintentar» y el cierre devuelven el foco a un lugar con sentido. El reintento automático (cada 30 s) solo cambia
  una línea de estado: no redibuja ni mueve el foco.
- Todos los `:hover` están dentro de `@media (hover: hover)`; todos los controles tienen estado `:active`.
- Un solo estilo de plegable: línea de 48 px con el texto y, a continuación, la flecha.

### 9.5 Impresión

`#print-root` solo tiene contenido mientras se imprime (`body.printing`) y se vacía en `afterprint` y al cambiar de
pantalla. Imprimir desde el menú del navegador en una pantalla de libro imprime el informe de ese libro; en cualquier
otra, la pantalla. «Contenido privado. No distribuir.» va en el pie de una tabla, que los navegadores repiten en cada
página (no depende de las cajas de margen de `@page`, que Safari no imprime); el número de página sí usa `@page` y
puede faltar en Safari. «Imprimir el informe» está también en el cierre.

### 9.6 Datos en el dispositivo y llamadas por pantalla

- Almacenamiento con espacio de nombres: `veritas:worker`, `veritas:<id de la biblioteca>:…` (borradores, bandeja de
  salida, posición, bienvenida) y la clave del dispositivo en la base `veritas-identity`. Las claves antiguas se migran.
- **Bandeja de salida**: toda decisión se anota en `localStorage` antes de enviarse y se borra cuando la biblioteca la
  confirma. Se reenvía al arrancar y al ocultarse la página. Si entretanto el análisis cambió, la nota se conserva y
  la observación muestra la franja.
- La invitación se guarda en `sessionStorage` hasta que la biblioteca responde `approved` o `denied`.
- «Desvincular este dispositivo» llama a `me.leave` antes de borrar los datos locales.

La biblioteca admite 60 peticiones por minuto; el visor se frena solo a 50 y espera si hace falta («Un momento…»).

| Pantalla | Llamadas |
|---|---|
| Arranque | `pair` (solo con invitación pendiente) + `info` |
| Inicio | 1 × `me.summary` |
| Biblioteca | 1 × `library.list` por página visible (6–50 libros); cada pestaña, búsqueda u orden se pide una vez y se conserva hasta que se guarda una decisión. La búsqueda espera 400 ms tras la última tecla. |
| Ficha | 1 × `book.get`; en segundo plano, `book.conflicts` y `review.list` (1 por página) |
| Observación | ninguna si se viene de la ficha; `book.claims` (1 por página) solo al abrir el razonamiento |
| Decidir | 1 × `review.submit` por decisión, tras los 10 s de «Deshacer» |
| Cierre | las de la ficha si no estaban; «Siguiente libro»: 1 × `me.summary` |

### 9.7 Desviaciones respecto a `04-correcciones.md`

1. **Pie de impresión**: tabla con pie repetido en lugar de un elemento `position: fixed` (Safari no repite los
   elementos fijos al imprimir; sí repite el pie de tabla).
2. **Segmentos de avance en teléfono**: no son táctiles (no caben nueve zonas de 44 px en 390 px); se navega con las
   flechas, que sí miden 44 px.
3. **Cabecera**: el nombre de la biblioteca se trunca con puntos suspensivos (título completo en `title`) y desaparece
   en teléfono, donde quedan la navegación, la ayuda y el nombre de la persona.

## 10. Revisión 3: Panorama, retirar una decisión y ediciones

### Panorama (solo para la persona responsable)

- Ruta `#/panorama`, enlace en la cabecera entre «Inicio» y «Biblioteca». Solo aparece si el rol es `owner` y la biblioteca ofrece `library.overview`; con cualquier otro rol la ruta vuelve a Inicio.
- Cuatro tarjetas (`.ov-card`, dos columnas en escritorio, una en tableta y teléfono) y, debajo, el resumen por autor:
  1. **Revisión editorial.** Total de observaciones en grande, una barra apilada (`.stack`) y la leyenda en texto con cada número. La barra solo ilustra: cada estado tiene su propio relleno (hueco = sin revisar, rayado = revisadas con acuerdo, color de acento = en desacuerdo, tinta = decididas), así que no depende de distinguir colores. «En desacuerdo» enlaza con `#/biblioteca/atencion`.
  2. **Alineación con la Biblia.** Etiqueta «IA · borrador» y la frase «No es un veredicto» antes de cualquier número; mediana en grande; una fila por tramo (`.bands`) con el número de libros escrito; enlace a la biblioteca ordenada por valoración (`sort=score`), donde cada fila muestra «NN de 100 · borrador». Si el `framework` trae `score_bands` (`[{ from, label }]`), se usan sus etiquetas; si no, solo el intervalo.
  3. **Dónde hacen falta editores.** Hasta 8 libros de `needs_review`, cada uno enlaza con su ficha (y la ficha vuelve a «Panorama»).
  4. **Editores.** Nombre, observaciones decididas y fecha de la última.
- **Resumen por autor** (`library.authors`): tabla con nombre, libros, valoración media y mínima, posibles contradicciones y observaciones sin revisar; se ordena con cuatro botones (los cuatro órdenes del protocolo). Al pulsar un nombre se despliega debajo la lista de sus libros, con las mismas filas que la biblioteca. En teléfono la tabla pasa a lista, con la etiqueta de cada cifra a su lado.

### Retirar una decisión

- En la franja «Su decisión…», junto a «Cambiar»: «Retirar mi decisión». La confirmación ocupa el lugar de la franja (`.withdraw`): pregunta, consecuencia y dos botones, «No retirar» y «Sí, retirar». No hay diálogo modal.
- Si la decisión aún no había llegado a la biblioteca (retenida, enviándose o en la bandeja de salida), se cancela en el dispositivo. Si ya estaba guardada, se llama a `review.withdraw`. Vale igual para la decisión sobre el informe, en el cierre.
- Si la biblioteca no responde, la decisión sigue guardada y se dice en la misma franja.

### Otros cambios

- **Plegables.** Al abrir cualquier plegable cerca del borde inferior (también dentro de la Ayuda), su contenido se desplaza a la vista.
- **Ficha.** Si la obra tiene `other_editions`, una línea discreta bajo el autor: «Otras ediciones de esta obra no se revisan aquí: 1996 (español), 1992 (inglés).» Las ediciones sin año se cuentan por idioma («2 en español»).
