# Panel de revisión — seguridad y arquitectura del visor

Revisión estática (sin ejecutar contra un worker real) del visor rediseñado (`viewer/`) frente a `PROTOCOL.md`,
`BUNDLE.md`, `README.md`, `shared/*.js` y `worker/src/{handlers,worker,library,ledger}.js` en el estado actual del
árbol de trabajo (con cambios sin confirmar). No se ha modificado ningún archivo del proyecto. Las estimaciones de
tamaño y de número de llamadas son cálculos hechos a partir del código, no mediciones.

Resumen: los nombres de métodos, los parámetros y la paginación con `next` coinciden con `handlers.js`. No hay
ningún sumidero HTML y la CSP es estricta. Los problemas serios están en la **retención de «Deshacer»** (una
decisión se puede perder en silencio), en **`review.list` sin paginar** (los libros más revisados dejan de abrirse)
y en algunos **huecos de contrato** que el worker no valida al importar.

---

## Bloqueantes

### B1. Una decisión nueva se pierde si se toma mientras se envía la anterior sobre el mismo objetivo
`viewer/src/session.js:142-150, 185-196` (también `:209-215`).

`decide()` llama a `flush()`, que se salta las entradas en estado `sending`, y luego guarda la nueva entrada con la
**misma clave** en `this.local`. Cuando llega la respuesta del envío anterior, `#send` ejecuta
`this.local.delete(key)` (`:195`) y **borra la entrada nueva**. Cuando vence su temporizador, `#send(key)` no
encuentra nada (`:186-187`) y no envía nada.

Escenario: la persona marca «Sí», cambia de pestaña (`visibilitychange` lo envía al momento), vuelve antes de que se
cierre el aviso de 6 s y pulsa «Añadir una nota» (`observation.js:105-108`). `undo()` devuelve `null` porque la
decisión ya está en `sending`, así que se abre el formulario, escribe la nota y pulsa «Guardar». Llega la respuesta
del «Sí» y la decisión «Sí + nota» desaparece. El aviso decía «Guardado» y la página muestra el «Sí» anterior. Lo
mismo ocurre con «Cambiar» mientras la cola está bloqueada por un envío lento (hasta 15 s por llamada, y la cola es
serie). En la rama de error, `entry.state = "failed"` se aplica a un objeto que ya no está en el mapa, y
`setDraft` sobrescribe la nota nueva con la vieja (`:201`).

Arreglo: en `#send`, tocar el mapa solo si sigue siendo la misma entrada:
`if (this.local.get(key) === entry) this.local.delete(key)` (y lo mismo en `stale`, `forbidden` y `setDraft`). En
`decide()`, si ya hay una entrada `held` para la misma clave, cancelarla y sustituirla en lugar de enviarla (ver M3).
Añadir una prueba: decidir, empezar el envío, volver a decidir y luego resolver el primer envío.

### B2. `review.list` no está paginado: un libro con bastantes decisiones deja de abrirse
`worker/src/handlers.js:312-328`; lo consume `viewer/src/session.js:40` (`Promise.all` con `book.get`).

El resultado es `{ book, decisions, hidden }` sin límite. Cada registro (`ledger.js:30`, más `stale` y `mine`)
pesa unos 350-450 bytes **sin comentario**: `id` de 32, `pubkey` de 64, `bundle_id`, `target_hash`, la etiqueta,
etc. Un comentario puede tener 2.000 caracteres. El responsable ve todas las decisiones. Con 16 observaciones más el
informe (17 objetivos) y 3 personas salen unos 51 registros, que superan los 20.000 bytes sin ningún comentario. El
worker responde `too_large` (`worker.js:79-87`), `session.load` falla entero y el libro muestra «Algo no salió
bien» con «Reintentar» para siempre (`shell.js:125-128`). Primero le pasa al responsable, y justo en los libros
más revisados.

Arreglo (contrato): paginar `review.list` como las demás listas (`{ items, offset, next, total }` con
`PAGE_BUDGET`) o dividirlo por objetivo. En el visor, cargar con `api.all` y no hacer depender `book.get` de que
`review.list` funcione: si falla, que la ficha del libro se muestre igualmente. Añadir a `e2e.test.mjs` una prueba
con más de 60 decisiones.

---

## Importantes

