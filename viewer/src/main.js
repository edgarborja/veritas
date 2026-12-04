// Veritas viewer: a static page with no data of its own. Everything it shows comes from the worker the visitor
// was invited to, through relays. Text from the worker is only ever written with textContent, never as HTML.

import { WorkerClient } from "../../shared/client.js";
import { hexToNpub, normalizeRelayUrl, npubToHex, parsePairingUrl } from "../../shared/pairing.js";
import { DEFAULT_RELAYS } from "../../shared/protocol.js";
import { loadOrCreateSecretKey } from "./identity.js";

const $ = (id) => document.getElementById(id);
const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
const WORKER_KEY = "worker"; // localStorage: { pubkey, relays, name }. Nothing in it is secret.

/** Build an element. Children that are strings become text nodes; null/false are skipped. */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "hidden") el.hidden = true;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

const show = (id) => {
  for (const s of ["setup", "waiting", "app"]) $(s).hidden = s !== id;
  $("forget").hidden = id === "setup";
};
const setStatus = (text) => ($("status").textContent = text);
const ROLE_ES = { owner: "propietario", reviewer: "revisor", reader: "lector", agent: "agente" };
const ERR_ES = {
  timeout: "Aún no hay respuesta. Inténtelo de nuevo.",
  forbidden: "Su rol no permite esta acción.",
  stale: "El informe cambió desde que se cargó la página. Recárguela y decida de nuevo.",
  not_found: "No se encontró.",
  no_library: "El worker aún no tiene una biblioteca cargada.",
  rate_limited: "Demasiadas solicitudes; espere un momento.",
  invalid_request: "Solicitud no válida",
};
const errText = (err) => (ERR_ES[err.code] ? `${ERR_ES[err.code]}${err.code === "invalid_request" ? `: ${err.message}` : ""}` : `Error: ${err.code}`);

// ------------------------------------------------------------------ worker storage and onboarding

function loadWorker() {
  try {
    const w = JSON.parse(localStorage.getItem(WORKER_KEY));
    return w && npubToHex(w.pubkey) && Array.isArray(w.relays) ? w : null;
  } catch {
    return null;
  }
}

/** Apply a pairing link, then remove its parameters from the address bar and history. */
function takePairingLink() {
  const pairing = parsePairingUrl(location.href, { allowInsecureRelays: isLocal });
  if (!pairing) return null;
  history.replaceState(null, "", location.pathname);
  const known = loadWorker();
  if (known && known.pubkey !== pairing.workerPubkey) {
    const ok = confirm(`¿Reemplazar el worker actual por «${pairing.name ?? "otro worker"}»?\n${hexToNpub(pairing.workerPubkey)}`);
    if (!ok) return null;
  }
  localStorage.setItem(WORKER_KEY, JSON.stringify({ pubkey: pairing.workerPubkey, relays: pairing.relays, name: pairing.name }));
  return pairing.invite ?? null;
}

async function connect(client, worker, note = "") {
  setStatus(`Consultando a ${worker.name ?? "el worker"}…`);
  try {
    const info = await client.call("info");
    startApp(client, info);
  } catch (err) {
    renderWaiting(client, worker, err, note);
  }
}

function renderWaiting(client, worker, err, note = "") {
  show("waiting");
  setStatus(err.code === "no_relay" ? "No se pudo contactar ningún relay." : "Esperando al worker.");
  $("own-npub").textContent = hexToNpub(client.pubkey);
  $("waiting-note").textContent = note;
  $("retry").onclick = () => connect(client, worker);
  $("request-access").onclick = async () => {
    $("waiting-note").textContent = "Enviando la solicitud…";
    try {
      const { status } = await client.call("pair", { label: navigator.platform || "navegador" });
      if (status === "approved") return connect(client, worker);
      $("waiting-note").textContent =
        status === "pending"
          ? "Solicitud recibida. Pida al propietario del worker que apruebe la clave de arriba y pulse «Preguntar de nuevo»."
          : "El worker rechazó la solicitud.";
    } catch {
      $("waiting-note").textContent = "Sin respuesta. El worker puede estar apagado o en otros relays.";
    }
  };
  client.lastStatus().then((status) => {
    if (!status || !$("app").hidden) return;
    const seconds = Math.round((Date.now() - status.at) / 1000);
    if (seconds < 300) setStatus(`El worker estuvo en línea hace ${seconds} s, pero no ha respondido a este navegador.`);
  });
}

