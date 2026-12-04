# Veritas — Informe de UX n.º 1

**Cómo guiar a editores no técnicos en la revisión de una biblioteca teológica**

- Fecha: 3 de diciembre de 2026
- Destinatario: especialista de UI que hará el rediseño visual, y el propietario del producto
- Alcance: solo el *viewer* (la página). La arquitectura worker–viewer no se toca.
- Base del análisis: lectura de `README.md`, `PROTOCOL.md`, `BUNDLE.md`, el código de `viewer/`, tres capturas del
  estado actual y la estructura de una biblioteca real (128 libros, 115 con informe). No hubo pruebas con usuarios:
  las afirmaciones sobre comportamiento son hipótesis de diseño hasta que se prueben (ver sección 10).
- Este informe no contiene contenido de la biblioteca. Todos los ejemplos son inventados.

---

## Resumen ejecutivo

Veritas funciona, pero hoy es **un visor de datos**: muestra todo lo que el worker sabe, en el orden en que está
guardado. Un pastor o un editor que abre el enlace encuentra nueve cifras, cuatro filtros y una tabla de nueve
columnas, y nadie le dice qué hacer.

La propuesta es convertirlo en **una mesa de revisión guiada**. Cinco decisiones la sostienen:

1. **La unidad de trabajo es el libro; la unidad de decisión es la observación.** Una sesión = un libro
   (unas 9 observaciones, 20–30 minutos). Nadie "revisa la biblioteca".
2. **Una observación por pantalla**, con el libro a un lado y la Escritura al otro, y la pregunta abajo.
3. **Se juzga la observación de la IA, no el libro ni la doctrina.** La pregunta es siempre
   «¿Es correcta esta observación?». Hoy «de acuerdo» es ambiguo, y ese es el mayor riesgo del producto.
4. **Un solo botón principal en la pantalla de inicio: «Continuar».** El sistema decide el orden (lo urgente primero);
   la persona no tiene que elegir entre 128 libros.
5. **Los códigos, los puntajes y la jerga desaparecen de la superficie.** T1–T6, E01–E15, identificadores, puntaje
   0–100, «worker», «relay» y «npub» pasan a una vista de detalle o se eliminan.

---

## 1. Diagnóstico heurístico del estado actual

Ordenado por gravedad. Entre paréntesis, la heurística afectada.

### Crítico: impide o falsea la tarea

| # | Problema | Dónde se ve |
|---|---|---|
| C1 | **No hay siguiente paso.** La primera pantalla es un inventario: 9 tarjetas de cifras, buscador, 3 desplegables, una casilla y una tabla de 9 columnas. Nada indica por dónde empezar ni qué se espera de la persona. *(Reconocer antes que recordar; diseño minimalista)* | Biblioteca |
| C2 | **La decisión es ambigua.** «De acuerdo» puede leerse como «de acuerdo con el libro», «con la IA» o «con el versículo». Dos revisores pueden pulsar lo mismo queriendo decir lo contrario, y el registro queda inservible. *(Correspondencia con el mundo real; prevención de errores)* | Formulario de decisión |
| C3 | **No se puede saber qué falta.** La columna «Decisiones» cuenta las de todos, no las mías. Dentro de un libro no hay contador, ni marca de «ya decidida», ni final. No existe el estado «terminé». *(Visibilidad del estado)* | Biblioteca y libro |
| C4 | **El libro es un único desplazamiento interminable.** Resumen, tesis, método, puntaje, de 3 a 20 tarjetas de conflicto (cada una con 2 pasajes de media y su formulario), advertencias, cuatro listas, rúbrica de 8 filas, tabla de ~25 afirmaciones con 6 columnas y, al final de todo, la decisión sobre el informe. La decisión más importante es la más difícil de encontrar. *(Diseño minimalista; flexibilidad)* | Libro |
| C5 | **La incorporación y los fallos hablan en jerga de red.** «Conectar con un worker», «clave pública (npub)», «relays, uno por línea», «un worker no responde a claves que no ha aprobado». Para este público equivale a un mensaje de error en otro idioma. *(Correspondencia con el mundo real; ayudar a recuperarse de errores)* | Pantallas de conexión y espera |

### Alto: hace la tarea lenta o induce a error

| # | Problema |
|---|---|
| A1 | **Códigos internos en primera línea.** Identificadores de libro y de afirmación, «T6», «E08», «pág. PDF 18», «peso evaluado 95 %», «sin nivel». Además se cuelan términos en inglés: la gravedad y el estado de los errores («material, confirmed») y los valores de «Tratamiento» (texto libre en inglés, casi 100 variantes distintas en la biblioteca real). |
| A2 | **El puntaje contradice el aviso.** El aviso dice que las puntuaciones no son fiables; la interfaz las muestra con un decimal («75.0 / 100»), en columna propia y como criterio de orden. Un número preciso se lee como veredicto y ancla el juicio del revisor antes de que lea nada. |
| A3 | **Significado solo por color.** Los conflictos por libro son píldoras de color con un número; la leyenda está al final de una tabla de 128 filas y el nombre solo aparece al pasar el ratón (no existe en tableta). |
| A4 | **El aviso de borrador se vuelve invisible.** Un párrafo amarillo fijo en todas las pantallas deja de leerse al segundo día. A la vez, cada tarjeta repite la misma nota al pie. La honestidad sobre el borrador debe estar donde se toma la decisión, no en un cartel. |
| A5 | **La respuesta del sistema está lejos de la acción.** Los estados («Informe cargado», errores, pausas) aparecen en la esquina superior derecha; «Guardada» es un texto de 13 px junto al botón. Al guardar, el formulario se vacía y no queda clara la diferencia entre «mi decisión» y «las de otros». |
| A6 | **Las decisiones ajenas se ven antes de decidir.** Quien llega segundo ve el voto del primero (o el del propietario, marcado «final»). Eso produce conformidad, no revisión. |
| A7 | **Inservible en teléfono.** Tabla de 9 columnas y tabla de afirmaciones de 6; no hay diseño de una columna más allá de apilar dos tarjetas. |
| A8 | **«Pendiente» significa dos cosas.** «13 pendientes» son libros sin analizar; «cribado (pendiente de revisión)» es el estado de casi todos. La persona no sabe cuál es *su* pendiente. |