### I1. Cerrar la pestaña durante los 6 s puede perder la decisión, y la nota se borra al decidir
`viewer/src/session.js:148` (`setDraft(..., null)` en `decide()`), `main.js:78-82`.

El borrador se borra **al retener** la decisión, no al confirmarla. `pagehide` llama a `flush()`, pero el envío
pasa por `this.queue.then(...)`, `seal`, `pool.publish` y `ensureRelay` (asíncrono). Si la cola espera una
respuesta anterior (hasta 15 s), el envío no sale nunca antes de que se descargue la página, y aunque salga, nada
garantiza que el socket entregue el mensaje. Resultado: si se cierra la pestaña durante la retención o el envío, la
decisión se pierde y, si tenía nota, también la nota. `hasUnsent()` (`:181`) no se usa en ningún sitio: no hay
`beforeunload`.

Arreglo: una «bandeja de salida» en `localStorage` (destino, hash, decisión y la nota de la persona, nunca
contenido del libro), escrita en `decide()` y borrada solo cuando llega el registro del worker. Al arrancar, después
de `info`, reenviar lo que haya en la bandeja: es seguro porque el registro es de solo añadir, la decisión está ligada
a `target_hash` y un `stale` se trata como ya se trata. Usar `hasUnsent()` para un `beforeunload` cuando haya
entradas `held`, `sending` o `failed`.

### I2. Las decisiones que fallan solo viven en memoria
`session.js:213-215`, `main.js:60-61`.

Una decisión `failed` sin nota se guarda como borrador `{decision, text: ""}`, pero `decide.js:84` no la reabre (no
tiene texto y no es obligatoria). Tras recargar, la observación aparece «sin decidir», sin rastro del fallo. El aviso
`ms: 0` lo sustituye cualquier otro aviso (`shell.js:142-160`, solo hay uno a la vez), y ni la ficha ni el inicio
indican que hay decisiones sin guardar. Arreglo: la misma bandeja de I1 y un indicador persistente («N decisiones
sin guardar · Reintentar») en la cabecera.

### I3. Tras un fallo de `book.conflicts`, al reintentar el libro aparece «sin observaciones»
`session.js:46-54`; `observation.js:20-26`; `close.js:16-19`.

`observationsReady` se pone a `null` cuando falla, pero `ready` se queda resuelto y `load()` ya no lo vuelve a crear
(`if (!this.ready)`). Al pulsar «Reintentar», `await session.observationsReady` espera a `null`, `observations`
sigue siendo `[]`, `observation.js:26` redirige a `cierre` y `close.js:78` dice «Este libro no tiene
observaciones» y ofrece opinar sobre el informe. Basta un `timeout` en una de las páginas de `book.conflicts` (hay
varias por libro). Arreglo: un `loadObservations()` idempotente que vuelva a crear la promesa si es `null`, y que
`load()` lo llame siempre.

### I4. `reload()` no reinicia `claimsReady`
`session.js:60-66` y `68-75`.

Después de un `stale`, `claims = null` pero `claimsReady` sigue resuelto con las afirmaciones **antiguas**. En
`book.js:149-150` se muestran las antiguas, y en `observation.js:188-190` el razonamiento queda vacío para siempre.
Arreglo: `this.claimsReady = null` en `reload()`.

### I5. Contrato: la observación usa el hash del conflicto, pero el worker valida contra el hash de la afirmación
Visor: `observation.js:87` (`hash: o.target_hash`, el del conflicto). Worker: el progreso usa
`conflict.target_hash` (`library.js:153`), pero `review.submit` compara con `claim.target_hash`
(`handlers.js:345-349`). La importación no comprueba que `conflict.claim_id` exista en `claims` ni que los dos hashes
coincidan (`library.js:55-59`).

Hoy coinciden (exportador `ReinoBiblia/source-qualification/pipeline/sq/veritas.py:203`, fixture de pruebas), pero
si otro productor los separa, cada decisión devuelve `stale`. El visor recarga, avisa «Este informe acaba de
actualizarse» (`main.js:62-64`) y vuelve a fallar, en bucle. Si falta la afirmación, la respuesta es `not_found` y se
trata como un fallo reintentable para siempre (`session.js:213`). Además, el exportador pone
`target_hash: None` cuando la afirmación no tiene disposición (`veritas.py:190, 203`). Entonces
`decide.js:20` (`canDecide = … && !!target.hash`) muestra a un **revisor** «Usted tiene acceso de lectura» (`:46`),
y el libro nunca llega a `done` en el worker.

