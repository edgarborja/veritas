// Panorama: the whole library at a glance, for the person responsible for it. A few large, plain indicators;
// the detail is one click away. Everything about «alineación» is the AI's draft and is labelled as such.

import { ROLE_CAN } from "../copy.js";
import { clear, dotted, fmtDate, h, icon, n } from "../dom.js";
import { announce, load, markNav, problem } from "../shell.js";
import { bookRow } from "./library.js";

const SORTS = [["name", "Nombre"], ["score", "Valoración más baja"], ["contradictions", "Contradicciones"], ["pending", "Sin revisar"]];

export function overview(app, view) {
  markNav("overview");
  app.lastList = "#/panorama";
  view.el.className = "page wide overview";
  const box = h("div", {});
  view.el.append(box);
  load(app, view, box, { kind: "page", task: (opts) => app.api.call("library.overview", {}, opts), render: (o) => render(app, view, box, o) });
}

function render(app, view, box, o) {
  const heading = h("h1", {}, "Panorama");
  clear(
    box,
    heading,
    h("p", { class: "overview-sub" }, dotted(n(o.sources ?? 0, "libro", "libros"), `${o.reports ?? 0} con informe`, o.unanalyzed ? `${o.unanalyzed} sin analizar` : null)),
    h("div", { class: "overview-grid" }, reviewCard(app, o), alignmentCard(app, o)),
    h("div", { class: "overview-grid" }, needsReview(o), editors(o)),
    authors(app, view),
  );
  announce("Panorama", heading);
}

const section = (title, id, ...content) => h("section", { class: "ov-card", "aria-labelledby": id }, h("h2", { id, class: "label" }, title), content);

// ------------------------------------------------------------------ editorial review

function reviewCard(app, o) {
  const r = o.review ?? {};
  const total = r.observations ?? 0;
  // [key, count, how it reads]. The bar only illustrates; every number is written in the legend.
  const parts = [
    ["untouched", r.untouched ?? 0, "sin revisar"],
    ["reviewed", r.reviewed ?? 0, (c) => (c === 1 ? "revisada, con acuerdo entre editores" : "revisadas, con acuerdo entre editores")],
    ["disputed", r.disputed ?? 0, (c) => (c === 1 ? "en desacuerdo: espera su decisión" : "en desacuerdo: esperan su decisión")],
    ["final", r.final ?? 0, (c) => (c === 1 ? "decidida por usted" : "decididas por usted")],
  ];
  const bar = h("div", { class: "stack", "aria-hidden": "true" });
  for (const [key, count] of parts) {
    if (!count) continue;
    const seg = h("span", { class: `stack-seg ${key}` });
    seg.style.flexGrow = String(count);
    bar.append(seg);
  }
  return section(
    "Revisión editorial",
    "ov-review",
    h("p", { class: "big" }, h("strong", {}, String(total)), ` ${total === 1 ? "observación" : "observaciones"}`),
    total ? bar : null,
    h(
      "ul",
      { class: "stack-legend" },
      parts.map(([key, count, words]) =>
        h(
          "li",
          {},
          h("span", { class: `swatch ${key}`, "aria-hidden": "true" }),
          h("span", {}, h("strong", {}, String(count)), ` ${typeof words === "function" ? words(count) : words}`),
          key === "disputed" && count ? h("a", { class: "arrow-link", href: "#/biblioteca/atencion" }, o.awaiting_final_books ? `Ver ${n(o.awaiting_final_books, "libro", "libros")}` : "Ver", icon("next", 16)) : null,
        ),
      ),
    ),
    h("p", { class: "quiet-note" }, `Decisión final sobre el informe en ${r.reports_final ?? 0} de ${o.reports ?? 0} libros.`),
  );
}

// ------------------------------------------------------------------ alignment (the AI's draft score)