### Medio: fricción y pulido

| # | Problema |
|---|---|
| M1 | Texto de 15/13/12 px y líneas de hasta ~150 caracteres en las tarjetas (ancho de 1180 px). Lectura larga e incómoda para un producto que consiste en leer. |
| M2 | Los versículos de contexto van en gris claro sobre beige: contraste insuficiente (por debajo de 4,5:1). |
| M3 | El selector de decisión es un desplegable con marcador «— su decisión —»: cinco opciones ocultas tras un clic, y el comentario obligatorio solo se descubre al fallar. |
| M4 | El error «el informe cambió» pide recargar la página; se pierde el lugar y el comentario escrito. |
| M5 | «Olvidar este worker» es un botón permanente en el pie de todas las pantallas: una acción destructiva y rara, siempre a la vista. Usa además diálogos nativos del navegador. |
| M6 | La identidad se muestra como «Conectado como lector (MacIntel)»: el nombre es el del sistema operativo, no el de la persona. |
| M7 | Sin gestión de foco ni título de página al cambiar de pantalla; filas clicables que no son enlaces. |
| M8 | La impresión saca la página tal cual: sin portada, sin orden pensado para papel. |
| M9 | El libro no avisa de que el análisis leyó **una muestra** de secciones, dato que existe en los datos (`coverage`) y que condiciona cuánto confiar en el informe. |

### Lo que funciona y debe conservarse

- El enlace de invitación único, sin preguntas.
- La tarjeta de conflicto ya tiene la estructura correcta: «lo que afirma el libro» → pasaje → explicación.
- Los versículos de contexto atenuados alrededor del versículo citado (el contexto precede a la síntesis).
- Tono sobrio, tipografía con serifa para la lectura, ausencia de adornos.
- Todo el texto en español y tratamiento de «usted».

---

## 2. Usuarios y tareas

### Perfiles

| Perfil | Quién es | Dispositivo y contexto | Qué teme |
|---|---|---|---|
| **Revisora** («Marta», pastora y docente) | Experta en Biblia y teología; lee y anota libros a diario. Usa correo, WhatsApp y Word. | Tableta o portátil, sesiones de 20–40 minutos, a menudo de noche. | «Romper algo», aprobar sin querer, que su nombre quede junto a algo que no pensó. |
| **Propietario** («Edgar», editor responsable) | Dueño de la biblioteca; su decisión es la final. Técnico, pero aquí actúa como editor. | Portátil. Sesiones largas. | Que se le escape una contradicción grave; no saber en qué discrepan sus revisores. |
| **Lector** («Daniel», consultor externo) | Invitado a consultar. No decide. | Cualquiera, visitas esporádicas. | Perder tiempo sin encontrar el libro que busca. |

Ninguno debe aprender qué es un worker, un relay o una clave.

### Tareas (jobs-to-be-done)

1. **Tarea n.º 1 — Revisar un libro.** «Cuando me invitan a revisar, quiero ver cada observación junto al pasaje
   bíblico y dejar mi juicio en un toque, para aportar mi criterio sin aprender una herramienta.»
2. **Retomar.** «Cuando vuelvo días después, quiero seguir exactamente donde lo dejé.»
3. **Atender lo urgente** (sobre todo el propietario). «Quiero ver primero las posibles contradicciones con la
   Escritura en los libros más relevantes.»
4. **Resolver** (solo propietario). «Quiero ver dónde discrepan mis revisores o piden otra opinión, y dejar la
   decisión final.»
5. **Consultar** (todos). «Quiero buscar un libro y leer su ficha.»
6. **Pedir un análisis** (fase futura, revisores). «Quiero pedir que se analice un libro que aún no tiene informe.»

Todo el diseño se optimiza para la tarea 1. Las tareas 2 y 3 se resuelven solas si el inicio está bien hecho.
Las tareas 4–6 son secundarias y no pueden añadir peso a las pantallas de la tarea 1.

### Dimensión real del trabajo

En la biblioteca de referencia hay unas 1100 observaciones repartidas en 115 libros (mediana de 9 por libro, máximo 20)
y unos 2 pasajes por observación. A dos minutos por observación son más de 35 horas por revisor. Consecuencias:

- **«Terminar» tiene que significar «terminar un libro»**, y debe celebrarse con sobriedad.
- **El orden importa más que los filtros.** Las posibles contradicciones son pocas (57, en 34 libros) y más de la
  mitad de los libros son de relevancia baja. Lo sensato es que el sistema ponga delante lo que importa.

