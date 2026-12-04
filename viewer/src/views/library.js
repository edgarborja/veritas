// Biblioteca: a grid of book cards, a search box and three tabs. No table, no filters, no scores.
// Each card: the cover (or a plain tile), title, author, and a few indicators drawn as small bars and dots.
// Books of lower relevance and books not yet analysed are gathered at the end, folded.
//
// Requests: one page of `library.list` per screenful. What was already fetched for a tab, a search or an order
// is kept while the page is open, so going back to a tab costs nothing; it is forgotten when a decision is saved.

import { totalObservations } from "../copy.js";
import { coverStore } from "../covers.js";
import { append, clear, dotted, h, icon, n, titleLang } from "../dom.js";
import { announce, emptyState, markNav, problem, skeleton } from "../shell.js";

const FLAGS = {
  contradicciones: { flag: "contradiction", title: "Libros donde la IA señaló una posible contradicción", empty: "No queda ningún libro por revisar con una posible contradicción." },
  desactualizadas: { flag: "stale", title: "Decisiones suyas que necesitan revisarse", empty: "No hay informes que hayan cambiado después de sus decisiones." },
  atencion: { flag: "attention", title: "Esperan su decisión final", empty: "Nada espera su decisión final." },
};
const TABS = [["pending", "Por revisar"], ["done", "Revisados"], ["all", "Todos"]];
const EMPTY = {
  pending: ["No le queda ningún libro por revisar.", "Gracias por su trabajo."],
  done: ["Todavía no ha terminado ningún libro.", "Cuando termine uno, aparecerá aquí."],
  all: ["Esta biblioteca no tiene libros todavía.", ""],
};