function alignmentCard(app, o) {
  const a = o.alignment ?? {};
  const bands = [...(a.bands ?? [])].sort((x, y) => y.from - x.from);
  const max = Math.max(1, ...bands.map((b) => b.count));
  const named = app.vocab.raw?.score_bands; // optional labels from the library's framework: [{ from, label }]
  const name = (b) => {
    const label = Array.isArray(named) ? named.find((x) => x && x.from === b.from)?.label : null;
    const range = b.to > 100 ? `${b.from} a 100` : b.from === 0 ? `menos de ${b.to}` : `${b.from} a ${b.to - 1}`;
    return label ? `${label} (${range})` : range;
  };
  return section(
    "Alineación con la Biblia",
    "ov-align",
    h("p", { class: "ai-note" }, h("span", { class: "ai-tag" }, "IA · borrador"), "Valoración orientativa que la IA dio a cada libro a partir de una muestra. No es un veredicto."),
    h("p", { class: "big" }, a.median === null || a.median === undefined ? "Sin valoraciones todavía" : ["Mediana: ", h("strong", {}, String(Math.round(a.median))), " de 100"]),
    h(
      "ul",
      { class: "bands" },
      bands.map((b) => {
        const fill = h("span", { class: "band-fill" });
        fill.style.width = `${Math.round((b.count / max) * 100)}%`;
        return h("li", {}, h("span", { class: "band-name" }, name(b)), h("span", { class: "band-track", "aria-hidden": "true" }, fill), h("span", { class: "band-count" }, n(b.count, "libro", "libros")));
      }),
    ),
    a.unscored ? h("p", { class: "quiet-note" }, `${n(a.unscored, "libro", "libros")} sin valoración.`) : null,
    h("p", {}, h("a", { class: "arrow-link", href: "#/biblioteca", onclick: () => (app.libraryState = { tab: "all", q: "", sort: "score" }) }, "Ver la biblioteca ordenada por valoración", icon("next", 16))),
  );
}

// ------------------------------------------------------------------ where editors are needed, and who they are

function needsReview(o) {
  const list = (o.needs_review ?? []).slice(0, 8);
  return section(
    "Dónde hacen falta editores",
    "ov-needs",
    list.length
      ? h(
          "ul",
          { class: "ov-list" },
          list.map((b) =>
            h(
              "li",
              {},
              h(
                "a",
                { class: "ov-row", href: `#/libro/${b.id}` },
                h("span", { class: "ov-row-title" }, b.title ?? "Sin título"),
                h("span", { class: "ov-row-about" }, dotted(b.contradictions ? (b.contradictions === 1 ? "1 posible contradicción" : `${b.contradictions} posibles contradicciones`) : null, `${b.untouched} de ${b.observations} sin revisar`, b.disputed ? `${b.disputed} en desacuerdo` : null)),
              ),
            ),
          ),
        )
      : h("p", { class: "quiet-note" }, "Todas las observaciones tienen ya la revisión de algún editor."),
  );
}

function editors(o) {
  const list = o.editors ?? [];
  return section(
    "Editores",
    "ov-editors",
    list.length
      ? h(
          "ul",
          { class: "ov-list" },
          list.map((e) =>
            h(
              "li",
              { class: "ov-row" },
              h("span", { class: "ov-row-title" }, e.label || "Sin nombre", e.role && ROLE_CAN[e.role] && e.role !== "reviewer" ? h("span", { class: "ov-role" }, ` · ${ROLE_CAN[e.role]}`) : null),
              h("span", { class: "ov-row-about" }, dotted(e.decided === 1 ? "1 observación decidida" : `${e.decided ?? 0} observaciones decididas`, e.last_at ? `última vez, el ${fmtDate(e.last_at)}` : null)),
            ),
          ),
        )
      : h("p", { class: "quiet-note" }, "Todavía no ha decidido nadie."),
  );
}

// ------------------------------------------------------------------ authors