Arreglo: validar al importar `claim_id ∈ claims`, `conflict.target_hash === claim.target_hash` y que el hash no sea
nulo. En el visor, tratar `not_found` en `review.submit` como `stale`, cortar el bucle si el hash no cambió tras
recargar y mostrar «Esta observación no se puede decidir todavía» cuando falte el hash.

### I6. `book.get` puede superar 20 KB aunque el paquete pase la validación
`handlers.js:290-300` frente a `library.js:17, 57-59`.

La importación limita la cabecera del libro a 19.000 bytes, pero `book.get` le añade `source` (la fila: autores,
títulos y `conflicts`, unos 0,5-1 KB), `counts` y el sobre (unos 90 bytes). Un libro cerca del límite devuelve
`too_large`, y el visor muestra «Algo no salió bien» sin salida. Además, `BUNDLE.md:12` dice que la fila de fuente
tiene que quedarse por debajo de 19 KB, pero no se valida. Arreglo: validar `size(head) + size(row) + 512 ≤ 19.000`
y la fila por separado. En el visor, dar a `too_large` un mensaje propio («Este informe es demasiado grande para
enviarlo; avise a la persona responsable»).

### I7. Una invitación que no se canjea por falta de respuesta se pierde
`main.js:168-170, 250-261`.

La invitación se quita de la URL (`replaceState`) antes de canjearla y solo se guarda en memoria. Si `pair` no
recibe respuesta (worker apagado), `.catch(() => null)` sigue hacia `connect`. El worker no contesta a claves
desconocidas, así que aparece «No hemos podido comunicarnos…», y «Reintentar» y el reintento cada 30 s solo llaman a
`info`, nunca a `pair`. Cuando el worker se enciende, el dispositivo sigue sin estar en la lista, el silencio es
eterno y la persona cree que el equipo sigue apagado. Arreglo: guardar la invitación en `sessionStorage` (el token es
de un solo uso y caduca) hasta recibir `approved` o `denied`, y en `connect()` reenviar `pair` antes de `info`
mientras siga pendiente.

### I8. «Solicitar acceso» aprobado arranca la aplicación dos veces
`main.js:114` y `241`; `gate.js:127-128`.

`requestAccess` llama a `connect(ctx)` sin cancelar el temporizador de 30 s de `noAnswer`. Si llega `approved`, el
temporizador vuelve a llamar a `connect` y `startApp` se ejecuta otra vez. Quedan dos `app`, dos mapas de sesiones,
dos routers con `hashchange` (cada pantalla se pinta dos veces y hace el doble de llamadas, lo que gasta el límite de
60 por minuto) y decisiones retenidas en dos objetos distintos. Arreglo: pasar `cancel` a `requestAccess`, o hacer
`startApp` idempotente (una sola vez por página).

### I9. El origen `*.github.io` se comparte, y las claves de almacenamiento son genéricas
`main.js:25` (`localStorage["worker"]`), `identity.js:18` (IndexedDB `"identity"`), README «Publish the viewer».

`https://<usuario>.github.io/veritas/` comparte origen con **todas** las páginas de proyecto de ese usuario. Cualquier
otra página suya (o una dependencia comprometida en ella) puede leer `worker`, los borradores y la posición, y
**usar** la clave de dispositivo: `wrapKey` no se puede extraer, pero sí usar desde el mismo origen, así que descifra
`sk`. Además, otro visor hecho con la misma plantilla worker–viewer en ese origen usa los mismos nombres `worker` e
`identity`: los sobrescribe, y Veritas acabaría conectado a otro worker. El visor tampoco comprueba
`info.app === "veritas"` (`main.js:118-121`). Arreglo: usar nombres propios (`veritas:worker`, IndexedDB
`veritas-identity`), comprobar `info.app`, y recomendar en el README un dominio propio o una cuenta u organización
dedicada solo a esta página.

### I10. «Desvincular este dispositivo» no revoca nada
`main.js:215-219`, `help.js:16`.

