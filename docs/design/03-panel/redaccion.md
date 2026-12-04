# Panel de diseño — Redacción (UX writing en español)

Alcance: `viewer/src/copy.js`, `viewer/src/views/*.js`, `viewer/src/shell.js`, `viewer/src/print.js`,
`viewer/index.html`, más los textos de `viewer/src/main.js` que llegan a pantalla (avisos y datos técnicos).
Capturas revisadas (tableta): 01, 02, 04, 05, 09, 11c, 12. Referencias: `docs/design/01-informe-ux.md` §5 (vocabulario)
y §7 (estados).

Valoración general: el texto es muy bueno. Correcto en ortografía y signos de apertura, con mayúscula solo en la
inicial de los títulos, comillas «» y un registro de usted constante. El tono es cálido y sobrio, y la honestidad
está bien resuelta: «IA · borrador», «Borrador sin aprobar», «Ninguna respuesta es "la buena"». No he encontrado
faltas de ortografía. Los cambios de abajo corrigen sobre todo ambigüedades, algunos restos de vocabulario que el
glosario ya había retirado y unos pocos lugares donde el texto podría dar a entender más autoridad de la que tiene.

Prioridad: **A** = induce a error o contradice el glosario o el principio de honestidad; **B** = incoherencia o
claridad; **C** = pulido.

## 1. Tabla de cambios propuestos

