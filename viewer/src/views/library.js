// Biblioteca: a list, a search box and three tabs. No table, no filters, no scores.
// Books of lower relevance and books not yet analysed are gathered at the end, folded.
//
// Requests: one page of `library.list` per screenful. What was already fetched for a tab, a search or an order
// is kept while the page is open, so going back to a tab costs nothing; it is forgotten when a decision is saved.

import { totalObservations } from "../copy.js";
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
  const decides = app.role !== "reader";
  const state = (app.libraryState ??= { tab: decides ? "pending" : "all", q: "", sort: "next" });
  const cache = (app.libraryCache ??= new Map());
  app.lastList = flagged ? `#/biblioteca/${flagSlug}` : "#/biblioteca";

  const heading = h("h1", {}, flagged ? flagged.title : "Biblioteca");
  const list = h("ul", { class: "books" });
  const lower = h("ul", { class: "books" });
  const unanalysed = h("ul", { class: "books" });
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
  const hideFlag = flagged?.flag === "contradiction";
  const hideState = () => (flagged ? null : decides ? state.tab : "reader");

  function place(row) {
    const target = !folds() ? list : !row.has_report ? unanalysed : row.relevance === "low" ? lower : list;
    target.append(bookRow(app, row, { hideFlag, hideState: hideState(), showScore: state.sort === "score" }));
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