// ------------------------------------------------------------------ the app

let client, info, fw; // fw: lookup tables built from the library's framework
const can = (method) => info.methods.includes(method);
const label = (table, id) => fw[table]?.get(id)?.label ?? id ?? "—";
const tone = (cls) => fw.conflict_classes?.get(cls)?.tone ?? "none";

function buildFramework(framework) {
  const map = (list) => new Map((list ?? []).map((x) => [x.id, x]));
  const f = framework ?? {};
  return {
    raw: f,
    rubric: f.rubric ?? [],
    rubric_map: map(f.rubric),
    evidence_classes: map(f.evidence_classes),
    conflict_classes: map(f.conflict_classes),
    conflict_list: (f.conflict_classes ?? []).filter((c) => c.id !== "none"),
    error_codes: map(f.error_codes),
    argument_validity: map(f.argument_validity),
    bands: map(f.bands),
    states: map(f.states),
    decisions: f.decisions ?? [
      { id: "agree", label: "de acuerdo" }, { id: "disagree", label: "en desacuerdo" }, { id: "revise", label: "revisar" },
      { id: "defer", label: "diferir" }, { id: "request_more_review", label: "pedir más revisión" },
    ],
  };
}

function startApp(c, i) {
  client = c;
  info = i;
  fw = buildFramework(info.framework);
  show("app");
  $("title").textContent = info.library?.name ?? info.name;
  $("subtitle").textContent = fw.raw.name ?? "Análisis bibliográfico de alineación teológica";
  $("whoami").textContent = `Conectado como ${ROLE_ES[info.role] ?? info.role}${info.label ? ` (${info.label})` : ""}`;
  setStatus("Conectado.");
  const notice = [fw.raw.disclaimer, info.library?.notice].filter(Boolean).join(" ");
  $("notice").hidden = !notice;
  $("notice").textContent = notice;
  window.onhashchange = route;
  route();
}

function route() {
  const m = location.hash.match(/^#\/libro\/([A-Za-z0-9_-]{1,64})$/);
  const view = $("view");
  view.replaceChildren();
  if (!info.library) {
    view.append(h("p", {}, "Este worker aún no tiene una biblioteca cargada. El propietario debe importar un paquete de biblioteca."));
    return;
  }
  if (m) renderBook(view, m[1]);
  else renderLibrary(view);
  window.scrollTo(0, 0);
}

async function call(method, params) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await client.call(method, params);
    } catch (err) {
      // The worker allows a fixed number of requests per minute; wait for the next window instead of failing.
      if (err.code === "rate_limited" && attempt < 8) {
        setStatus("El worker pidió una pausa; reintentando en unos segundos…");
        await new Promise((r) => setTimeout(r, 8000));
        continue;
      }
      setStatus(errText(err));
      throw err;
    }
  }
}

// ------------------------------------------------------------------ library list

const listState = { q: "", relevance: "", conflict: "", sort: "relevance", only: false };

function conflictBadges(conflicts) {
  return fw.conflict_list
    .filter((c) => conflicts?.[c.id])
    .map((c) => h("span", { class: `badge tone-${c.tone}`, title: c.label }, String(conflicts[c.id])));
}