| # | Pri. | Archivo:línea | Texto actual | Texto propuesto | Motivo |
|---|---|---|---|---|---|
| 1 | A | `copy.js:109` (y `close.js` usa la misma pregunta) | ¿Describe bien este libro el informe? | ¿El informe describe bien este libro? | Con el orden actual también se puede entender «¿el libro describe bien el informe?». Si el sujeto va delante, no hay ambigüedad. (El §6 del informe UX trae la misma frase: conviene corregirla también allí.) |
| 2 | A | `gate.js:91`, `shell.js:111` | Es posible que su equipo esté apagado o sin conexión. | Puede que el equipo donde está la biblioteca esté apagado o sin conexión. | Con el trato de usted, «su equipo» se refiere a la persona que lee, y entonces parece que la culpa es de su dispositivo. Además, «equipo» también significa grupo de personas, como en el glosario: «el equipo de [nombre]». |
| 3 | A | `home.js:86` | 1 decisión suya quedó desactualizada / N decisiones suyas quedaron desactualizadas | El informe cambió después de 1 decisión suya / El informe cambió después de N decisiones suyas | El glosario (§5) retira «desactualizada»: «Frase, no adjetivo». La captura 02 muestra las dos formas en la misma pantalla (tarjeta y «Requiere atención»). |
| 4 | A | `library.js:10` | No tiene decisiones desactualizadas. | No hay informes que hayan cambiado después de sus decisiones. | Mismo motivo que el n.º 3. |
| 5 | A | `copy.js:5` (cabecera `shell.js:18`, Ayuda `help.js:43`) | `reviewer: "Revisión"`, `reader: "Lectura"` → «Marta · Revisión» | Rol de la persona, no actividad: «Marta · revisora» o «Marta · revisor», según lo indique quien invita (§4: «el nombre lo pone el propietario al invitar»). Si falta el dato, «Marta · revisión» en minúscula. Para la lectura: «Marta · solo lectura». Responsable: «Marta · responsable». | «Marta · Revisión» junta una persona con una actividad y lleva mayúscula a mitad de línea. El §4 pide «Marta · revisora». No conviene adivinar el género: que lo dé la invitación. |
| 6 | A | `copy.js:5` (se usa en `decide.js:36` cuando falta el nombre) | `agent: "Agente"` | «Análisis de IA» | «Agente» es jerga. Y si alguna vez aparece en la lista de decisiones, debe quedar claro que no es una persona revisora ni tiene su autoridad. Mejor aún: no listar a un agente entre las «decisiones registradas». |
| 7 | A | `gate.js:159` | Bienvenida · Marta | Hola, Marta (o quitar la línea) | «Bienvenida · Juan» se lee como adjetivo femenino. Además, la línea repite la idea del titular. «Hola» funciona igual para cualquier persona. |
| 8 | A | `gate.js:161` (responsable) | Esta es su biblioteca. Su decisión es la final. | Esta es su biblioteca. Sus decisiones son las finales para esta biblioteca. | «La final», sin más, puede leerse como veredicto doctrinal. Hay que acotarla a la biblioteca, como ya hace `decide.js:176`. |
| 9 | A | `gate.js:165`, `help.js:51` | Una inteligencia artificial leyó… / …la IA… | Introducir la sigla la primera vez: «Una inteligencia artificial (IA) leyó…» | Después se usa «IA» sola en todas las pantallas («IA · borrador», «Observación de la IA»). Si se presenta una vez, deja de ser jerga. |
| 10 | A | `help.js:75` | La observación describe bien lo que dice el libro, y el pasaje realmente lo cuestiona. | La observación resume bien lo que dice el libro, y lo que señala sobre la Escritura es acertado. | «El pasaje lo cuestiona» solo vale para las contradicciones y las tensiones. En «en disputa» y «poco respaldo» el pasaje no cuestiona nada, así que la definición no les sirve. |
| 11 | A | `close.js:108` | Gracias. Este libro queda revisado. | Gracias. Ha terminado su revisión de este libro. | «Queda revisado» puede entenderse como que el libro quedó aprobado o validado. Lo que ha terminado es la parte de esta persona. |
| 12 | A | `print.js:42,69` | Mi decisión: … | Decisión de Marta: … (con `app.name`; si falta, «Decisión de quien imprime») | Toda la interfaz habla de usted («Su decisión»). En un papel que circula, «mi» no dice de quién es la decisión. |
| 13 | B | `copy.js:12`, `copy.js:26` | Interpretación en disputa: «Lectores serios de la Biblia entienden esto de maneras distintas.» | Personas que leen la Biblia con atención entienden este punto de maneras distintas. | «Serios» insinúa que los que discrepan no lo son. «Personas» es inclusivo sin forzar nada. |
| 14 | B | `copy.js:25` | No lo contradice, pero cuesta conciliarlo con algún pasaje. | No llega a contradecir la Escritura, pero cuesta conciliarlo con algún pasaje. | Falta el sujeto: ¿qué no contradice a qué? |
| 15 | B | `copy.js:106,115` | `request_more_review: "Pidió otra opinión"` | Pedir otra opinión | En «Su decisión: Pidió otra opinión» hay mayúscula a mitad de línea y un cambio de persona respecto a las demás decisiones. Usar el mismo texto que el enlace lo hace reconocible. |
| 16 | B | `decide.js:99` | El informe cambió después de su decisión del 27 de noviembre. Antes respondió: *En parte: hay que corregirla*. | El informe cambió después de su decisión del 27 de noviembre. Su decisión anterior fue «En parte: hay que corregirla». | Es la frase del §7. Así se evitan dos signos de dos puntos seguidos y se dice «decisión», no «respondió». |
| 17 | B | `help.js:70` | Sus respuestas | Qué significa cada decisión | El resto del producto dice «decisión»: «Su decisión», «Qué pasa con sus decisiones». Además, el título nuevo dice para qué sirve la sección. |
| 18 | B | `home.js:79` | 4 libros terminados | 4 libros revisados | La pestaña dice «Revisados» y la fila dice «Revisado». Conviene usar un solo término para cada estado. |
| 19 | B | `book.js:54` | Repasar la revisión | Repasar sus decisiones | «Repasar la revisión» suena redundante, y no dice qué se va a ver. |
| 20 | B | `observation.js:98` | Petición guardada | Se pidió otra opinión | «Petición» sola no dice de qué es la petición. |
| 21 | B | `gate.js:90`, `shell.js:110` | No hemos podido comunicarnos con «…» | No se pudo conectar con «…» | El «nosotros» no tiene referente: en el resto de la interfaz la herramienta no habla en primera persona. |
| 22 | B | `gate.js:94` | Volveremos a intentarlo solos cada medio minuto. | Se volverá a intentar automáticamente cada 30 segundos. | «Solos» suena raro. Igual que en el n.º 21, mejor sin primera persona. |
| 23 | B | `gate.js:172` | Su tarea es decirnos, una por una, si cada observación es correcta. | Su tarea es indicar, una por una, si cada observación es correcta. | «Nos» no tiene referente: ¿quién lo pide, la persona responsable o la herramienta? |
| 24 | B | `observation.js:208` | Todo lo que sigue lo escribió la IA. | Todo lo que sigue lo escribió la IA y nadie lo ha aprobado. | Es la misma fórmula de `book.js:159`. Hay que decirlo igual en todas partes. |
| 25 | B | `observation.js:83` | Esta observación no cita ningún pasaje. | La IA no citó ningún pasaje para esta observación. | Deja claro quién omitió el pasaje. Así no parece que la Escritura no tenga nada que decir. |
| 26 | B | `observation.js:199` | Alcance ajustado | Cómo habría que acotarla | Una persona no técnica no entiende la etiqueta. |
| 27 | B | `copy.js:54` | Reservar | Dejar en suspenso | «Reservar» no dice qué hacer con la afirmación. |
| 28 | B | `gate.js:100` | Esta es su clave: | Este es el identificador de este dispositivo: | «Clave» suena a contraseña y puede invitar a no compartirla, cuando aquí hay que enviarla. Está bajo «Datos técnicos», pero se puede evitar igual. |
| 29 | B | `main.js:244` | Sin respuesta por ahora. | La biblioteca no respondió. Inténtelo más tarde. | El mensaje de error debe decir qué hacer. |
| 30 | B | `index.html:27` | Esta página necesita JavaScript para abrir la biblioteca. | Su navegador tiene desactivada una función que esta página necesita (JavaScript). Actívela o pruebe con otro navegador. | Explica qué hacer. El término técnico queda entre paréntesis para quien tenga que ayudar. |
| 31 | B | `help.js:55` | Usted no juzga el libro ni resuelve la doctrina. Dice, observación por observación, si… | Ver la versión revisada de la Ayuda (sección 2). | Empezar por lo que la persona *no* hace suena seco. Mejor decir primero lo que sí hace. |
| 32 | C | `gate.js:30` | …la biblioteca aparece sin más pasos. | …la biblioteca se abre sola. | Más natural. |
| 33 | C | `gate.js:48` | Esa clave no es válida. Compruebe que la copió completa. | Ese dato no es válido. Compruebe que copió completa la clave pública. | Nombra el campo con la palabra de su etiqueta. |
| 34 | C | `observation.js:102`, `close.js:42` | Esa decisión ya se envió. Puede cambiarla con «Cambiar». | Esa decisión ya se guardó. Puede modificarla con «Cambiar». | Repetir «cambiarla con Cambiar» resulta torpe. «Guardó» es el verbo del aviso «Guardado». |
| 35 | C | `copy.js:103,112` (captura 05) | En parte: hay que corregirla (ocupa dos líneas en tableta) | Mantener el texto. Si hace falta, usar en tableta la forma corta solo cuando el ancho no alcance, o reducir el relleno del botón. | El §6 fija este texto como protocolo. El problema es de espacio, no de redacción. Los tres botones deben verse con el mismo peso. |
| 36 | C | `copy.js:32` | La Biblia lo dice expresamente | La Escritura lo dice expresamente | En las pantallas se usa «la Escritura» («La Escritura dice»). Es una variación menor y aceptable si el marco de la biblioteca la fija. |
| 37 | C | `help.js:98` | …las notas que deja a medio escribir… | …las notas que deje a medio escribir… | El subjuntivo encaja mejor con un caso hipotético. |
| 38 | C | `gate.js:161` (revisión) | Le han invitado a revisar esta biblioteca. | [Nombre] le invitó a revisar esta biblioteca. (si se conoce quién invita) | El §3 propone decir quién invita, y eso da confianza. El *le* de cortesía es correcto. |