function authors(app, view) {
  let sort = "name";
  let next = 0;
  let busy = false;
  let token = 0;
  const body = h("tbody", {});
  const status = h("div", { class: "list-status" });
  const count = h("span", { class: "list-count", role: "status" });
  const num = (v, cls = "") => h("td", { class: `num ${cls}`, }, v === null || v === undefined ? "—" : String(typeof v === "number" ? Math.round(v) : v));

  function row(a) {
    const detail = h("tr", { class: "author-books", hidden: true }, h("td", { colspan: "6" }));
    const cell = detail.firstChild;
    const btn = h("button", { class: "link author-name", type: "button", "aria-expanded": "false", onclick: async () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      detail.hidden = !open;
      if (!open || cell.childElementCount) return;
      clear(cell, h("p", { class: "wait-note", role: "status" }, "Cargando sus libros…"));
      try {
        // The library is searched by the author's name; only the books listed for this author are kept.
        const ids = new Set(a.book_ids ?? []);
        const found = [];
        await app.api.all("library.list", { q: a.name, tab: "all", sort: "title" }, (items) => found.push(...items.filter((r) => ids.has(r.id))), { alive: () => view.alive });
        clear(cell, found.length ? h("ul", { class: "books" }, found.map((r) => bookRow(app, r, { hideState: "all", showScore: true }))) : h("p", { class: "quiet-note" }, "No se encontraron sus libros."));
      } catch (err) {
        if (err?.code !== "cancelled") clear(cell, h("p", { class: "quiet-note", role: "status" }, "No se pudieron cargar. Cierre y vuelva a abrir para reintentar."));
      }
    } }, h("span", {}, a.name), icon("down", 16));
    const tr = h(
      "tr",
      {},
      h("th", { scope: "row" }, btn),
      num(a.books, "c-books"),
      num(a.score_avg, "c-avg"),
      num(a.score_min, "c-min"),
      num(a.contradictions, "c-contra"),
      num(a.untouched, "c-open"),
    );
    // On a phone each cell says what it is (the header row is not shown there).
    ["", "Libros", "Valoración media", "Valoración mínima", "Contradicciones", "Sin revisar"].forEach((label, k) => k && tr.children[k].setAttribute("data-label", label));
    return [tr, detail];
  }

  async function more(reset = false) {
    if (busy && !reset) return;
    const mine = ++token;
    busy = true;
    if (reset) {
      next = 0;
      clear(body);
      count.textContent = "";
    }
    clear(status, h("p", { class: "wait-note", role: "status" }, "Cargando autores…"));
    try {
      const res = await app.api.call("library.authors", { offset: next, sort }, { alive: () => view.alive && mine === token });
      if (mine !== token) return;
      for (const a of res.items ?? []) body.append(...row(a));
      next = res.next !== null && res.next !== undefined && res.next > next ? res.next : null;
      count.textContent = res.total !== undefined && res.total !== null ? n(res.total, "autor", "autores") : "";
      clear(status, next !== null ? h("button", { class: "btn", type: "button", onclick: () => more() }, "Cargar más autores") : null);
    } catch (err) {
      if (mine !== token || err?.code === "cancelled") return;
      clear(status, problem(app, err, { retry: () => more(reset), home: false }));
    } finally {
      if (mine === token) busy = false;
    }
  }

  const sorts = h(
    "div",
    { class: "tabs", role: "group", "aria-label": "Ordenar por" },
    SORTS.map(([id, text]) =>
      h("button", { type: "button", "aria-pressed": String(sort === id), onclick: (e) => {
        if (sort === id) return;
        sort = id;
        for (const b of sorts.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
        more(true);
      } }, text),
    ),
  );
  more(true);
  return h(
    "section",
    { class: "ov-authors", "aria-labelledby": "ov-authors" },
    h("h2", { id: "ov-authors", class: "label" }, "Resumen por autor"),
    h("div", { class: "authors-tools" }, h("span", { class: "authors-about" }, count, h("span", { class: "quiet" }, "Las valoraciones son de la IA, en borrador. Pulse un nombre para ver sus libros.")), sorts),
    h(
      "table",
      { class: "authors" },
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Autor"), h("th", { scope: "col", class: "num" }, "Libros"), h("th", { scope: "col", class: "num" }, "Valoración media"), h("th", { scope: "col", class: "num" }, "Mínima"), h("th", { scope: "col", class: "num" }, "Posibles contradicciones"), h("th", { scope: "col", class: "num" }, "Sin revisar"))),
      body,
    ),
    status,
  );
}
