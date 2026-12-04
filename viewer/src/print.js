// «Imprimir informe»: one printable document per book. Black ink, no backgrounds; observations are told
// apart by their names. Every page carries «Contenido privado. No distribuir.».
//
// The document exists only while printing: it is built when the person asks (with the button, or with the
// browser's own Print command while a book is open) and emptied afterwards, so a later print can never show
// another book. Printing from any other screen prints that screen.

import { DECIDE } from "./copy.js";
import { clear, dotted, fmtDate, h, titleLang } from "./dom.js";
import { passage } from "./views/observation.js";

const PRIVATE = "Contenido privado. No distribuir.";
const root = () => document.getElementById("print-root");

/** Build the document from what the session already holds. */
function buildReport(app, session) {
  const b = session.book;
  const s = b.source ?? {};
  const r = b.report ?? {};
  const v = app.vocab;
  const read = b.coverage?.full_reading ? "según la lectura completa" : "según las partes leídas";
  const list = (items) => (items?.length ? h("ul", {}, items.map((x) => h("li", {}, x))) : null);
  const mineLabel = app.name ? `Decisión de ${app.name}` : "Decisión de quien imprime";
  const decisionLine = (who, d, words) => h("p", { class: "print-decision" }, h("strong", {}, `${who}: `), words.said[d.decision] ?? d.decision, d.comment ? ` — ${d.comment}` : "", ` (${fmtDate(d.at, true)})`);
  const finalOf = (type, id) => session.others(type, id).find((d) => d.final);
  const finalLabel = (d) => (d.reviewer?.label ? `Decisión final (${d.reviewer.label})` : "Decisión final");

  const observations = session.observations.map((o, i) => {
    const mine = session.mine("claim", o.claim_id);
    const final = finalOf("claim", o.claim_id);
    return h(
      "section",
      { class: "print-observation" },
      h("p", { class: "print-running" }, `Borrador de IA · ${PRIVATE}`),
      h("h3", {}, `${i + 1}. ${v.classLabel(o.class)}`),
      h("p", { class: "print-label" }, "El libro dice (resumen de la IA", o.location?.printed_page ? `; p. ${o.location.printed_page}` : "", ")"),
      h("p", {}, o.statement),
      h("p", { class: "print-label" }, "La Escritura dice"),
      (o.passages ?? []).map((p) => passage(app, p, true, { forPrint: true })),
      mine && !mine.stale && mine.state !== "failed" ? decisionLine(mineLabel, mine, DECIDE.claim) : null,
      final ? decisionLine(finalLabel(final), final, DECIDE.claim) : null,
    );
  });
  const mineBook = session.mine("book", session.id);
  const finalBook = finalOf("book", session.id);

  const content = [
    h(
      "header",
      { class: "print-cover" },
      h("p", { class: "print-private" }, PRIVATE),
      h("p", { class: "print-library" }, app.libraryName),
      h("h1", { lang: titleLang(s) }, s.title ?? ""),
      s.original_title ? h("p", {}, "Título original: ", h("span", { lang: s.language && s.language !== "es" ? s.language : null }, s.original_title)) : null,
      h("p", {}, dotted((s.authors ?? []).join(", "), s.year, b.publisher)),
      h("p", { class: "print-draft" }, "Análisis preliminar hecho por IA. Borrador sin aprobar."),
      h("p", {}, dotted(`Impreso el ${fmtDate(Date.now(), true)}`, app.name ? `por ${app.name}` : null)),
      b.coverage?.notes ? h("p", {}, `Qué se leyó: ${b.coverage.notes}`) : null,
    ),
    r.summary ? [h("h2", {}, "De qué trata"), h("p", {}, r.summary)] : null,
    r.thesis ? [h("h2", {}, `Tesis del autor, ${read}`), h("p", {}, r.thesis)] : null,
    r.critical_warnings?.length ? [h("h2", {}, `Antes de usar este libro, ${read}`), list(r.critical_warnings)] : null,
    h("h2", {}, observations.length ? `Observaciones de la IA (${observations.length})` : "Observaciones de la IA"),
    observations.length ? observations : h("p", {}, `El análisis no señaló observaciones ${b.coverage?.full_reading ? "en la lectura completa" : "en las partes leídas"}.`),
    mineBook || finalBook
      ? [h("h2", {}, "Sobre el informe en conjunto"), mineBook && !mineBook.stale && mineBook.state !== "failed" ? decisionLine(mineLabel, mineBook, DECIDE.book) : null, finalBook ? decisionLine(finalLabel(finalBook), finalBook, DECIDE.book) : null]
      : null,
    h("p", { class: "print-private print-end" }, PRIVATE),
  ];

  // The footer is real content in the foot of a table: browsers repeat a table's foot at the bottom of every
  // printed page, which does not depend on @page margin boxes (not printed by every browser).
  return h(
    "table",
    { class: "print-frame", role: "presentation" },
    h("tbody", {}, h("tr", {}, h("td", {}, content))),
    h("tfoot", {}, h("tr", {}, h("td", {}, h("p", { class: "print-foot" }, PRIVATE)))),
  );
}

function arm(app, session) {
  clear(root(), buildReport(app, session));
  document.body.classList.add("printing");
}
function disarm() {
  clear(root());
  document.body.classList.remove("printing");
}

/** The button: make sure everything is loaded, then print. */
export async function printReport(app, session, button) {
  const label = button.lastChild;
  const original = label.textContent;
  const status = button.parentElement?.querySelector(".print-status") ?? button.insertAdjacentElement("afterend", h("span", { class: "print-status sr", role: "status" }));
  if (button.getAttribute("aria-disabled") === "true") return;
  label.textContent = status.textContent = "Preparando el informe…";
  button.setAttribute("aria-disabled", "true"); // stays focusable: the keyboard does not lose its place
  try {
    await Promise.all([session.load(), session.loadObservations()]);
    await session.loadReviews().catch(() => {});
  } catch {
    label.textContent = status.textContent = "No se pudo preparar el informe. Inténtelo de nuevo.";
    button.removeAttribute("aria-disabled");
    return;
  }
  label.textContent = original;
  status.textContent = "";
  button.removeAttribute("aria-disabled");
  arm(app, session);
  window.print();
}

/**
 * Printing from the browser's menu: on a book's screens, print that book's report if it is already loaded;
 * anywhere else the screen itself is printed. Afterwards the document is emptied.
 */
export function installPrint(app) {
  window.addEventListener("beforeprint", () => {
    if (document.body.classList.contains("printing")) return;
    const id = location.hash.match(/^#\/libro\/([^/]+)/)?.[1];
    const session = id ? app.sessions.get(id) : null;
    if (session?.book && (session.observationsLoaded || !session.book.counts?.conflicts)) arm(app, session);
  });
  window.addEventListener("afterprint", disarm);
  return disarm;
}