`unlink` borra `localStorage`, pero no la clave de IndexedDB, y esa clave sigue en la lista del worker. El texto
promete «Para volver necesitará un enlace de invitación nuevo», y no es verdad: si se vuelven a introducir los datos
técnicos (el npub es público) o se abre un enlace ya usado (`pair` responde `denied`, pero `info` contesta,
`main.js:255`), se vuelve a entrar. En un equipo compartido o perdido, eso no es desvincular. Arreglo: borrar también
el registro `device` de IndexedDB (rota la clave), enviar antes las decisiones retenidas y, mientras no exista un
método de revocación, corregir el texto.

### I11. Presupuesto de 60 solicitudes por minuto: cabe en el uso normal, pero se rebasa al buscar y filtrar
Cálculo con las cifras de los documentos (128 fuentes, unos 0,6-0,8 KB por fila con `mine`, unos 2-5 KB por
conflicto con versículos, unos 1-1,5 KB por afirmación):

| Pantalla | Llamadas |
|---|---|
| Arranque | `pair` (si hay invitación) + `info` (+ `info` de 8 s si `denied`) = 2-3 |
| Inicio | `me.summary` = 1 |
| Biblioteca | `library.list` unas 6-9 páginas. **Las carga todas**: los grupos plegados no hacen crecer la lista, así que el centinela sigue visible (`library.js:89, 97`) |
| Ficha | `book.get` + `review.list` + `book.conflicts` (unas 4-7 páginas con 20 observaciones) ≈ 7-9 |
| Afirmaciones (al desplegar) | `book.claims` unas 8-12 páginas con 100 afirmaciones |
| Observación | 0 al navegar; 1 `review.submit` por decisión (+1 `review.list` si había decisiones ocultas, `session.js:198`) |
| Cierre, «Siguiente libro» | `me.summary` = 1 |

Revisar a ritmo normal (unas 10 decisiones por minuto, unas 20 llamadas) cabe. Pero cada pestaña, tecla de búsqueda
(con 350 ms de espera, `library.js:106`) u orden **recarga la lista entera**, y las peticiones de la generación
anterior siguen en vuelo y siguen reintentando cuando reciben `rate_limited` (`api.js:14-18`: hasta 8 reintentos de
8 s, sin forma de cancelarlas). Tres cambios de pestaña y unas búsquedas sobre la biblioteca de 128 fuentes suman
40-60 llamadas en un minuto. Las peticiones rechazadas también consumen cupo (`worker.js:54`). Todas las pestañas
abiertas comparten la misma clave. Arreglo: pasar un `AbortSignal` y dejar de reintentar cuando la vista o la
generación ya no esté viva; no cargar páginas para grupos plegados hasta que se abran; guardar en caché por pestaña
la primera página de cada combinación de filtros.

---

## Menores

- **M1. La ficha no muestra el progreso real hasta cargar las observaciones.** `book.js:49-50, 57` usa
  `s.mine` como reserva, pero el `source` de `book.get` no trae `mine` en el worker real (`handlers.js:293-299`;
  la demostración sí lo trae, `demo.js:204`). Si las observaciones no cargan, la tarjeta dice «Empezar la revisión»
  a quien ya va por la mitad. Arreglo: añadir `mine` en `book.get`, o pedir esa fila con `library.list`.
- **M2. El lector ve «Por revisar» en todos los libros.** El worker calcula `mine` también para los lectores (sin
  decisiones, todo queda `pending`), y `bookRow` lo pinta (`library.js:150-158`). Arreglo: no pintar el estado si
  `app.role === "reader"`.
- **M3. Volver a decidir durante la retención envía antes la decisión anterior.** `decide()` llama a `flush()`
  (`session.js:143`): «Sí» y luego «Cambiar → No» dentro de los 6 s graba los dos en el registro de solo añadir.
  Sustituir la entrada retenida de la misma clave en lugar de enviarla.
- **M4. Errores terminales tratados como reintentables.** `invalid_request`, `not_found` y `too_large` en
  `review.submit` acaban en `failed` con «Reintentar» para siempre (`session.js:213-215`).
- **M5. Rol `agent` o worker de otra aplicación.** `connect` muestra `unexpected` con «Reintentar» en bucle
  (`main.js:120`). Hace falta un mensaje propio.
- **M6. Activar la demostración por accidente.** `?demo` va antes que la invitación (`main.js:166`). Si alguien
  configura `veritas viewer-url …/?demo`, los enlaces abren la demostración, el token se queda en la barra y no se
  canjea. El aislamiento es correcto: `sessionStorage` con el espacio de nombres `demo`, sin leer ni escribir
  `worker` ni IndexedDB, sin red y con «Desvincular» oculto. Arreglo: si hay `worker=` en la URL, ignorar `demo`; el
  CLI debería rechazar `viewer-url` con `demo`.