export function library(app, view, flagSlug) {
  markNav("library");
  view.el.className = "page wide";
  const flagged = FLAGS[flagSlug];
  app.covers ??= coverStore(app);
  const decides = app.role !== "reader";
  const state = (app.libraryState ??= { tab: decides ? "pending" : "all", q: "", sort: "next" });
  const cache = (app.libraryCache ??= new Map());
  app.lastList = flagged ? `#/biblioteca/${flagSlug}` : "#/biblioteca";

  const heading = h("h1", {}, flagged ? flagged.title : "Biblioteca");
  const list = h("ul", { class: "cards" });
  const lower = h("ul", { class: "cards" });
  const unanalysed = h("ul", { class: "cards" });
  const fold = (ul) => h("details", { class: "fold", hidden: true }, h("summary", {}, h("span", {}), icon("down", 20)), ul);
  const lowerBox = fold(lower);
  const unanalysedBox = fold(unanalysed);
  const status = h("div", { class: "list-status" });
  const sentinel = h("div", { class: "sentinel", "aria-hidden": "true" });
  const sortBtn = h("button", { class: "link sort", type: "button" });
  // Said aloud after every search or change of tab: how many books the list has.
  const count = h("span", { class: "list-count", role: "status" });

  const keyNow = () => (flagged ? `flag:${flagged.flag}` : `${decides ? state.tab : "all"}|${state.q}|${state.sort}`);
  let key = keyNow();
  let busy = false;
  let barren = 0; // pages in a row that added nothing to the visible list (everything went to a folded group)

  const folds = () => !flagged && !state.q && state.tab !== "done" && state.sort === "next";
  const hideState = () => (flagged ? null : decides ? state.tab : "reader");

  function place(row) {
    const target = !folds() ? list : !row.has_report ? unanalysed : row.relevance === "low" ? lower : list;
    target.append(bookCard(app, row, { hideState: hideState(), showScore: state.sort === "score", watch: coverWatch }));
    return target === list;
  }
  function paintFolds() {
    lowerBox.hidden = !lower.children.length;
    unanalysedBox.hidden = !unanalysed.children.length;
    clear(lowerBox.firstChild.firstChild, "Libros de menor relevancia para el tema, según el análisis ", h("span", { class: "fold-count" }, `(${lower.children.length})`));
    clear(unanalysedBox.firstChild.firstChild, "Sin analizar todavía ", h("span", { class: "fold-count" }, `(${unanalysed.children.length})`));
  }
  function paintStatus(entry) {
    const total = entry.total ?? entry.rows.length;
    count.textContent = entry.next === null && !entry.rows.length ? "" : n(total, "libro", "libros");
    if (entry.next !== null) {
      // Do not keep fetching pages just to fill folded groups: after two such pages, wait to be asked.
      if (barren >= 2) clear(status, h("button", { class: "btn", type: "button", onclick: () => ((barren = 0), loadPage()) }, "Cargar más libros"));
      else clear(status, h("p", { class: "wait-note", role: "status" }, "Cargando más libros…"));
    } else if (!entry.rows.length) {
      const [title, body] = state.q ? [`Ningún libro coincide con «${state.q}».`, "Pruebe con otra palabra del título o con el apellido del autor."] : flagged ? [flagged.empty, ""] : EMPTY[state.tab];
      clear(status, emptyState(title, body));
      count.textContent = state.q ? `Ningún libro coincide con «${state.q}».` : "";
    } else clear(status);
  }

  /** Show the list for the current tab, search and order: from what we already have, or by asking for it. */
  function show() {
    key = keyNow();
    busy = false;
    barren = 0;
    clear(list);
    clear(lower);
    clear(unanalysed);
    const entry = cache.get(key);
    if (!entry) {
      paintFolds();
      count.textContent = "";
      clear(status, skeleton("rows"));
      return loadPage();
    }
    for (const row of entry.rows) place(row);
    paintFolds();
    paintStatus(entry);
    more();
  }

  /** Keep going while the end of the list is still on screen. */
  const more = () => {
    const entry = cache.get(key);
    if (entry && entry.next !== null && barren < 2 && sentinel.getBoundingClientRect().top < window.innerHeight + 300) loadPage();
  };

  async function loadPage() {
    const mine = key;
    const entry = cache.get(mine) ?? { rows: [], next: 0, total: null };
    if (busy || entry.next === null) return;
    busy = true;
    const current = () => view.alive && mine === key;
    const params = { offset: entry.next, sort: state.sort };
    if (flagged) params.flag = flagged.flag;
    else if (decides) params.tab = state.tab;
    if (state.q && !flagged) params.q = state.q;
    try {
      const res = await app.api.call("library.list", params, {
        alive: current, // a search or tab the person already left stops waiting and retrying
        onPause: () => current() && clear(status, h("p", { class: "wait-note", role: "status" }, "Un momento…")),
      });
      const items = res.items ?? [];
      entry.rows.push(...items);
      entry.next = res.next !== null && res.next !== undefined && res.next > params.offset ? res.next : null;
      entry.total = res.total ?? null;
      cache.set(mine, entry);
      if (!current()) return;
      busy = false;
      const grew = items.map(place).some(Boolean);
      barren = grew ? 0 : barren + 1;
      paintFolds();
      paintStatus(entry);
      more();
    } catch (err) {
      if (!current() || err?.code === "cancelled") return;
      busy = false;
      const box = problem(app, err, { retry: () => (clear(status, h("p", { class: "wait-note", role: "status" }, "Cargando más libros…")), loadPage()), home: false });
      clear(status, box);
    }
  }

  const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { rootMargin: "300px" });
  observer.observe(sentinel);
  // Covers are asked for when their card is about to come into view, and not at all for cards the reader never reaches.
  const coverWatch = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) (coverWatch.unobserve(e.target), e.target.__cover?.());
  }, { rootMargin: "200px" });

  // ---- controls
  const search = h("input", { type: "search", id: "q", placeholder: "Buscar por título o autor", value: state.q, autocomplete: "off", "aria-label": "Buscar por título o autor" });
  let typing;
  search.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => {
      const q = search.value.trim();
      if (q === state.q) return;
      state.q = q;
      show();
    }, 400);
  });
  view.onLeave(() => {
    observer.disconnect();
    coverWatch.disconnect();
    clearTimeout(typing);
  });
  const order = h("span", { class: "list-order" });
  const paintSub = () => {
    sortBtn.textContent = state.sort === "next" ? "Ordenar por título" : "Volver al orden recomendado";
    order.textContent = state.sort === "score" ? "Por valoración orientativa de la IA (borrador), de mayor a menor." : state.sort === "next" && decides && state.tab !== "done" ? "Lo más urgente, primero." : "";
  };
  const tabs = h(
    "div",
    { class: "tabs", role: "group", "aria-label": "Mostrar" },
    TABS.map(([id, text]) =>
      h("button", { type: "button", "aria-pressed": String(state.tab === id), "data-tab": id, onclick: (e) => {
        if (state.tab === id) return;
        state.tab = id;
        for (const b of tabs.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
        paintSub();
        show();
      } }, text),
    ),
  );
  sortBtn.onclick = () => {
    state.sort = state.sort === "next" ? "title" : "next";
    paintSub();
    show();
  };
  paintSub();

  append(
    view.el,
    flagged ? h("a", { class: "back", href: "#/" }, icon("back", 18), "Inicio") : null,
    heading,
    flagged ? null : h("div", { class: "list-tools" }, h("div", { class: "search" }, icon("search", 18), search), decides ? tabs : null),
    h("div", { class: "list-sub" }, h("span", { class: "list-about" }, count, flagged ? null : order), flagged ? null : sortBtn),
    legend(),
    list,
    status,
    sentinel,
    lowerBox,
    unanalysedBox,
  );
  announce(flagged ? flagged.title : "Biblioteca", heading);
  show();
}

