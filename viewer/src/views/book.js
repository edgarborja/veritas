// Ficha del libro: a page of orientation, meant to be read in a minute, with one button.
// Everything else waits, closed, under «Más sobre este libro».

import { clear, dotted, focusText, h, icon, n, titleLang } from "../dom.js";
import { announce, load, markNav } from "../shell.js";
import { meter } from "./home.js";
import { printReport } from "../print.js";

export function book(app, view, bookId) {
  markNav(null);
  view.el.className = "page wide book-page";
  const box = h("div", {});
  view.el.append(box);
  const session = app.session(bookId);
  // Only the report is awaited: observations and decisions fill in the review card when they arrive.
  load(app, view, box, { kind: "page", task: (opts) => session.load(opts), render: () => render(app, view, box, session) });
}

function render(app, view, box, session) {
  const b = session.book;
  const s = b.source ?? {};
  const r = b.report ?? {};
  const v = app.vocab;
  const decides = app.can("review.submit");
  const total = b.counts?.conflicts ?? 0;
  const fromOverview = app.lastList === "#/panorama";
  const fromLibrary = app.lastList?.startsWith("#/biblioteca") || app.role === "reader";

  const heading = h("h1", { lang: titleLang(s) }, s.title ?? "Libro");
  const full = b.coverage?.full_reading === true; // the whole text was read (Pass 2), not a sample
  const readPart = full ? "en la lectura completa" : "en las partes leídas";

  // ---- what was read: always in sight, because everything below depends on it
  const sections = b.coverage?.sections_read ?? [];
  const coverage = h(
    "div",
    { class: "coverage", id: "coverage" },
    h("p", { class: "coverage-title" }, "Qué se leyó"),
    b.coverage?.notes ? h("p", {}, b.coverage.notes) : h("p", {}, sections.length ? "El análisis leyó estas partes del libro:" : "El informe no indica qué partes del libro se leyeron."),
    sections.length && sections.length <= 12 ? h("p", { class: "coverage-list" }, sections.join(" · ")) : null,
  );
  /** «Según las partes leídas: … ¿Qué se leyó?» in front of what the AI concludes about the book. */
  const fromSample = () =>
    h("p", { class: "from-sample" }, full ? "Según la lectura completa del libro. " : "Según las partes leídas. ", h("button", { class: "link", type: "button", onclick: () => (coverage.scrollIntoView({ block: "center", behavior: "smooth" }), focusText(coverage)) }, "¿Qué se leyó?"));

  // ---- how many evaluated claims drew no observation: the observations are not all the book says
  const aligned = () => {
    const ind = b.indicators;
    const all = ind?.claims ?? 0;
    if (!all) return null;
    const none = ind.conflict_classes?.none ?? 0;
    return h(
      "p",
      { class: "review-aligned" },
      icon("check", 18),
      h("span", {}, h("strong", {}, `${none} de ${n(all, "afirmación", "afirmaciones")}`), ` sin observaciones: el análisis no encontró choque con la Escritura ${readPart}.`),
    );
  };

  // ---- the review card (the one main button of this screen)
  const card = h("aside", { class: "review-card", "aria-label": "Revisión de este libro" });
  let cardSig = "";
  const paintCard = () => {
    const known = (session.observationsLoaded || !total) && session.reviewsLoaded;
    const p = known ? session.progress() : null;
    const report = session.reportStatus();
    const started = p ? p.decided + p.deferred > 0 || report !== "open" : s.mine?.status === "in_progress";
    const done = p ? !p.open && !p.deferred && report === "decided" : s.mine?.status === "done";
    const decided = p ? p.decided : (s.mine?.decided ?? 0);
    const deferred = p ? p.deferred : (s.mine?.deferred ?? 0);
    const sig = JSON.stringify([known, started, done, decided, deferred]);
    if (sig === cardSig) return; // nothing visible changed: leave the button (and the focus) alone
    cardSig = sig;
    const counts = v.classCounts(s.conflicts);
    let action;
    if (!decides) action = total ? h("a", { class: "btn primary large", href: `#/libro/${session.id}/revisar/1` }, "Ver las observaciones") : null;
    else if (done) action = h("a", { class: "btn large", href: total ? `#/libro/${session.id}/revisar/1` : `#/libro/${session.id}/cierre` }, "Repasar sus decisiones");
    else if (!total) action = h("a", { class: "btn primary large", href: `#/libro/${session.id}/cierre` }, "Opinar sobre el informe");
    else action = h("a", { class: "btn primary large", href: `#/libro/${session.id}/revisar` }, started ? "Continuar la revisión" : "Empezar la revisión");
    const hadFocus = card.contains(document.activeElement);
    clear(
      card,
      h(
        "div",
        { class: "review-text" },
        h("p", { class: "review-count" }, total ? (decides && !done ? `${n(total, "observación", "observaciones")} por revisar` : n(total, "observación", "observaciones")) : `Sin observaciones ${readPart}`),
        total ? h("p", { class: "review-kinds" }, counts.map((c, k) => [k ? h("span", { class: "sep" }, " · ") : null, h("span", { class: "nowrap" }, c)])) : h("p", { class: "review-kinds" }, full ? "El análisis no señaló ninguna en todo el libro." : "El análisis no señaló ninguna. Lo que el libro dice en el resto no se evaluó."),
        aligned(),
        decides && done ? h("p", { class: "review-done" }, icon("check", 18), "Revisado por usted") : null,
        decides && started && !done && total ? h("div", { class: "next-progress" }, h("span", {}, dotted(`Lleva ${decided} de ${total}`, deferred ? `${deferred} para después` : null)), meter(decided, total)) : null,
      ),
      action,
    );
    if (hadFocus) card.querySelector("a")?.focus({ preventScroll: true });
  };
  paintCard();
  view.onLeave(session.subscribe(paintCard));

  // ---- the reading card: the book's own text, how long it is and where this person left off
  const readable = Boolean(s.text_blocks) && app.can("book.text");
  const readCard = readable ? h("aside", { class: "review-card read-card", "aria-label": "Leer este libro" }) : null;
  const paintRead = (place) => {
    const pages = s.text_blocks;
    const at = place && Number.isInteger(place.block) ? place.block + 1 : null;
    const pct = at ? Math.round((at / pages) * 100) : 0;
    clear(
      readCard,
      h(
        "div",
        { class: "review-text" },
        h("p", { class: "review-count" }, `El libro: ${n(pages, "página", "páginas")}`),
        h("p", { class: "review-kinds" }, s.text_translation ? "En español: traducción automática del texto que leyó el análisis." : "Con el texto que leyó el análisis."),
        place === undefined
          ? h("p", { class: "review-kinds" }, "Buscando dónde se quedó…")
          : at
            ? h("div", { class: "next-progress" }, h("span", {}, dotted(`Va en la página ${at} de ${pages}`, `${pct} %`)), meter(at, pages))
            : h("p", { class: "review-kinds" }, "Aún no ha empezado a leerlo."),
      ),
      h("a", { class: "btn large", href: `#/libro/${s.id}/leer` }, icon("book", 20), at ? "Seguir leyendo" : "Leer el libro"),
    );
  };
  if (readable) {
    paintRead(undefined);
    if (app.can("book.place"))
      app.api.call("book.place", { id: s.id }, { alive: () => view.alive }).then((pl) => view.alive && paintRead(pl), () => view.alive && paintRead(null));
    else paintRead(null);
  }

  // ---- summary with «Leer más»
  const summary = h("p", { class: "read clamp" }, r.summary ?? "");
  const moreBtn = h("button", { class: "link", type: "button", hidden: true, onclick: () => {
    summary.classList.remove("clamp");
    moreBtn.hidden = true;
    focusText(summary);
  } }, "Leer más");
  requestAnimationFrame(() => (moreBtn.hidden = summary.scrollHeight <= summary.clientHeight + 4));

  const warnings = r.critical_warnings ?? [];
  const warnList = h("ul", { class: "warnings" }, warnings.slice(0, 3).map((w) => h("li", {}, w)));
  const warnMore = warnings.length > 3
    ? h("button", { class: "link", type: "button", onclick: (e) => {
        const rest = warnings.slice(3).map((w) => h("li", {}, w));
        warnList.append(...rest);
        e.currentTarget.remove();
        focusText(rest[0]);
      } }, `Ver las ${warnings.length} advertencias`)
    : null;

  const section = (title, ...content) => (content.flat().some(Boolean) ? h("section", { class: "book-section" }, h("h2", { class: "label" }, title), content) : null);

  clear(
    box,
    h("a", { class: "back", href: fromOverview ? "#/panorama" : (app.lastList ?? "#/biblioteca") }, icon("back", 18), fromOverview ? "Panorama" : "Biblioteca"),
    h(
      "div",
      { class: "book-grid" },
      h(
        "header",
        { class: "book-head" },
        heading,
        s.original_title ? h("p", { class: "book-original" }, "Título original: ", h("span", { lang: s.language && s.language !== "es" ? s.language : null }, s.original_title)) : null,
        h("p", { class: "book-meta" }, dotted((s.authors ?? []).join(", "), s.year, b.publisher)),
        editions(s.other_editions),
        h("p", { class: "book-draft" }, h("span", { class: "ai-tag" }, "IA · borrador"), h("span", {}, full ? "Análisis preliminar hecho por IA sobre el libro completo. Nadie lo ha aprobado." : "Análisis preliminar hecho por IA sobre una muestra del libro. Nadie lo ha aprobado.")),
        coverage,
      ),
      h("div", { class: "book-side" }, card, readCard),
      h(
        "div",
        { class: "book-body" },
        section("De qué trata", summary, moreBtn),
        r.thesis ? section("Tesis del autor", fromSample(), h("p", { class: "read" }, r.thesis)) : null,
        warnings.length ? section("Antes de usar este libro", fromSample(), warnList, warnMore) : null,
        more(app, session),
        h("p", { class: "book-tools" }, h("button", { class: "link with-icon", type: "button", onclick: (e) => printReport(app, session, e.currentTarget) }, icon("print", 18), h("span", {}, decides ? "Imprimir el informe con sus decisiones" : "Imprimir el informe"))),
      ),
    ),
  );
  announce(s.title ?? "Libro", heading);
}