Revisado sin cambios: los títulos de estado (§7), los textos de impresión («Contenido privado. No distribuir.»,
«Análisis preliminar hecho por IA. Borrador sin aprobar.»), la nota del puntaje para la persona responsable, «Ninguna
respuesta es "la buena"», el cierre con decisiones aplazadas («nadie le obliga a decidir lo que no tiene claro»), los
recuentos («1 posible contradicción · 4 tensiones»), «unos 10 min» («min» como símbolo, sin punto) y el saludo según
la hora.

## 2. Versión revisada de Bienvenida y Ayuda

### 2.1 Bienvenida (`gate.js` `welcome`)

**Antetítulo:** Hola, [nombre]. (Si falta el nombre, se omite la línea.)

**Título:** [Nombre de la biblioteca]

**Entradilla:**
- Revisión: «[Quien invita] le invitó a revisar esta biblioteca.» Si no se conoce: «Le han invitado a revisar esta biblioteca.»
- Responsable: «Esta es su biblioteca. Sus decisiones son las finales para esta biblioteca.»
- Lectura: «Le han invitado a consultar esta biblioteca.»

**Párrafo 1 (todos):**
Una inteligencia artificial (IA) leyó partes de cada libro y anotó los lugares donde lo que dice podría chocar con la
Escritura. Son observaciones en borrador y pueden estar equivocadas.