async function renderLibrary(view) {
  const kpis = h("div", { class: "kpis" });
  const filters = h("div", { class: "filters noprint" });
  const body = h("tbody");
  const more = h("button", { class: "secondary", hidden: true }, "Cargar más");
  view.append(
    kpis,
    filters,
    h("table", {}, h("thead", {}, h("tr", {}, ...["Título", "Autor(es)", "Año", "Estado", "Afirm.", "Conflictos", "Puntaje", "Relevancia", "Decisiones"].map((t) => h("th", {}, t)))), body),
    h("p", { class: "noprint" }, more),
    h("p", { class: "small muted" }, "Conflictos: ", ...fw.conflict_list.map((c) => [h("span", { class: `badge tone-${c.tone}` }, "n"), ` ${c.label}  `])),
  );

  call("library.summary").then((s) => {
    const k = (n, t) => h("div", { class: "kpi" }, h("b", {}, String(n)), t);
    kpis.replaceChildren(
      k(s.sources, "fuentes"), k(s.reports, "con informe"), k(s.pending, "pendientes"), k(s.claims, "afirmaciones"),
      ...fw.conflict_list.map((c) => k(s.conflicts[c.id] ?? 0, c.label.toLowerCase())),
      k(s.reviewed_books, "libros con decisiones"),
    );
  }).catch(() => {});

  const search = h("input", { type: "search", placeholder: "Buscar título, autor o id…", value: listState.q });
  const sel = (key, options) => {
    const s = h("select", {}, ...options.map(([v, t]) => h("option", { value: v }, t)));
    s.value = listState[key];
    s.onchange = () => ((listState[key] = s.value), load(true));
    return s;
  };
  const relevance = sel("relevance", [["", "toda relevancia"], ...[...fw.bands.values()].map((b) => [b.id, `relevancia ${b.label}`])]);
  const conflict = sel("conflict", [["", "todo conflicto"], ...fw.conflict_list.map((c) => [c.id, `con ${c.label.toLowerCase()}`])]);
  const sort = sel("sort", [["relevance", "ordenar por relevancia"], ["score", "por puntaje"], ["conflicts", "por contradicciones"], ["title", "por título"]]);
  const only = h("input", { type: "checkbox" });
  only.checked = listState.only;
  only.onchange = () => ((listState.only = only.checked), load(true));
  let timer;
  search.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ((listState.q = search.value), load(true)), 300);
  };
  filters.append(search, relevance, conflict, sort, h("label", {}, only, " solo con informe"));

  let next = 0;
  async function load(reset) {
    if (reset) ((next = 0), body.replaceChildren());
    more.disabled = true;
    const p = { offset: next, sort: listState.sort };
    if (listState.q) p.q = listState.q;
    if (listState.relevance) p.relevance = listState.relevance;
    if (listState.conflict) p.conflict = listState.conflict;
    if (listState.only) p.only_reports = true;
    try {
      const res = await call("library.list", p);
      for (const s of res.items) {
        const tr = h(
          "tr",
          { class: s.has_report ? "row" : "", onclick: s.has_report ? () => (location.hash = `#/libro/${s.id}`) : null },
          h("td", {}, s.has_report ? h("a", { href: `#/libro/${s.id}` }, s.title ?? s.id) : s.title ?? s.id,
            s.original_title ? h("div", { class: "muted small" }, `Original: ${s.original_title}`) : null),
          h("td", {}, (s.authors ?? []).join(", ")),
          h("td", {}, s.year ?? ""),
          h("td", {}, label("states", s.state), s.group ? h("div", { class: "muted small" }, `${s.group.id} · ${s.group.role === "primary" ? "principal" : "secundaria"}`) : null),
          h("td", {}, s.claims || ""),
          h("td", {}, ...conflictBadges(s.conflicts)),
          h("td", {}, s.has_report ? (s.score === null || s.score === undefined ? "incompleto" : Math.round(s.score)) : h("span", { class: "muted" }, "pendiente")),
          h("td", {}, s.relevance ? label("bands", s.relevance) : "—"),
          h("td", {}, s.decisions || ""),
        );
        body.append(tr);
      }
      next = res.next;
      more.hidden = res.next === null;
      setStatus(`${body.children.length} de ${res.total} fuentes.`);
    } catch {
      /* status already says why */
    }
    more.disabled = false;
  }
  more.onclick = () => load(false);
  load(true);
}

