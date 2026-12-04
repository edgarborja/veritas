# Veritas

Análisis bibliográfico de alineación teológica: una página estática que muestra, libro por libro, cómo se evaluó una
biblioteca teológica frente a la Escritura (resumen, rúbrica, afirmaciones evaluadas y conflictos con los pasajes
bíblicos al lado), y permite a revisores invitados registrar sus decisiones.

Veritas es **la estructura vacía**. No contiene libros ni informes. Cada **worker** (un proceso en la máquina del
propietario de una biblioteca) guarda esa biblioteca y sus informes, y los sirve cifrados a los dispositivos que ha
invitado, a través de relays públicos de Nostr. Sin servidor, sin puerto abierto, sin cuentas. Se basa en la
[arquitectura worker–viewer](https://github.com/edgarborja/worker-viewer-architecture).

- `PROTOCOL.md`: el contrato entre página y worker, con roles y métodos.
- `BUNDLE.md`: el formato del paquete de biblioteca que el worker importa.

> The interface is Spanish-only. Developer documentation is in English.

## How it fits together

```
analysis pipeline ──(bundle: library.json + books/*.json)──▶ veritas worker ◀──relays──▶ viewer (GitHub Pages)
 (yours, private)                                              (owner's machine)          (anyone invited)
```

The bundle typically holds paraphrases of licensed books and Bible text. It stays on the worker's machine and is only
ever sent, encrypted, to paired devices. **Never commit a bundle to this repository.**

## Try it locally (no internet needed)

Needs Node.js 22 or newer.

```bash
npm install
npm test                 # worker + client through a local relay (synthetic test data only)

npm run dev:relay        # terminal 1: relay on ws://127.0.0.1:7777
npm run dev:viewer       # terminal 2: viewer on http://localhost:5173/

# terminal 3: a throwaway worker that uses the local relay
export WORKER_HOME=.dev-worker
npm run worker -- init --relays ws://127.0.0.1:7777 --viewer-url http://localhost:5173/
npm run worker -- library import /path/to/bundle
npm run worker -- start
```

`init` prints the **owner's** pairing link. Open it: the page creates its key, redeems the invite and shows the
library. Invite reviewers with:

```bash
npm run worker -- pair --invite --label "Ana" --role reviewer   # roles: owner, reviewer, reader, agent
```

## Worker commands

```
veritas init                       create the worker's key and config; prints the owner's link
veritas start                      run the worker
veritas library import <dir>       validate a bundle and make it current (a running worker picks it up)
veritas library                    current bundle and import history
veritas pair --invite [--role r]   single-use link for another person or device
veritas users [approve|role|remove] …
veritas viewer-url <url>           where the page is published
```

Review decisions are appended to `reviews.jsonl` in the worker's home directory (`~/.veritas`, or `WORKER_HOME`).

## Publish the viewer

Push to GitHub, then in the repository open **Settings → Pages** and set **Source** to **GitHub Actions**. The workflow
tests, builds and publishes `dist/viewer` on every push to `main`. Then:

```bash
veritas viewer-url https://<user>.github.io/veritas/
veritas pair --invite --role reviewer
```

## Install the worker on another machine

`npm run build` produces `dist/worker/veritas.mjs`, a single file that needs only Node.js 22:

```bash
node veritas.mjs init
node veritas.mjs library import /path/to/bundle
node veritas.mjs start
node veritas.mjs service launchd    # or systemd, or windows
```

## Layout

```
shared/       wire contract used by both halves (kinds, roles, envelopes, pairing, client)
worker/src/   cli.js, worker.js (request gate), handlers.js (Veritas methods),
              library.js (bundle import/validation), ledger.js (review decisions), config.js
viewer/       the static page (Spanish)
test/         end-to-end tests; fixtures are synthetic
```

## License

Apache-2.0. See `LICENSE`.