**Párrafo 2:**
- Revisión y responsable: «Su tarea es indicar, una por una, si cada observación es correcta. No se le pide juzgar el
  libro entero: solo leer el pasaje y decir lo que ve.»
- Lectura: «Puede consultar los libros, sus informes y las decisiones que ya se han tomado.»

**Párrafo 3 (todos):**
La Escritura es la autoridad final. Esta herramienta solo ayuda a mirar con atención.

**Botón:** Empezar (lectura: «Ver la biblioteca»)

**Nota bajo el botón (revisión y responsable):**
Puede dejarlo cuando quiera: cada decisión se guarda al momento.

### 2.2 Ayuda (`help.js`)

**Título:** Ayuda · Botón de cierre (lector de pantalla): «Cerrar la ayuda»

**Recuadro de estado:** [Nombre] · [rol] — «La biblioteca responde.» / «La biblioteca no responde por ahora. Sus
decisiones guardadas no se pierden.»

#### Qué es esto
Es un espacio para revisar con calma. Una inteligencia artificial (IA) leyó una muestra de cada libro de la biblioteca
y anotó los lugares donde lo que el libro dice podría chocar con la Escritura. Cada anotación es una observación en
borrador: puede estar equivocada, y por eso se pide a una persona que la mire.

- Revisión: «Su parte es leer el pasaje y decir, observación por observación, si lo que anotó la IA es correcto. No se
  le pide juzgar el libro entero ni resolver cuestiones de doctrina. La Escritura es la autoridad final.»
- Responsable: «Usted revisa las observaciones como el resto de las personas, y su decisión es la final para esta
  biblioteca. La Escritura sigue siendo la autoridad final; esta herramienta solo ayuda a mirar.»
- Lectura: «Usted tiene acceso de lectura: puede consultar los libros, sus informes y las decisiones que ya se han
  tomado. Nada de lo que ve aquí es enseñanza aprobada salvo que se indique como decisión final, y aun entonces la
  Escritura es la autoridad final.»

#### Los tipos de observación
- **Posible contradicción.** Lo que dice el libro parece chocar con lo que afirma el texto bíblico.
- **Tensión.** No llega a contradecir la Escritura, pero cuesta conciliarlo con algún pasaje.
- **Interpretación en disputa.** Personas que leen la Biblia con atención entienden este punto de maneras distintas.
- **Poco respaldo bíblico.** El libro lo afirma con más seguridad de la que permiten los textos que cita.

Ninguno de estos nombres es un veredicto: es lo que la IA cree haber visto, y está pendiente de que una persona lo
confirme.

#### Qué significa cada decisión *(no aparece para lectura)*
- **Sí, es correcta.** La observación resume bien lo que dice el libro, y lo que señala sobre la Escritura es acertado.
- **En parte: hay que corregirla.** Tiene algo de cierto, pero habría que precisarla. Se le pedirá que diga qué.
- **No es correcta.** La IA entendió mal el libro o el pasaje. Se le pedirá que explique por qué.

Ninguna decisión es «la buena». Si no lo tiene claro, puede elegir «Decidir después» o «Pedir otra opinión».

#### Qué pasa con sus decisiones *(no aparece para lectura)*
- Revisión: «Cada decisión se guarda con su nombre y la fecha, y le llega a la persona responsable de la biblioteca,
  que toma la decisión final. Puede cambiar una decisión cuando quiera; la persona responsable conserva el historial
  de cambios.»
- Revisión: «No verá lo que opinaron otras personas sobre una observación hasta que usted haya decidido. Así cada
  juicio es independiente.»
- Responsable: «Cada decisión se guarda con su nombre y la fecha. La suya es la final para esta biblioteca. Puede
  cambiarla cuando quiera; se conserva el historial de cambios.»

#### En este dispositivo
Aquí solo se guardan las notas que deje a medio escribir y el punto donde se quedó. El contenido de los libros no se
guarda en su dispositivo. El texto bíblico es el de la Reina-Valera 1960 (RVR1960).

#### Datos técnicos de la conexión *(plegado)*
Solo hacen falta si la persona responsable se los pide para resolver un problema.
- Biblioteca · Este dispositivo · Servidores de conexión *(valores sin cambios)*
- Demostración: «No hay conexión: los datos son inventados y solo existen en esta página.»

**Desvincular este dispositivo** → confirmación:
«Dejará de ver esta biblioteca en este dispositivo. Para volver a entrar necesitará un enlace de invitación nuevo.
Las decisiones que ya guardó no se borran.» Botones: **Sí, desvincular** · **Cancelar**