// ------------------------------------------------------------------ book page

function verses(list) {
  return h("blockquote", {}, ...(list ?? []).map((v) => h("span", { class: v.in_range ? "" : "ctx" }, h("sup", {}, v.n), v.text, " ")));
}

function where(loc) {
  if (!loc) return "";
  if (loc.printed_page) return `p. ${loc.printed_page}`;
  if (loc.pdf_page) return `pág. PDF ${loc.pdf_page}`;
  return loc.epub_location ? String(loc.epub_location) : "";
}

const list = (items) => (items?.length ? h("ul", {}, ...items.map((x) => h("li", {}, x))) : h("p", { class: "muted" }, "—"));

async function renderBook(view, id) {
  view.append(h("p", { class: "muted" }, "Cargando el informe…"));
  let book, reviews;
  try {
    [book, reviews] = await Promise.all([call("book.get", { id }), call("review.list", { book: id })]);
  } catch {
    view.replaceChildren(h("p", {}, "No se pudo cargar este informe. ", h("a", { href: "#/" }, "Volver a la biblioteca")));
    return;
  }
  setStatus("Informe cargado.");
  const decisionsFor = (type, tid) => reviews.decisions.filter((d) => d.target_type === type && d.target_id === tid);
  const s = book.source ?? {};
  const r = book.report ?? {};
  const score = book.score === null || book.score === undefined
    ? "incompleto (falta evidencia en una dimensión central)"
    : `${book.score.toFixed(1)} / 100${book.rated_weight ? ` (peso evaluado ${Math.round(book.rated_weight)} %)` : ""} — borrador, sin nivel`;
  const conflictsBox = h("div", {}, h("p", { class: "muted" }, "Cargando conflictos…"));
  const claimsBody = h("tbody");

  view.replaceChildren(
    h("h2", {}, s.title ?? id),
    s.original_title ? h("p", { class: "muted small" }, `Título original: ${s.original_title}${s.title_source ? ` (${s.title_source})` : ""}`) : null,
    h("p", { class: "muted" }, [(s.authors ?? []).join(", "), s.year, book.publisher, id, label("states", s.state)].filter(Boolean).join(" · ")),
    h("div", { class: "grid2" },
      h("div", { class: "card" }, h("h3", {}, "Resumen"), h("p", {}, r.summary ?? ""), h("h3", {}, "Tesis"), h("p", {}, r.thesis ?? ""),
        r.method ? [h("h3", {}, "Método"), h("p", { class: "small" }, r.method)] : null),
      h("div", { class: "card" }, h("h3", {}, "Puntaje (borrador)"), h("p", {}, h("b", {}, score)),
        h("p", {}, "Relevancia: ", h("b", {}, label("bands", book.relevance)), " · Profundidad: ", h("b", {}, label("bands", book.depth))),
        r.proposed_use ? [h("h3", {}, "Uso propuesto"), h("p", { class: "small" }, r.proposed_use)] : null,
        r.conditions ? h("p", { class: "small muted" }, r.conditions) : null),
    ),
    h("h2", {}, `Conflictos teológicos (${book.counts.conflicts})`),
    conflictsBox,
    h("h2", {}, "Advertencias críticas"), list(r.critical_warnings),
    h("div", { class: "grid2" },
      h("div", {}, h("h2", {}, "Contribuciones"), list(r.contributions), h("h2", {}, "Fortalezas"), list(r.strengths)),
      h("div", {}, h("h2", {}, "Debilidades"), list(r.weaknesses), h("h2", {}, "Limitaciones"), list(r.limitations))),
    h("h2", {}, `Rúbrica (${book.policy_version ?? "borrador"})`),
    h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Dimensión"), h("th", {}, "0–4"), h("th", {}, "Evidencia"))),
      h("tbody", {}, ...(book.rubric ?? []).map((d) => {
        const meta = fw.rubric_map.get(d.id);
        return h("tr", {}, h("td", {}, meta?.label ?? d.id, meta?.weight ? h("span", { class: "muted small" }, ` (${meta.weight} %)`) : null),
          h("td", {}, h("b", {}, d.rating === null || d.rating === undefined ? "sin evidencia" : String(d.rating))),
          h("td", { class: "small" }, d.positive ? `+ ${d.positive}` : "", d.positive && d.negative ? h("br") : null, d.negative ? `− ${d.negative}` : ""));
      }))),
    h("h2", {}, `Afirmaciones evaluadas (${book.counts.claims})`),
    h("table", {}, h("thead", {}, h("tr", {}, ...["#", "Afirmación (paráfrasis)", "Clase", "Argumento", "Conflicto", "Tratamiento"].map((t) => h("th", {}, t)))), claimsBody),
    h("h2", {}, "Decisión sobre el informe"),
    h("div", { class: "card" }, decisionBlock({ book: id, type: "book", targetId: id, hash: book.target_hash, existing: decisionsFor("book", id) })),
  );

  // Conflicts and claims arrive in pages; fetch them all in order.
  const fetchAll = async (method, onPage) => {
    let offset = 0;
    while (offset !== null) {
      const res = await call(method, { id, offset });
      onPage(res.items);
      offset = res.next;
    }
  };
  conflictsBox.replaceChildren();
  fetchAll("book.conflicts", (items) => {
    for (const k of items) conflictsBox.append(conflictCard(id, k, decisionsFor("claim", k.claim_id)));
  }).then(() => {
    if (!conflictsBox.children.length) conflictsBox.append(h("p", { class: "muted" }, "No se señalaron conflictos sustentados en las secciones revisadas."));
  }).catch(() => conflictsBox.append(h("p", {}, "No se pudieron cargar todos los conflictos.")));
  fetchAll("book.claims", (items) => {
    for (const c of items) {
      claimsBody.append(h("tr", {},
        h("td", { class: "small" }, c.id),
        h("td", { class: "small" }, c.statement, h("div", { class: "muted" }, [c.speaker, where(c.location)].filter(Boolean).join(" · "))),
        h("td", { class: "small" }, c.evidence_class ? label("evidence_classes", c.evidence_class) : "sin resolver"),
        h("td", { class: "small" }, label("argument_validity", c.argument_validity)),
        h("td", {}, h("span", { class: `badge tone-${tone(c.conflict_class)}` }, label("conflict_classes", c.conflict_class))),
        h("td", { class: "small" }, c.treatment ?? "")));
    }
  }).catch(() => {});
}