const LANGUAGES = { es: "español", en: "inglés", pt: "portugués", fr: "francés", de: "alemán", it: "italiano" };

/** Only one edition of a work is reviewed; the others are named, discreetly. */
function editions(list) {
  const items = (Array.isArray(list) ? list : []).filter((e) => e && (e.year || e.language || e.title));
  if (!items.length) return null;
  // With a year: «2004 (español)». Without one, editions in the same language are counted together.
  const labels = [];
  const undated = new Map();
  for (const e of items) {
    const lang = e.language ? (LANGUAGES[e.language] ?? e.language) : "";
    if (e.year) labels.push(lang ? `${e.year} (${lang})` : String(e.year));
    else undated.set(lang, (undated.get(lang) ?? 0) + 1);
  }
  for (const [lang, count] of undated) labels.push(`${count === 1 ? "una" : count} ${lang ? `en ${lang}` : "más"}`);
  const shown = labels.slice(0, 6);
  const more = labels.length > shown.length ? ` y ${labels.length - shown.length} más` : "";
  return h("p", { class: "book-editions" }, `Otras ediciones de esta obra no se revisan aquí: ${shown.join(", ")}${more}.`);
}

/** «Más sobre este libro»: closed by default. */
function more(app, session) {
  const b = session.book;
  const v = app.vocab;
  const list = (items) => (items?.length ? h("ul", { class: "plain" }, items.map((x) => h("li", {}, x))) : null);
  const part = (title, content) => (content ? [h("h3", {}, title), content] : null);
  const text = (t) => (t ? h("p", {}, t) : null);

  // The value is always written out («2 de 4»); the four segments only illustrate it.
  const rubric = (b.rubric ?? []).length
    ? h(
        "ul",
        { class: "dimensions" },
        b.rubric.map((d) => {
          const rated = d.rating !== null && d.rating !== undefined;
          return h(
            "li",
            {},
            h("span", { class: "dim-name" }, v.label("rubric", d.id)),
            h("span", { class: "pips", "aria-hidden": "true" }, [1, 2, 3, 4].map((k) => h("span", { class: rated && d.rating >= k ? "on" : "" }))),
            h("span", { class: "dim-value" }, rated ? `${d.rating} de 4` : "sin datos"),
          );
        }),
      )
    : null;
  const owner = app.role === "owner" && b.score !== null && b.score !== undefined;

  // The book's totals, from the header: how its evaluated claims are distributed.
  const ind = b.indicators;
  const OTHER = { unresolved: "Sin clasificar (cuestión abierta)", unknown: "Sin dato", none: "Sin observaciones" };
  /** «12 Es una inferencia razonable», in a fixed order, then any id the order does not know. */
  const tally = (counts, order, labelOf) => {
    const ids = [...order.filter((id) => counts?.[id]), ...Object.keys(counts ?? {}).filter((id) => !order.includes(id))];
    return ids.length ? h("ul", { class: "plain tally" }, ids.map((id) => h("li", {}, h("span", { class: "tally-n" }, String(counts[id])), " ", OTHER[id] ?? labelOf(id)))) : null;
  };
  const figures = ind
    ? h(
        "div",
        { class: "figures" },
        h("p", {}, dotted(n(ind.claims ?? 0, "afirmación evaluada", "afirmaciones evaluadas"), n(ind.observations ?? 0, "observación", "observaciones"))),
        h("h4", {}, "Respaldo bíblico, según el análisis"),
        tally(ind.evidence_classes, ["T1", "T2", "T3", "T4", "T5", "T6", "unresolved"], (id) => v.label("evidence_classes", id)),
        h("h4", {}, "Afirmaciones por tipo de observación"),
        tally(ind.conflict_classes, [...v.classOrder, "none"], (id) => v.classLabel(id)),
        h("h4", {}, "Solidez de los argumentos, según el análisis"),
        tally(ind.argument_validity, ["sound", "sound_with_qualifications", "defective", "indeterminate", "not_applicable", "unknown"], (id) => v.label("argument_validity", id)),
      )
    : null;

  // The longer parts of the report arrive when this section is first opened (book.details, paged).
  const reportBox = h("div", {});
  const fillReport = () => {
    const r = session.book.report ?? {};
    clear(
      reportBox,
      part("Cómo argumenta", text(r.method)),
      part("Aportes", list(r.contributions)),
      part("Fortalezas", list(r.strengths)),
      part("Debilidades", list(r.weaknesses)),
      part("Límites del análisis", list(r.limitations)),
      part("Para qué sirve este libro", text(r.proposed_use)),
      part("Con qué cuidados", text(r.conditions)),
    );
  };

  const claimsBox = h("div", {});
  const claims = h("details", { class: "fold claims" }, h("summary", {}, h("span", {}, "Todas las afirmaciones evaluadas ", h("span", { class: "fold-count" }, `(${b.counts?.claims ?? 0})`)), icon("down", 20)), claimsBox);
  claims.addEventListener("toggle", () => {
    if (!claims.open || claimsBox.children.length) return;
    clear(claimsBox, h("p", { class: "wait-note", role: "status" }, "Cargando las afirmaciones…"));
    session.loadClaims().then(
      (items) => {
        // Grouped by kind of observation, with the ones the analysis did not flag at the end.
        const groups = [...v.classOrder, "none"].map((id) => [id, items.filter((c) => (c.conflict_class || "none") === id)]).filter(([, list]) => list.length);
        clear(claimsBox, groups.map(([id, list]) => [h("h4", { class: "claim-group" }, id === "none" ? "Sin observaciones" : v.classLabel(id), ` (${list.length})`), h("ul", { class: "claim-list" }, list.map((c) => claimRow(app, c)))]));
      },
      () => clear(claimsBox, h("p", { class: "wait-note", role: "status" }, "No se pudieron cargar. Cierre y vuelva a abrir para reintentar.")),
    );
  });

  const box = h(
    "details",
    { class: "fold more-book" },
    h("summary", {}, h("span", {}, "Más sobre este libro"), icon("down", 20)),
    h("p", { class: "ai-note" }, h("span", { class: "ai-tag" }, "IA · borrador"), "Todo lo que sigue lo escribió la IA y nadie lo ha aprobado."),
    reportBox,
    part("El libro en cifras", figures),
    part("Relevancia y profundidad", b.relevance || b.depth ? h("p", {}, dotted(b.relevance ? `Relevancia para el tema: ${v.label("bands", b.relevance)}` : null, b.depth ? `Profundidad: ${v.label("bands", b.depth)}` : null)) : null),
    part("Valoración preliminar por dimensiones", rubric),
    owner ? h("p", { class: "owner-only" }, `Valoración orientativa: ${Math.round(b.score)} de 100. Solo usted ve este número; no es un veredicto.`) : null,
    claims,
  );
  let asked = false;
  box.addEventListener("toggle", () => {
    if (!box.open || asked) return;
    asked = true;
    if (session.detailsLoaded) return fillReport();
    clear(reportBox, h("p", { class: "wait-note", role: "status" }, "Cargando el informe completo…"));
    session.loadDetails().then(fillReport, () => {
      asked = false;
      clear(reportBox, h("p", { class: "wait-note", role: "status" }, "No se pudo cargar el informe completo. Cierre y vuelva a abrir para reintentar."));
    });
  });
  return box;
}

function claimRow(app, c) {
  const v = app.vocab;
  const row = (term, value) => (value ? [h("dt", {}, term), h("dd", {}, value)] : null);
  return h(
    "li",
    {},
    h(
      "details",
      {},
      h("summary", {}, h("span", { class: "claim-text" }, c.statement)),
      h(
        "dl",
        { class: "facts small" },
        row("Respaldo bíblico, según el análisis", v.label("evidence_classes", c.evidence_class)),
        row("Solidez del argumento, según el análisis", v.label("argument_validity", c.argument_validity)),
        row("Uso que el análisis recomendaría", dotted(v.label("treatments", c.treatment), c.treatment_note)),
        row("Razonamiento del análisis", c.rationale),
        row("Otra lectura posible", c.dissent),
        row("Ubicación", c.location?.printed_page ? `p. ${c.location.printed_page}` : null),
        row("Para citarla", h("span", { class: "code" }, dotted(c.id, c.evidence_class))),
      ),
    ),
  );
}