---

## 3. Flujo guiado de revisión

```
Enlace → Bienvenida (una vez) → Inicio → Ficha del libro → Observación 1…N → Cierre del libro → Inicio
```

### Paso 0 — Abrir el enlace (0 decisiones)

La invitación se canjea sola. Mientras tanto: «Abriendo la biblioteca de [nombre]…». Sin formularios.

### Paso 1 — Bienvenida (solo la primera vez; 1 botón)

Una pantalla, tres frases y un botón. Sustituye al aviso amarillo permanente.

```
Biblioteca del Reino
La invitó Edgar como revisora.

Una inteligencia artificial leyó partes de cada libro y anotó dónde lo que dice
podría chocar con la Escritura. Son observaciones en borrador: pueden estar equivocadas.

Su tarea es decirnos, una por una, si cada observación es correcta.
La Escritura es la autoridad final; esta herramienta solo ayuda a mirar.

                         [ Empezar ]
```

Para el lector, la tercera frase cambia a «Puede consultar los libros y sus informes» y el botón a «Ver la biblioteca».

### Paso 2 — Inicio (1 decisión: continuar o no)

Responde a tres preguntas, en este orden: *¿qué hago ahora?*, *¿cuánto llevo?*, *¿hay algo urgente?*

```
Buenas tardes, Marta.

┌──────────────────────────────────────────────────────────┐
│ SIGUIENTE                                                │
│ El Reino entre nosotros · J. Pérez                       │
│ 9 observaciones · 1 posible contradicción · unos 20 min  │
│ Lleva 3 de 9                                             │
│                                      [ Continuar ]       │
└──────────────────────────────────────────────────────────┘

Su avance      4 libros terminados · 1 en curso · 110 por revisar

Requiere atención
  ● 1 decisión suya quedó desactualizada              Ver
  ● 34 libros tienen una posible contradicción        Ver

                                    Ver toda la biblioteca →
```

- **«Siguiente» lo elige el sistema** con esta regla fija (no configurable):
  1. un libro donde alguna decisión mía quedó desactualizada;
  2. el libro que dejé a medias;
  3. libros con posible contradicción, de mayor a menor relevancia;
  4. el resto con informe, de mayor a menor relevancia; a igual relevancia, más observaciones primero.
- **«Qué me falta»** = la línea «Su avance» (libros terminados / en curso / por revisar) y, dentro de cada libro,
  «Lleva 3 de 9».
- **«Lo más urgente»** = el bloque «Requiere atención», con un máximo de tres líneas. Si no hay nada, el bloque
  no aparece.
- El propietario ve una línea más: «6 observaciones esperan su decisión final» (discrepancias entre revisores y
  peticiones de otra opinión).
- No hay cifras globales de la biblioteca (afirmaciones, tensiones, etc.) en el inicio. No ayudan a decidir nada.

### Paso 3 — Ficha del libro (1 decisión: empezar)

Una pantalla de orientación, pensada para leerse en un minuto.

```
← Inicio

El Reino entre nosotros
Juan Pérez · 2011 · Editorial Ejemplo
Análisis preliminar hecho por IA sobre una muestra del libro.   ¿Qué se leyó?

De qué trata        (resumen, 4–6 líneas; «Leer más» si es más largo)
Tesis del autor     (2–3 líneas)

Antes de usar este libro      (advertencias, máximo 3 visibles)
  • …
  • …

9 observaciones por revisar
  1 posible contradicción · 4 tensiones · 3 en disputa · 1 con poco respaldo

                     [ Empezar la revisión ]

Más sobre este libro ▸   (cerrado por defecto)
```

Al entrar aquí, la página descarga en segundo plano todas las observaciones del libro, para que el paso siguiente
sea instantáneo.

### Paso 4 — Una observación por pantalla (1 decisión)

Es la pantalla central del producto. Orden: contradicciones, tensiones, en disputa, poco respaldo.

```
← El Reino entre nosotros                              3 de 9   ● ● ◐ ○ ○ ○ ○ ○ ○

POSIBLE CONTRADICCIÓN · observación de la IA, en borrador

┌ El libro dice ─────────────────┐  ┌ La Escritura dice ──────────────────┐
│ (paráfrasis de la afirmación)  │  │ Mateo 5:3 · RVR1960                 │
│                                │  │ ² … (contexto, atenuado)            │
│ Capítulo 4, p. 87              │  │ ³ Bienaventurados los pobres…       │
│                                │  │ ⁴ … (contexto, atenuado)            │
│                                │  │ Por qué se señala: (1–2 frases)     │
│                                │  │                                     │
│                                │  │ Lucas 6:20 · matiza            ▸    │
└────────────────────────────────┘  └─────────────────────────────────────┘
  Ver el razonamiento completo ▸

──────────────────────────────────────────────────────────────────────────
¿Es correcta esta observación?

[ Sí, es correcta ]   [ En parte: hay que corregirla ]   [ No es correcta ]

Decidir después  ·  Pedir otra opinión
```

- En pantalla ancha, dos columnas (libro | Escritura). En teléfono, una columna en ese mismo orden, con la barra de
  decisión fija abajo.
- El primer pasaje va abierto; los demás, plegados con su referencia y su relación visibles. Un pasaje muy largo
  muestra los versículos citados y uno de contexto a cada lado, con «Ver el pasaje completo».