function conflictCard(bookId, k, existing) {
  const t = tone(k.class);
  const SEV = { critical: "crítico", material: "material", minor: "menor" };
  const ST = { confirmed: "confirmado", plausible: "plausible", rejected: "descartado", unresolved: "sin resolver" };
  const errs = (k.errors ?? []).map((e) => `${e.code} ${label("error_codes", e.code)} (${SEV[e.severity] ?? e.severity}, ${ST[e.status] ?? e.status})`).join(", ");
  return h("div", { class: `card conflict b-${t}` },
    h("div", {}, h("span", { class: `badge tone-${t}` }, label("conflict_classes", k.class)), " ",
      h("span", { class: "muted small" }, [k.claim_id, where(k.location), k.evidence_class ? label("evidence_classes", k.evidence_class) : null, errs].filter(Boolean).join(" · "))),
    h("h3", {}, "Lo que afirma el libro"), h("p", {}, k.statement),
    h("h3", {}, "Pasajes bíblicos"),
    ...(k.passages ?? []).map((p) => h("div", {},
      h("b", {}, p.ref), " ", h("span", { class: "muted small" }, `(${{ contradicts: "contradice", challenges: "desafía", qualifies: "matiza" }[p.relation] ?? p.relation})`),
      verses(p.verses), h("div", { class: "small" }, p.explanation))),
    k.status_note ? h("p", { class: "small muted" }, k.status_note) : null,
    decisionBlock({ book: bookId, type: "claim", targetId: k.claim_id, hash: k.target_hash, existing }),
  );
}

