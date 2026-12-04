// Leer el libro: the book's own text, one reading page at a time: about what a half-letter page holds at a readable
// size (`book.text`, one page per message; a paragraph longer than a page continues on the next).
//
// The library remembers where each person left off: opening the reader without a block number goes back there,
// and every block shown becomes the new place. The text is what the analysis read (an automatic extraction), so
// it can carry extraction errors; it is shown as plain text, never as HTML, and kept apart from the AI's voice.

import { clear, dotted, h, icon, titleLang } from "../dom.js";
import { announce, load, markNav } from "../shell.js";

export function reader(app, view, bookId, nParam) {
  markNav(null);
  view.el.className = "page reading-page";
  const box = h("div", {});
  view.el.append(box);
  const session = app.session(bookId);
  load(app, view, box, {
    kind: "panels",
    task: (opts) => session.load(opts),
    render: () => render(app, view, box, session, nParam === undefined ? undefined : Number(nParam) - 1),
  });
}

function render(app, view, box, session, first) {
  const s = session.book.source ?? {};
  const title = s.title ?? "Libro";
  const total = s.text_blocks ?? 0;
  if (!total || !app.can("book.text")) {
    clear(box, h("a", { class: "back", href: `#/libro/${session.id}` }, icon("back", 18), title), h("p", { class: "lead" }, "El texto de este libro no está disponible en esta biblioteca."));
    return;
  }

  const where = h("p", { class: "reading-where", role: "status" });
  const article = h("article", { class: "reading", lang: titleLang(s), "aria-live": "polite" });
  const prev = h("button", { class: "btn reading-step", type: "button", "aria-label": "Página anterior" }, icon("back", 20), h("span", {}, "Anterior"));
  const next = h("button", { class: "btn reading-step", type: "button", "aria-label": "Página siguiente" }, h("span", {}, "Siguiente"), icon("next", 20));
  const slider = h("input", { type: "range", class: "reading-range", min: "1", max: String(total), step: "1", value: "1", "aria-label": "Ir a otra parte del libro" });
  const sliderNote = h("span", { class: "reading-range-note", "aria-hidden": "true" });
  let at = null;
  let asking = 0;

  const pages = (b) => {
    if (b.printed) return b.printed[0] === b.printed[1] ? `p. ${b.printed[0]} del libro` : `pp. ${b.printed[0]}–${b.printed[1]} del libro`;
    if (b.pdf) return b.pdf[0] === b.pdf[1] ? `página ${b.pdf[0]} del PDF` : `páginas ${b.pdf[0]}–${b.pdf[1]} del PDF`;
    return null;
  };
  const show = (b, focus) => {
    at = b.block;
    clear(
      article,
      (b.paras ?? []).map((p) => {
        const text = String(p.text ?? "");
        if (p.kind === "heading") return h("h2", { class: "reading-heading" }, text);
        if (p.kind === "blockquote") return h("blockquote", {}, text);
        if (p.kind === "footnote") return h("p", { class: "reading-note" }, text);
        return h("p", { class: p.cont ? "cont" : null }, text);
      }),
    );
    where.textContent = dotted(`Página ${at + 1} de ${total}`, pages(b), `${Math.round(((at + 1) / total) * 100)} %`);
    slider.value = String(at + 1);
    sliderNote.textContent = "";
    prev.disabled = at <= 0;
    next.disabled = at >= total - 1;
    history.replaceState(null, "", `#/libro/${session.id}/leer/${at + 1}`);
    if (focus) article.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  };
  const go = async (k, focus = false) => {
    const mine = ++asking;
    where.textContent = "Cargando…";
    try {
      const b = await app.api.call("book.text", k === undefined ? { id: session.id } : { id: session.id, block: k }, { alive: () => view.alive && mine === asking });
      if (view.alive && mine === asking) show(b, focus);
    } catch (err) {
      if (!view.alive || mine !== asking || err?.code === "cancelled") return;
      where.textContent = "No se pudo cargar esta parte del libro.";
      clear(article, h("p", {}, h("button", { class: "btn", type: "button", onclick: () => go(k, true) }, "Volver a intentar")));
    }
  };

  prev.onclick = () => at > 0 && go(at - 1, true);
  next.onclick = () => at < total - 1 && go(at + 1, true);
  slider.addEventListener("input", () => (sliderNote.textContent = `Página ${slider.value} de ${total}`));
  slider.addEventListener("change", () => go(Number(slider.value) - 1));
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft" && at > 0) go(at - 1);
    if (e.key === "ArrowRight" && at < total - 1) go(at + 1);
  };
  document.addEventListener("keydown", onKey);
  view.onLeave(() => document.removeEventListener("keydown", onKey));
  article.tabIndex = -1;

  const heading = h("h1", { class: "reading-title", lang: titleLang(s) }, title);
  clear(
    box,
    h("a", { class: "back", href: `#/libro/${session.id}` }, icon("back", 18), "Volver a la ficha del libro"),
    heading,
    h("p", { class: "reading-about" }, dotted((s.authors ?? []).join(", "), s.year)),
    h("p", { class: "reading-notice" }, "Texto del libro tal como lo extrajo el análisis: puede tener errores de lectura automática. Obra con licencia: solo para consulta en esta biblioteca."),
    where,
    article,
    h("nav", { class: "reading-nav", "aria-label": "Avanzar en el libro" }, prev, h("label", { class: "reading-jump" }, slider, sliderNote), next),
  );
  announce(`Leer: ${title}`, heading);
  go(first === undefined || !(first >= 0) ? undefined : Math.min(first, total - 1));
}