- Al decidir, la pantalla avanza sola a la siguiente observación y aparece abajo, durante 6 segundos:
  «Guardado · **Deshacer**».
- Los puntos de avance permiten volver a una observación ya decidida. «Anterior» y «Siguiente» existen, pero son discretos.
- Las decisiones de otras personas **no se muestran hasta que yo haya decidido** (el propietario puede verlas antes con
  un clic: «Ver lo que dijeron los revisores»).
- Salir a mitad no pierde nada: cada decisión se guarda al momento.

### Paso 5 — Cierre del libro (1 decisión)

```
Ha revisado las 9 observaciones.
  6 correctas · 2 por corregir · 1 no correcta           Repasar ▸

Sobre el informe en conjunto
¿Describe bien este libro?

[ Sí ]   [ En parte: hay que corregirlo ]   [ No ]
Decidir después  ·  Pedir otra opinión

Nota para el propietario (opcional)
```

Si quedaron observaciones en «Decidir después», el cierre lo dice («Quedan 2 para después») y el libro permanece
«en curso»: no se obliga a nadie a decidir lo que no tiene claro.

Después: «Gracias. Este libro queda revisado.» y dos salidas: **[ Siguiente libro ]** (principal) y «Volver al inicio».

### Atajo para lo urgente

Desde «34 libros tienen una posible contradicción» se llega a la lista de esos libros, ya ordenada. Entrar en uno
lleva al mismo flujo, que de todos modos empieza por las contradicciones. No se crea un segundo flujo.

---

## 4. Arquitectura de información

Cinco pantallas y una hoja de ayuda. Navegación global mínima: **Inicio** y **Biblioteca**.

| Pantalla | Primario (siempre visible) | Secundario (visible, discreto) | Tras un clic |
|---|---|---|---|
| **Inicio** | Tarjeta «Siguiente» con botón Continuar | Su avance; Requiere atención (máx. 3 líneas) | Biblioteca completa |
| **Biblioteca** | Lista de libros: título, autor, mi estado (por revisar / en curso 3 de 9 / revisado / sin analizar), y una sola etiqueta de aviso si hay posible contradicción | Buscador; tres pestañas: Por revisar · Revisados · Todos | Orden alternativo (título); libros de menor relevancia y sin analizar, agrupados al final y plegados |
| **Ficha del libro** | Título, autor, de qué trata, tesis, advertencias, recuento de observaciones, botón Empezar/Continuar | Aviso de muestra («¿Qué se leyó?»), mi avance | «Más sobre este libro»: método, aportes, fortalezas, debilidades, límites, uso recomendado y condiciones, valoración preliminar por dimensiones, todas las afirmaciones evaluadas |
| **Observación** | Tipo de observación, lo que dice el libro, pasaje bíblico, por qué se señala, pregunta y botones | Avance «3 de 9», ubicación en el libro (capítulo/página), pasajes adicionales plegados | Razonamiento completo (firmeza del respaldo, problema señalado, objeción registrada, uso recomendado de la afirmación); decisiones de otras personas (después de decidir); referencia interna |
| **Cierre del libro** | Resumen de mis decisiones, pregunta sobre el informe | Nota opcional | Repasar observaciones |
| **Ayuda** (hoja lateral) | Qué es esto, qué significa cada tipo de observación, qué pasa con mis decisiones | — | «Datos técnicos de la conexión» y «Desvincular este dispositivo» |

Decisiones de arquitectura:

- **La cabecera** lleva: nombre de la biblioteca, Inicio, Biblioteca, y a la derecha el nombre de la persona con su rol
  («Marta · revisora») y un punto de estado de conexión. Nada más.
- **La tabla de afirmaciones** (≈25 por libro) deja de ser una tabla: es una lista dentro de «Más sobre este libro».
  Cada fila: la afirmación y una etiqueta («sin conflicto» / tipo de observación). El resto, al abrirla.
- **La valoración por dimensiones** (rúbrica) se muestra como ocho renglones con su nombre y una barra de 0 a 4,
  sin total. El total 0–100 no aparece en ninguna pantalla de revisión (ver sección 5).
- **Los libros de un mismo grupo** (ediciones o traducciones de la misma obra) se muestran como uno, con «2 ediciones»
  bajo el título.
- **Sin analizar** (libros sin informe): visibles en «Todos», atenuados, sin enlace. En la fase futura, ahí vivirá
  «Pedir análisis».

---

## 5. Vocabulario

Regla: **en la superficie solo hay palabras; los códigos viven en el detalle.** Las etiquetas del marco llegan desde
la biblioteca (`framework`), así que parte de estos cambios se hacen en el paquete de datos y parte en la página.

### Términos del sistema

| Hoy | Propuesta | Nota |
|---|---|---|
| worker | «la biblioteca de [nombre]»; si hace falta, «el equipo de [nombre]» | Nunca «worker» |
| relay, npub, clave pública | No se muestran | Solo en Ayuda → Datos técnicos |
| Conectar con un worker | «Abra el enlace de invitación que recibió» | |
| Olvidar este worker | «Desvincular este dispositivo» | En Ayuda, no en el pie |
| Conectado como lector (MacIntel) | «Marta · revisora» | El nombre lo pone el propietario al invitar |
| fuente | **libro** | |
| informe | **informe** | Se mantiene |
| cribado (pendiente de revisión) | **análisis preliminar (IA)** | |
| pendientes (sin informe) | **sin analizar** | «Pendiente» queda reservado para «por revisar» |
| conflicto | **observación** (la unidad que se revisa); el tipo conserva su nombre | «Conflicto» afirma lo que aún no se ha comprobado |
| afirmación (paráfrasis) | **lo que dice el libro** | |
| decisiones (columna) | **mi estado**: por revisar · en curso · revisado | |
| desactualizada | **«El informe cambió después de su decisión»** | Frase, no adjetivo |
| final (decisión del propietario) | **decisión final** | |
| propuesto por Claude; pendiente de revisión del propietario | Se elimina de cada tarjeta | Lo cubre «observación de la IA, en borrador» |