- **M7. Enlaces inválidos no se limpian.** Si `parsePairingUrl` devuelve `null` (por ejemplo, un `worker` mal
  formado), `#invite=` se queda en la barra (`main.js:170`). Conviene borrar la query y el fragmento siempre que
  existan.
- **M8. Relés guardados sin revalidar.** `loadWorker` no vuelve a comprobar que sean `wss://` (`main.js:154-160`).
  Hay que normalizarlos al cargar.
- **M9. CSP en producción.** `connect-src` permite `ws://localhost:*` y `ws://127.0.0.1:*` también en
  GitHub Pages (`index.html:10`). El riesgo es bajo, porque los enlaces ya se filtran, pero el build podría quitarlos.
  `frame-ancestors` no funciona en un `<meta>`. El particionado de almacenamiento de terceros reduce el riesgo de
  *clickjacking* (dentro de un iframe ajeno el visor no tiene identidad), pero un `if (top !== self)` que se niegue
  a arrancar no cuesta nada.
- **M10. Desfase de reloj.** El worker descarta en silencio eventos con más de 90 s de adelanto o más de 180 s de
  retraso (`worker.js:119`). El visor no puede distinguir eso de un worker apagado. Se puede añadir «compruebe la
  hora del dispositivo» en los datos técnicos de `noAnswer`.
- **M11. Fugas y temporizadores.** `app.sessions` nunca se vacía (cada sesión guarda el libro, los conflictos con
  versículos y las afirmaciones). El temporizador de búsqueda `typing` no se cancela al salir de la vista
  (`library.js:103-110`), así que hace una llamada inútil. `#print-root` se queda lleno después de imprimir
  (`print.js:49-78`). `api.all` no se protege contra un `next` que no avance (`api.js:29-33`).
- **M12. Primera ejecución en dos pestañas.** `loadOrCreateSecretKey` no es atómico: dos pestañas pueden generar dos
  claves y la segunda sobrescribe a la primera, que quizá ya canjeó la invitación (`identity.js:40-52`). Se arregla
  con una transacción `readwrite` que lea y escriba de una vez, o con `navigator.locks`.
- **M13. Qué queda en `localStorage`.** No se guarda texto de los libros, pero sí ids de fuente (`pos`, claves de
  borrador), y un id puede delatar el título si el productor lo construye así. Las notas propias pueden citar el
  libro. Conviene documentarlo en la ayuda o usar un hash del id como clave.

## Comprobado y correcto

- Métodos y parámetros (`info`, `me.summary`, `library.list` con `offset/q/tab/flag/sort`, `book.get {id}`,
  `book.conflicts/claims {id, offset}`, `review.list {book}`, `review.submit {book, target_type, target_id,
  target_hash, decision, comment}`, `pair {invite}` y `pair {}`) coinciden con `handlers.js` y `worker.js`. La
  paginación sigue `next` hasta `null`. `library.list` no pide `flag=attention` para quien no es responsable
  (`main.js:87`, la ruta existe, pero el enlace solo aparece para el responsable).
- Ningún `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval` ni `Function`. Todo pasa por `h()` y nodos de
  texto. Los atributos que vienen de datos son `href="#/libro/<id>"` (siempre empieza por `#`, y el id lo valida la
  importación), `class` y `lang`.
- CSP `default-src 'none'`, sin scripts ni estilos en línea, y sin recursos externos en `index.html` ni en
  `style.css`. `referrer` es `no-referrer`.
- La invitación se lee del fragmento y se borra con `replaceState(location.pathname)`. Solo se aceptan relés `wss://`
  (salvo en `localhost`). La clave secreta no sale de `WorkerClient` (campo privado) y solo se muestran claves
  públicas.
- La página es estática: rutas relativas (`./app.js`, `./style.css`), enrutado por `#`, `.nojekyll`, y el build con
  esbuild genera un único `app.js`. Funciona bajo `/<repo>/` en GitHub Pages.
- Mensajes de 20 KB como máximo desde el visor: el peor caso es `review.submit` con 2.000 caracteres (≤ 8 KB en UTF-8).