/**
 * One book: title; a neutral line with what the AI flagged (if anything), author and year; and my state,
 * shown only when it adds something to the tab being looked at.
 */
export function bookRow(app, row, { hideFlag = false, hideState = null, showScore = false } = {}) {
  const [state, cls] = stateOf(row, { hideState, showScore });
  const contradictions = row.conflicts?.contradiction ?? 0;
  const flag = contradictions > 0 && !hideFlag ? h("span", { class: "flag" }, h("span", { class: "type-dot tone-red", "aria-hidden": "true" }), app.vocab.classCounts({ contradiction: contradictions })[0]) : null;
  const about = dotted((row.authors ?? []).join(", "), row.year, row.group?.role === "secondary" ? "otra edición" : null);
  const inner = [
    h(
      "span",
      { class: "book-main" },
      h("span", { class: "book-title", lang: titleLang(row) }, row.title ?? "Sin título"),
      h("span", { class: "book-about" }, flag, flag && about ? h("span", { class: "sep", "aria-hidden": "true" }, " · ") : null, about),
    ),
    state ? h("span", { class: `book-state ${cls}` }, cls === "done" ? icon("check", 16) : cls === "changed" ? icon("refresh", 16) : null, state) : null,
  ];
  return h("li", {}, row.has_report ? h("a", { class: "book", href: `#/libro/${row.id}` }, inner) : h("div", { class: "book off" }, inner));
}

/** My state for a book, as words and a class: what the row or card says about my review of it. */
function stateOf(row, { hideState = null, showScore = false } = {}) {
  const m = row.mine;
  const total = m?.observations ?? totalObservations(row.conflicts);
  let state = null, cls = "";
  if (!row.has_report) [state, cls] = ["Sin analizar", "muted"];
  else if (hideState === "reader" || !m) state = total ? n(total, "observación", "observaciones") : "Sin observaciones";
  else if (m.stale > 0 || m.report_stale) [state, cls] = ["Hay cambios que revisar", "changed"];
  else if (m.status === "in_progress") [state, cls] = [total ? dotted(`En curso · ${m.decided} de ${total}`, m.deferred ? `${m.deferred} para después` : null) : "En curso", "going"];
  else if (m.status === "done") [state, cls] = hideState === "done" ? [null, ""] : ["Revisado", "done"];
  else state = hideState === "pending" ? null : "Por revisar";
  // Only the owner receives the number, and only sees it where they asked for it. It is the AI's draft, not a verdict.
  if (showScore && row.has_report) [state, cls] = [typeof row.score === "number" ? `${Math.round(row.score)} de 100 · borrador` : "Sin valoración", "score"];
  return [state, cls];
}