### Tipos de observación

| Hoy | Etiqueta | Explicación en una línea (para Ayuda) |
|---|---|---|
| Contradicción con la Escritura | **Posible contradicción** | Lo que dice el libro parece chocar con lo que el texto bíblico afirma. |
| Tensión | **Tensión** | No lo contradice, pero cuesta conciliarlo con algún pasaje. |
| Interpretación disputada | **Interpretación en disputa** | Lectores serios de la Biblia entienden esto de maneras distintas. |
| Apoyo bíblico insuficiente | **Poco respaldo bíblico** | El libro lo afirma con más seguridad de la que dan los textos que cita. |
| Sin conflicto | **Sin observaciones** | |

«Posible» en la primera es deliberado: mientras nadie la confirme, es una hipótesis de la IA.

Relación de cada pasaje: *contradice* → **contradice**; *desafía* → **pone en duda**; *matiza* → **matiza**.

### T1–T6 (clase de evidencia)

Fuera de la superficie. En «Ver el razonamiento completo» aparece como **«Firmeza del respaldo bíblico»**, con la
frase y el código pequeño al final, para quien necesite citarlo:

| Código | Frase |
|---|---|
| T1 | La Biblia lo dice expresamente |
| T2 | Se desprende con claridad de varios pasajes |
| T3 | Es una inferencia razonable |
| T4 | Es una interpretación en disputa |
| T5 | Es especulativo o tiene poco respaldo |
| T6 | No es compatible con el texto bíblico |

### Otros

| Hoy | Propuesta |
|---|---|
| Puntaje (borrador) 75.0 / 100, peso evaluado, sin nivel | **Se retira de todas las pantallas de revisión y de la lista.** En el detalle, «Valoración preliminar por dimensiones» (ocho barras, sin total). Si el propietario quiere el total, solo él lo ve, redondeado y con la palabra «orientativo». No se ordena por puntaje. |
| Rúbrica | **Valoración por dimensiones** |
| Códigos de error E01–E15 | **«Problema señalado: evidencia selectiva»**. Sin código, sin gravedad ni estado en la superficie. |
| Validez del argumento | **Solidez del argumento**: sólido · sólido con matices · defectuoso · no se pudo determinar |
| Tratamiento / disposición | **Uso recomendado de esta afirmación**. Vocabulario cerrado en español (hoy es texto libre en inglés): «Se puede usar» · «Se puede usar con límites» · «Presentar con matices» · «No presentar como enseñanza establecida» · «No usar tal como está» · «Reservar». |
| Uso propuesto / condiciones (del libro) | **Para qué sirve este libro** / **Con qué cuidados** |
| Advertencias críticas | **Antes de usar este libro** |
| Contribuciones, fortalezas, debilidades, limitaciones | **Aportes**, **Fortalezas**, **Debilidades**, **Límites del análisis** |
| Relevancia / profundidad | **Relevancia para el tema** / **Profundidad** (solo en el detalle; la relevancia actúa en silencio a través del orden) |
| Cobertura (secciones leídas) | **¿Qué se leyó?** |
| pág. PDF 18 / ubicación EPUB | «p. 87» si hay página impresa; si no, «capítulo 4». La página del PDF solo en el detalle. |

---

## 6. El formulario de decisión

### Opciones y orden

La pregunta es fija: **«¿Es correcta esta observación?»** (para el libro: «¿Describe bien este libro el informe?»).

| Posición | Botón | Valor que se registra | Comentario |
|---|---|---|---|
| Principal 1 | **Sí, es correcta** | `agree` | Opcional («Añadir una nota») |
| Principal 2 | **En parte: hay que corregirla** | `revise` | **Obligatorio**: «¿Qué habría que corregir?» |
| Principal 3 | **No es correcta** | `disagree` | **Obligatorio**: «¿Por qué no es correcta?» |
| Secundario | Decidir después | `defer` | Opcional |
| Secundario | Pedir otra opinión | `request_more_review` | Opcional: «¿Qué debería mirar la otra persona?» |

- **Tres botones, no un desplegable.** Mismo tamaño y mismo peso visual: ninguno es «el bueno». Los tres neutros
  (sin verde ni rojo): el color queda reservado para el tipo de observación.
- **Sin valor por defecto.** Ninguna opción preseleccionada y ninguna tecla que acepte por omisión. Preseleccionar
  «correcta» convertiría la revisión en un trámite.
- **Los dos secundarios son enlaces de texto** bajo los botones. Son salidas legítimas, no decisiones de fondo.
- **Las palabras de los botones las fija la página**, no la biblioteca: los cinco valores son parte del protocolo y
  su redacción es crítica para que todos entiendan lo mismo.

### El comentario