/** Existing decisions (everyone's latest) and, if the role allows, a form to record one. */
function decisionBlock({ book, type, targetId, hash, existing }) {
  const box = h("div", {});
  const decLabel = (id) => fw.decisions.find((d) => d.id === id)?.label ?? id;
  const shown = h("div", {});
  const renderExisting = (list) =>
    shown.replaceChildren(...list.map((d) => h("div", { class: "decision" },
      h("b", {}, decLabel(d.decision)), ` — ${d.reviewer.label || hexToNpub(d.reviewer.pubkey).slice(0, 16) + "…"} (${ROLE_ES[d.reviewer.role] ?? d.reviewer.role}${d.final ? ", final" : ""})`,
      d.mine ? " · usted" : "", d.stale ? h("span", { class: "stale" }, " · desactualizada: el informe cambió") : null,
      d.comment ? h("div", { class: "muted" }, d.comment) : null, h("span", { class: "muted small" }, ` ${new Date(d.at).toLocaleString("es")}`))));
  renderExisting(existing);
  box.append(shown);
  if (!can("review.submit") || !hash) return box;
  const select = h("select", {}, h("option", { value: "" }, "— su decisión —"), ...fw.decisions.map((d) => h("option", { value: d.id }, d.label)));
  const comment = h("textarea", { placeholder: "Comentario (obligatorio si no está de acuerdo o pide revisar)", maxlength: "2000" });
  const save = h("button", {}, "Guardar");
  const note = h("span", { class: "small" });
  save.onclick = async () => {
    if (!select.value) return (note.textContent = "Elija una decisión.");
    save.disabled = true;
    note.textContent = "Guardando…";
    try {
      const rec = await client.call("review.submit", { book, target_type: type, target_id: targetId, target_hash: hash, decision: select.value, comment: comment.value });
      note.textContent = "Guardada.";
      existing = [...existing.filter((d) => !d.mine), { ...rec, mine: true, stale: false }];
      renderExisting(existing);
      select.value = "";
      comment.value = "";
    } catch (err) {
      note.textContent = errText(err);
    }
    save.disabled = false;
  };
  box.append(h("div", { class: "decide noprint" }, h("label", {}, select), comment, save, note));
  return box;
}

// ------------------------------------------------------------------ start

async function main() {
  const invite = takePairingLink();
  const worker = loadWorker();

  $("forget").onclick = () => {
    if (!confirm("¿Olvidar este worker? Este navegador conserva su clave.")) return;
    localStorage.removeItem(WORKER_KEY);
    location.reload();
  };
  $("setup-form").onsubmit = (e) => {
    e.preventDefault();
    const pubkey = npubToHex($("setup-npub").value);
    if (!pubkey) return setStatus("Esa no es una npub válida.");
    const relays = $("setup-relays").value.split(/\s+/).map(normalizeRelayUrl).filter((r) => r && (isLocal || r.startsWith("wss://")));
    localStorage.setItem(WORKER_KEY, JSON.stringify({ pubkey, relays: relays.length ? relays : DEFAULT_RELAYS }));
    location.reload();
  };

  if (!worker) {
    show("setup");
    return setStatus("Sin conexión a un worker.");
  }

  const sk = await loadOrCreateSecretKey();
  const c = new WorkerClient({ sk, workerPubkey: worker.pubkey, relays: worker.relays });
  c.start();
  let note = "";
  if (invite) {
    setStatus("Canjeando la invitación…");
    const res = await c.call("pair", { invite, label: navigator.platform || "navegador" }).catch(() => null);
    if (res?.status === "denied") {
      note = "Esta invitación ya se usó o caducó. Pida un enlace nuevo al propietario del worker, o solicite acceso abajo.";
    }
  }
  await connect(c, worker, note);
}

main().catch((err) => {
  console.error(err);
  setStatus("Algo falló al iniciar. Vea la consola del navegador.");
});