// ---------------------------------------------------------------- cards

// Biblical support of the book's evaluated claims, in four plain groups (T-classes, see the framework).
const SUPPORT = [
  { id: "clear", ids: ["T1", "T2"], label: "claro", long: "dicho o desprendido claramente de la Escritura" },
  { id: "reasonable", ids: ["T3"], label: "inferencia razonable", long: "inferencia razonable" },
  { id: "disputed", ids: ["T4"], label: "en disputa", long: "interpretación en disputa" },
  { id: "weak", ids: ["T5", "T6"], label: "débil", long: "especulativo o incompatible con el texto" },
  { id: "open", ids: ["unresolved"], label: "sin clasificar", long: "sin clasificar" },
];
const STRENGTH = [
  { id: "sound", ids: ["sound"], label: "sólido", long: "argumento sólido" },
  { id: "qualified", ids: ["sound_with_qualifications"], label: "con matices", long: "sólido con matices" },
  { id: "defective", ids: ["defective"], label: "defectuoso", long: "argumento defectuoso" },
  { id: "open", ids: ["indeterminate", "unknown"], label: "sin determinar", long: "no se pudo determinar" },
];
const OBS = [
  ["contradiction", "contradicción", "contradicciones"],
  ["tension", "tensión", "tensiones"],
  ["disputed", "en disputa", "en disputa"],
  ["insufficient_support", "poco respaldo", "poco respaldo"],
];
const RELEVANCE = { very_high: 4, high: 3, moderate: 2, low: 1 };
const pct = (x, total) => (total ? Math.round((100 * x) / total) : 0);

/** A thin bar split by group, with a one-line reading under it. Nothing when there is nothing to count. */
function meter(title, counts, groups, lead, leadLabel) {
  const parts = groups.map((g) => ({ ...g, n: g.ids.reduce((a, id) => a + (counts?.[id] ?? 0), 0) })).filter((g) => g.n);
  const total = parts.reduce((a, g) => a + g.n, 0);
  if (!total) return null;
  const said = parts.map((g) => `${pct(g.n, total)} % ${g.long}`).join("; ");
  const led = parts.filter((g) => lead.includes(g.id)).reduce((a, g) => a + g.n, 0);
  return h(
    "div",
    { class: "gauge" },
    h("div", { class: "gauge-head" }, h("span", { class: "gauge-title" }, title), h("span", { class: "gauge-lead" }, led ? `${pct(led, total)} % ${leadLabel}` : "")),
    h("div", { class: "gauge-bar", role: "img", "aria-label": `${title}: ${said}.`, title: said }, parts.map((g) => {
      const seg = h("span", { class: `seg seg-${g.id}` });
      seg.style.flexGrow = String(g.n); // through the CSSOM: the page's CSP refuses style attributes
      return seg;
    })),
  );
}

/** What the colours of the card bars mean, said once above the grid. */
function legend() {
  const key = (cls, text) => h("li", {}, h("span", { class: `swatch-sm seg-${cls}`, "aria-hidden": "true" }), text);
  return h(
    "details",
    { class: "card-legend" },
    h("summary", {}, "Cómo leer las tarjetas"),
    h("p", {}, "Cada barra reparte las afirmaciones del libro que la IA evaluó (borrador, sin aprobar). «Respaldo bíblico»: cuánto se apoya cada afirmación en la Escritura. «Argumentos»: si el razonamiento del autor se sostiene."),
    h("ul", { class: "plain legend-keys" },
      key("clear", "claro · sólido"),
      key("reasonable", "inferencia razonable · sólido con matices"),
      key("disputed", "interpretación en disputa"),
      key("weak", "débil o incompatible · defectuoso"),
      key("open", "sin clasificar o sin determinar")),
    h("p", {}, "Los puntos de color cuentan las observaciones por tipo; los puntos azules de la carátula, la relevancia para el tema."),
  );
}