- No se ve hasta que hace falta. Al pulsar un botón que lo exige, el botón queda marcado y **debajo se abre el campo**,
  con su pregunta concreta como etiqueta y el foco dentro. Aparece entonces el botón **Guardar**, desactivado hasta
  que haya texto.
- Con «Sí, es correcta» se guarda de inmediato; el enlace «Añadir una nota» queda disponible en el aviso de guardado.
- Límite de 2000 caracteres; el contador solo aparece al pasar de 1800.
- El texto escrito se conserva si falla el envío o si la persona cambia de pantalla sin guardar (borrador local de
  esa observación).
- Nunca se valida con un mensaje de error rojo por un campo vacío: el botón Guardar simplemente no está disponible
  y debajo se lee «Escriba una nota para guardar».

### Confirmación y deshacer

- **Sin diálogos de confirmación.** Preguntar «¿está seguro?» 1100 veces entrena a pulsar «sí».
- **Deshacer en lugar de confirmar.** Tras cada decisión: «Guardado · Deshacer» durante 6 segundos. Deshacer devuelve
  la observación a «sin decidir» y vuelve a ella. (El registro del propietario es solo de adición: para que
  «Deshacer» sea real, la página retiene el envío esos segundos y lo cancela si se pulsa; se envía de inmediato si la
  persona navega o cierra.)
- **Cambiar después siempre es posible.** Una observación decidida muestra «Su decisión: En parte · 12 de marzo ·
  **Cambiar**». La nueva sustituye a la anterior. Se dice con honestidad en Ayuda: «El propietario conserva el
  historial de cambios».
- **El cierre del libro es la única "confirmación"**: resume lo decidido antes de la decisión sobre el informe.
- **Propietario:** mismos botones; bajo la pregunta, una línea: «Su decisión es la final para esta biblioteca.»

### Después de decidir

Se muestra, en este orden: mi decisión; la decisión final del propietario, si existe; las de otros revisores
(nombre, decisión, nota). Si mi decisión difiere de la final, no se marca como error: solo se muestran ambas.

---

## 7. Estados

| Estado | Qué ve la persona | Acción |
|---|---|---|
| **Primera visita con enlace** | «Abriendo la biblioteca de [nombre]…» → Bienvenida (sección 3). | Empezar |
| **Enlace ya usado o caducado** | «Este enlace ya se usó o caducó. Pida uno nuevo a [nombre].» | — (sin claves ni «solicitar acceso») |
| **Visita sin enlace y sin biblioteca guardada** | «Para entrar necesita un enlace de invitación. Se lo envía la persona responsable de la biblioteca.» | «Tengo datos técnicos de conexión» (enlace discreto al formulario actual) |
| **Sin respuesta de la biblioteca** | «No hemos podido comunicarnos con la biblioteca de [nombre]. Es posible que su equipo esté apagado o sin conexión. Sus decisiones guardadas no se pierden.» Nunca se afirma que esté apagada: no se sabe. Si hay dato de última actividad: «Estuvo activa hace 3 minutos.» | **Reintentar**; reintento automático silencioso cada 30 s |
| **Sin respuesta al guardar** | La observación no avanza. Junto a los botones: «No se pudo guardar. Su nota sigue aquí.» | **Reintentar** |
| **Cargando (primera carga)** | Siluetas del contenido (título, párrafos), no un texto «Cargando…». Si pasa de 4 s: «Tarda más de lo normal…». A los 15 s pasa a «Sin respuesta». | — |
| **Cargando listas** | Las filas aparecen según llegan; al final, «Cargando más libros…». Sin botón «Cargar más»: se carga al acercarse al final. | — |
| **Pausa pedida por la biblioteca** (límite de solicitudes) | «Un momento…» en el lugar del contenido. No se explica el límite. | — |
| **Sin biblioteca** | «Esta biblioteca aún está vacía. [Nombre] todavía no ha cargado los libros.» | Reintentar |
| **Libro sin informe** | En la lista, atenuado: «Sin analizar». | (Futuro: Pedir análisis) |
| **Libro sin observaciones** | En la ficha: «El análisis no señaló observaciones en las partes leídas.» El flujo va directo al cierre. | Decisión sobre el informe |
| **Decisión desactualizada** | En Inicio («1 decisión suya quedó desactualizada»). En la observación, una franja: «El informe cambió después de su decisión del 12 de marzo. Su decisión anterior fue: *En parte*.» con su nota anterior visible para reutilizarla. | Decidir de nuevo (los mismos botones) |
| **El informe cambia mientras reviso** | «Este informe acaba de actualizarse. Le mostramos la versión nueva.» Se recarga solo ese libro, se conserva la posición y la nota escrita. | Continuar |
| **Rol lector** | Las mismas pantallas, sin pregunta ni botones. En su lugar: «Usted tiene acceso de lectura.» Ve las decisiones registradas. Su Inicio es la Biblioteca. | — |
| **Sin permiso** | «Su invitación no permite esta acción.» | Volver |
| **Error inesperado** | «Algo no salió bien. No es culpa suya.» Nunca «vea la consola». | Reintentar · Volver al inicio |

Reglas comunes: los mensajes aparecen **donde ocurre la acción**, no en la cabecera; siempre dicen qué pasó, si se
perdió algo y qué hacer; ninguno contiene códigos ni términos de red. El punto de conexión de la cabecera tiene dos
estados (activa / sin respuesta) y texto al pulsarlo.

---

## 8. Accesibilidad, tableta y teléfono, impresión

### Lectura y accesibilidad

- **Tipografía del sistema, dos voces.** Serifa del sistema para lo que se *lee* (texto bíblico, lo que dice el libro,
  resúmenes); sin serifa del sistema para la *interfaz* (botones, etiquetas, avance). La distinción ayuda a separar
  Escritura, libro y herramienta.
- **Tamaño base de 18 px** para lectura y 16 px mínimo para interfaz; nada por debajo de 14 px. Interlineado de 1,5–1,6.
  Columna de lectura de 60–75 caracteres.
- **Tres voces visualmente distintas** en la observación: lo que dice el libro, lo que dice la Escritura, lo que dice
  la IA («Por qué se señala»). La de la IA lleva siempre su etiqueta de borrador.
- **Contraste AA** (4,5:1) en todo el texto, incluidos los versículos de contexto: se atenúan por peso o tamaño,
  no bajando el contraste por debajo del mínimo.
- **Nunca solo color.** Cada tipo de observación lleva nombre escrito; el color es refuerzo.
- **Zonas táctiles de 44 × 44 px** como mínimo. Botones de decisión a todo el ancho en teléfono.
- **Teclado y lectores de pantalla:** todo es alcanzable con el tabulador; al cambiar de pantalla el foco va al título
  y cambia el título de la pestaña; los avisos de guardado y de error se anuncian; el avance se lee como
  «observación 3 de 9»; los títulos de libros en otro idioma llevan su marca de idioma.
- **Atajos de teclado: ninguno para decidir.** Solo flechas para anterior/siguiente. Una tecla que aprueba es un
  accidente esperando ocurrir.
- **Movimiento:** una transición breve entre observaciones, desactivada si el sistema pide reducir movimiento.
- Funciona con zoom del navegador al 200 % sin desplazamiento horizontal.
- Solo tema claro en esta versión.

### Tableta y teléfono

| Ancho | Observación | Biblioteca |
|---|---|---|
| ≥ 900 px (portátil, tableta horizontal) | Dos columnas: libro / Escritura. Pregunta y botones al pie del contenido. | Lista de una línea por libro, con autor y estado a la derecha |
| 600–899 px (tableta vertical) | Una columna; barra de decisión fija abajo | Igual, dos líneas por libro |
| < 600 px (teléfono) | Una columna; botones apilados a todo el ancho en barra fija; pasajes adicionales plegados | Título, autor y estado apilados; sin columnas |

La tableta en vertical es el dispositivo de referencia para diseñar: es donde este público lee.
No se usan tablas en ninguna pantalla de revisión.

### Impresión

Un solo documento imprimible por libro: **«Imprimir informe»**, en la ficha.

- Portada breve: título, autor, fecha, «Análisis preliminar hecho por IA. Borrador sin aprobar», nombre de quien imprime.
- Después: de qué trata, tesis, advertencias; cada observación con su pasaje y, si existen, mi decisión y la final;
  al final, valoración por dimensiones.
- Tinta negra, sin fondos; los tipos de observación se distinguen por su nombre. Una observación no se parte entre páginas.
- Pie en todas las páginas: «Contenido privado. No distribuir.» y número de página.
- No se imprime la lista de la biblioteca ni las ~25 afirmaciones sin observación (opción aparte: «Incluir todas las
  afirmaciones»).

---

## 9. Qué NO hacer

**Eliminar**

- Las nueve tarjetas de cifras de la portada.
- El puntaje 0–100 en la lista, en la ficha y como criterio de orden.
- Los filtros por relevancia y por tipo de conflicto, la casilla «solo con informe» y el selector de orden. Quedan:
  buscador y tres pestañas.
- Identificadores, códigos T y E, «peso evaluado», «sin nivel» y páginas de PDF en la superficie.
- El aviso amarillo permanente y la nota repetida al pie de cada tarjeta.
- El botón «Olvidar este worker» del pie y el formulario de npub/relays como primera pantalla.
- Los diálogos nativos del navegador.
- El desplegable de decisión.

**No añadir**

- «Aprobar todo» o cualquier decisión en bloque. Va contra el propósito del producto.
- Decisiones sobre las afirmaciones *sin* observación dentro del flujo guiado (unas 15 por libro): triplicaría el
  trabajo. Quedan consultables y, si alguien quiere opinar sobre una, podrá hacerlo desde su detalle.
- Gráficos, tableros o clasificaciones de libros («los mejores», «los peores»).
- Edición del texto de la IA por parte del revisor. El revisor opina; no reescribe.
- Hilos de conversación o chat entre revisores. Una nota por decisión es suficiente.
- Asignación de libros a personas, turnos o plazos.
- Preferencias, temas, tamaño de letra configurable u orden personalizable. El zoom del navegador basta.
- Pantallas de administración (invitar, cambiar roles): se quedan en la línea de comandos del propietario.

**Posponer**

- «Pedir análisis de un libro»: reservar su lugar (botón en los libros «sin analizar» y estado «en cola») sin diseñarlo aún.
- Vista del propietario para resolver discrepancias como flujo propio: en esta versión es una lista filtrada que
  entra al flujo normal.
- Tema oscuro.
- Lectura sin conexión.
- Búsqueda dentro de afirmaciones o por pasaje bíblico.

---

## 10. Métricas de éxito y preguntas abiertas

### Métricas