/** A plain tile in place of a missing cover: the title's initials on a colour chosen from the author's name. */
function tile(row) {
  const words = String(row.title ?? "").replace(/[«»"“”¿?¡!.,:;()]/g, " ").split(/\s+/).filter((w) => w.length > 2);
  const initials = (words.slice(0, 2).map((w) => w[0]).join("") || "·").toUpperCase();
  let hash = 0;
  for (const ch of (row.authors ?? []).join(",") || row.id) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return h("div", { class: `cover-tile tint-${hash % 6}`, "aria-hidden": "true" }, h("span", {}, initials));
}

/**
 * One book as a card: cover, title, author, and at a glance the claims' biblical support, the observations by type,
 * the book's relevance to the theme and my state. Every graphic has its numbers in words for screen readers.
 */
export function bookCard(app, row, { hideState = null, showScore = false, watch = null } = {}) {
  const g = row.glance;
  const [state, cls] = stateOf(row, { hideState, showScore });
  const about = dotted((row.authors ?? []).join(", "), row.year, row.group?.role === "secondary" ? "otra edición" : null);

  const cover = h("div", { class: "card-cover" }, tile(row));
  if (row.cover) {
    const fetchCover = () =>
      app.covers.get(row, () => cover.isConnected).then((url) => {
        if (!url) return;
        const img = h("img", { src: url, alt: "", decoding: "async" });
        img.onload = () => cover.classList.add("has-img");
        cover.prepend(img);
      });
    cover.__cover = fetchCover;
    if (watch) watch.observe(cover);
    else fetchCover();
  }
  const rel = RELEVANCE[row.relevance];
  if (rel)
    cover.append(
      h("span", { class: `badge relevance r${rel}`, title: `Relevancia para el tema: ${app.vocab.label("bands", row.relevance)}` },
        h("span", { class: "rel-dots", "aria-hidden": "true" }, [1, 2, 3, 4].map((i) => h("i", { class: i <= rel ? "on" : "" }))),
        h("span", {}, `Relevancia ${app.vocab.label("bands", row.relevance)}`)),
    );
  if (g?.full_reading) cover.append(h("span", { class: "badge full" }, "Libro completo"));

  const obs = OBS.filter(([id]) => row.conflicts?.[id]).map(([id, one, many]) =>
    h("li", { class: `chip tone-${app.vocab.tone(id)}` }, h("span", { class: "type-dot", "aria-hidden": "true" }), `${row.conflicts[id]} ${row.conflicts[id] === 1 ? one : many}`),
  );
  const body = h(
    "div",
    { class: "card-body" },
    h("span", { class: "card-title", lang: titleLang(row) }, row.title ?? "Sin título"),
    about ? h("span", { class: "card-about" }, about) : null,
    row.has_report && g
      ? [
          meter("Respaldo bíblico", g.evidence_classes, SUPPORT, ["clear"], "claro"),
          meter("Argumentos", g.argument_validity, STRENGTH, ["sound", "qualified"], "sólidos"),
          obs.length ? h("ul", { class: "chips", "aria-label": "Observaciones de la IA" }, obs) : h("p", { class: "chips-none" }, "Sin observaciones"),
        ]
      : null,
    state ? h("span", { class: `card-state book-state ${cls}` }, cls === "done" ? icon("check", 16) : cls === "changed" ? icon("refresh", 16) : null, state) : null,
  );
  const inner = [cover, body];
  const read = row.text_blocks && app.can("book.text")
    ? h("a", { class: "card-read", href: `#/libro/${row.id}/leer`, "aria-label": `Leer el libro: ${row.title ?? ""}` }, icon("book", 16), "Leer el libro")
    : null;
  return h("li", { class: `card${row.has_report ? "" : " off"}` }, row.has_report ? h("a", { class: "card-link", href: `#/libro/${row.id}` }, inner) : h("div", { class: "card-link off" }, inner), read);
}