El viewer no tiene servidor ni analítica, y así debe seguir. Las medidas salen de dos fuentes: **el registro de
decisiones del propietario** (que ya guarda quién, qué y cuándo) y **pruebas moderadas** con 5 personas del perfil real.

| Métrica | Fuente | Objetivo propuesto |
|---|---|---|
| Tiempo desde abrir el enlace hasta la primera decisión, sin ayuda | Prueba moderada | Menos de 3 minutos |
| Personas que terminan su primer libro en la primera sesión | Registro | 4 de cada 5 |
| Comprensión de la pregunta: tras decidir, «¿sobre qué acaba de opinar?» | Prueba moderada | 5 de 5 responden «sobre la observación de la IA» |
| Saben decir cuánto les falta y qué es lo urgente mirando el inicio 10 segundos | Prueba moderada | 5 de 5 |
| Tiempo mediano por observación | Registro | 1–3 minutos. Por debajo de 20 segundos de forma sostenida es señal de trámite, no de éxito |
| Proporción de «Sí, es correcta» por revisor | Registro | Sin objetivo; por encima del 95 % conviene revisarlo con la persona |
| Decisiones desactualizadas resueltas en la siguiente visita | Registro | Más del 80 % |
| Preguntas de «¿cómo hago…?» al propietario por revisor nuevo | Propietario | Como máximo una |
| Posibles contradicciones con decisión final | Registro | 100 % antes que cualquier otro tipo |

Estos objetivos son propuestas de diseño, no resultados medidos.

### Lo que el rediseño necesita del worker

Nada de esto cambia la arquitectura; son campos o filtros opcionales que el protocolo ya permite añadir sin cambio
de versión. Sin ellos, el inicio no puede calcularse (hoy habría que pedir las decisiones libro por libro, 115 llamadas).

1. **Mi avance por libro** en la lista: cuántas observaciones tiene, cuántas decidí yo, cuántas están
   desactualizadas, y si decidí sobre el informe.
2. **Un resumen "para mí"**: libros terminados / en curso / por revisar, y decisiones desactualizadas.
3. **Para el propietario:** observaciones donde los revisores discrepan o piden otra opinión.
4. **El orden de «Siguiente»** como criterio de ordenación del listado (o los datos para calcularlo en la página).
5. **El nombre de la persona** fijado en la invitación (ya existe la etiqueta; hoy la página la sustituye por el
   nombre del sistema operativo).
6. **En el paquete de datos:** «uso recomendado» como vocabulario cerrado en español; gravedad y estado de los
   problemas en español; la nota de cobertura en un formato breve y legible.
7. *(Opcional)* **Retirar una decisión**, para un «deshacer» que no dependa de retener el envío.

### Preguntas abiertas para el propietario

1. **¿«De acuerdo» significa hoy «la observación es correcta»?** Todo el formulario se apoya en esa lectura. Si el
   proceso que consume las decisiones entiende otra cosa, hay que saberlo antes de diseñar.
2. **¿Los revisores deben ver las decisiones de otros antes de decidir?** Se propone que no (juicio independiente).
3. **¿Qué significa «revisado» para un libro?** Propuesta: todas sus observaciones decididas por mí (excepto las
   dejadas para después) más la decisión sobre el informe.
4. **¿Todos revisan todo, o se reparten los libros?** Se propone no asignar; si se quiere repartir, cambia el inicio.
5. **¿Puede un revisor ver el puntaje total?** Se propone que nadie lo vea en revisión, y solo el propietario en el detalle.
6. **¿Entran en el flujo los libros de relevancia baja** (más de la mitad)? Propuesta: sí, pero al final y plegados.
7. **¿Qué pasa tras «Pedir otra opinión»?** ¿Lo atiende el propietario, otro revisor, un nuevo análisis? Hoy no tiene destino.
8. **¿Se permite imprimir?** El contenido es privado y con licencia; un papel sale del control del sistema.
9. **¿Puede guardarse algo en el dispositivo** (borradores de notas, última posición)? Se propone guardar solo el
   texto que escribe la persona y su posición, nunca contenido de los libros.
10. **¿El texto bíblico se muestra siempre en una única versión?** Conviene nombrarla junto a cada pasaje.
11. **¿Quién escribe los textos de Bienvenida y Ayuda?** Deben tener la voz del propietario, no la del software.

---

## Anexo — Lista de comprobación para el diseñador de UI

- [ ] En cada pantalla hay un único botón principal.
- [ ] En el inicio, «Continuar» es lo primero que se ve.
- [ ] En la observación se distinguen de un vistazo tres voces: libro, Escritura, IA.
- [ ] La pregunta «¿Es correcta esta observación?» está siempre junto a los botones.
- [ ] Los tres botones de decisión pesan lo mismo y no usan verde ni rojo.
- [ ] Ningún código (T, E, identificadores) aparece sin que la persona lo haya pedido.
- [ ] No hay ningún número de puntaje en lista, ficha ni observación.
- [ ] «Borrador de IA» acompaña al contenido de la IA; no hay cartel permanente.
- [ ] Todo tipo de observación se identifica por su nombre, no solo por color.
- [ ] Funciona en tableta vertical sin tablas ni desplazamiento horizontal.
- [ ] Cada estado de la sección 7 tiene su diseño; ninguno menciona worker, relay ni claves.
- [ ] Solo tipografías del sistema; ningún recurso externo.
