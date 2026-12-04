// One observation per screen: what the book says, what Scripture says, why the AI flagged it, and the question.
// Three voices that never mix: the book (a summary by the AI, labelled, with the literal text when the library
// provides it), Scripture (reference, version and text only) and the AI (always labelled as a draft, and the
// only voice that says how a passage relates to the book).

import { STATUS_WORD } from "../copy.js";
import { clear, dotted, focusText, h, icon, titleLang } from "../dom.js";
import { UNDO_MS } from "../session.js";
import { announce, load, markNav, setToastSlot, toast } from "../shell.js";
import { setPosition } from "../store.js";
import { decidePanel } from "./decide.js";

export function observation(app, view, bookId, nParam) {
  markNav(null);
  view.el.className = "page wide review";
  const box = h("div", { class: "review-in" });
  view.el.append(box);
  const session = app.session(bookId);
  load(app, view, box, {
    kind: "panels",
    task: async (opts) => {
      // The report and the observations are needed to show anything. The decisions are not: they arrive on
      // their own, except when we must know them to choose where to resume.
      await Promise.all([session.load(opts), session.loadObservations(opts)]);
      if (nParam === undefined) await session.loadReviews(opts).catch(() => {});
    },
    render: () => {
      const total = session.observations.length;
      if (!total) return location.replace(`#/libro/${bookId}/cierre`);
      if (nParam === undefined) {
        const i = session.firstOpen(0);
        return location.replace(i === -1 ? `#/libro/${bookId}/cierre` : `#/libro/${bookId}/revisar/${i + 1}`);
      }
      const i = Number(nParam) - 1;
      if (!(i >= 0 && i < total)) return location.replace(`#/libro/${bookId}/revisar/1`);
      render(app, view, box, session, i);
    },
  });
}

function render(app, view, box, session, i) {
  const bookId = session.id;
  const o = session.observations[i];
  const total = session.observations.length;
  const source = session.book.source ?? {};
  const title = source.title ?? "Libro";
  const tone = app.vocab.tone(o.class);
  const url = (k) => (k >= total ? `#/libro/${bookId}/cierre` : `#/libro/${bookId}/revisar/${k + 1}`);
  setPosition(bookId, i);

  // ---- progress. The dots are created once and updated in place, so a repaint never takes the focus away.
  const dotLinks = session.observations.map((_, k) => h("a", { href: url(k), class: "dot", "data-focus": `dot-${k}`, "aria-current": k === i ? "step" : null }, h("span", {})));
  const legend = h("p", { class: "steps-legend" });
  const paintDots = () => {
    const seen = { failed: 0, stale: 0, deferred: 0 };
    dotLinks.forEach((a, k) => {
      const s = session.observationStatus(k);
      if (s in seen) seen[s]++;
      a.className = `dot ${s}`;
      const words = `Observación ${k + 1} de ${total}, ${STATUS_WORD[s]}`;
      a.setAttribute("aria-label", words);
      a.title = k === i ? `${words} (la que tiene delante)` : words;
    });
    // States that need attention are also said in words, never by shape or colour alone.
    const text = dotted(seen.failed ? `${seen.failed} sin guardar` : null, seen.stale ? `${seen.stale} para volver a mirar` : null, seen.deferred ? `${seen.deferred} para después` : null);
    if (legend.textContent !== text) legend.textContent = text;
  };
  paintDots();
  const steps = h(
    "nav",
    { class: "steps", "aria-label": "Avance en este libro" },
    i > 0 ? h("a", { class: "step-arrow", href: url(i - 1), "aria-label": "Observación anterior" }, icon("back", 20)) : h("span", { class: "step-arrow off", "aria-hidden": "true" }, icon("back", 20)),
    h("ol", { class: "dots" }, dotLinks.map((a) => h("li", {}, a))),
    h("span", { class: "steps-count", "aria-hidden": "true" }, `${i + 1} de ${total}`),
    h("a", { class: "step-arrow", href: url(i + 1), "aria-label": i + 1 < total ? "Observación siguiente" : "Cierre del libro" }, icon("next", 20)),
  );

  // ---- the three voices
  const heading = h(
    "h1",
    { class: `kicker tone-${tone}` },
    h("span", { class: `type-dot tone-${tone}`, "aria-hidden": "true" }),
    h("span", { class: "kicker-type" }, app.vocab.classLabel(o.class)),
    h("span", { class: "kicker-draft" }, "Observación de la IA, en borrador"),
    h("span", { class: "sr" }, `. Observación ${i + 1} de ${total}.`),
  );

  const page = o.location?.printed_page ? `p. ${o.location.printed_page}` : o.location?.epub_location ? String(o.location.epub_location) : "";
  const excerpt = o.excerpt?.text ? o.excerpt : null;
  const bookLang = source.language && source.language !== "es" ? source.language : null;
  const bookPanel = h(
    "section",
    { class: "panel voice-book", "aria-labelledby": "voice-book" },
    h("div", { class: "panel-head" }, h("h2", { id: "voice-book", class: "panel-label" }, "El libro dice"), h("span", { class: "ai-tag" }, "resumen de la IA")),
    h("p", { class: "statement" }, o.statement),
    excerpt
      ? h(
          "details",
          { class: "inline-fold excerpt" },
          h("summary", {}, h("span", {}, "Ver el texto del libro"), icon("down", 18)),
          h("blockquote", { class: "excerpt-text", lang: bookLang }, excerpt.text),
          excerpt.translation_es ? [h("p", { class: "excerpt-label" }, "Traducción automática del párrafo"), h("blockquote", { class: "excerpt-text translated" }, excerpt.translation_es)] : null,
          page ? h("p", { class: "where" }, page) : null,
        )
      : h("p", { class: "where" }, page ? `Puede comprobarlo en el libro, ${page}.` : "Puede comprobarlo en el libro."),
  );
  const passages = o.passages ?? [];
  const scripturePanel = h(
    "section",
    { class: "panel voice-scripture", "aria-labelledby": "voice-scripture" },
    h("div", { class: "panel-head" }, h("h2", { id: "voice-scripture", class: "panel-label" }, "La Escritura dice")),
    passages.length ? passages.map((p, k) => passage(app, p, k === 0)) : h("p", { class: "quiet-note" }, "La IA no citó ningún pasaje para esta observación."),
    passages.length ? h("p", { class: "chosen" }, "Pasajes elegidos por la IA; puede haber otros.") : null,
  );

  // ---- decision
  const target = { kind: "claim", type: "claim", id: o.claim_id, hash: o.target_hash, class: o.class };
  const after = () => {
    const k = session.firstOpen(i + 1);
    return k === -1 || k === i ? total : k;
  };
  const panel = decidePanel(app, session, target, {
    next: { label: "Continuar", run: () => app.go(url(after())) },
    onWithdrawn: () => toast({ text: `Decisión retirada: la ${i + 1} de ${total} vuelve a estar sin decidir`, ms: 6000 }),
    onDecided: (key, decision) => {
      const here = url(i);
      const where = `${i + 1} de ${total}`;
      app.go(url(after()));
      toast({
        text: decision === "defer" ? `La ${where} queda para después` : decision === "request_more_review" ? `Se pidió otra opinión sobre la ${where}` : `Guardada la ${where}`,
        spoken: `Puede deshacerlo durante ${UNDO_MS / 1000} segundos.`,
        tone: "ok",
        ms: UNDO_MS,
        actions: [
          { label: "Deshacer", run: () => {
            if (!session.undo(key)) toast({ text: "Esa decisión ya se guardó. Puede modificarla con «Cambiar».", ms: 6000 });
            app.go(here);
          } },
        ],
      });
    },
  });

  // The notice sits just above the decision bar, in the page and in the tab order; it never covers a control.
  const slot = h("div", { class: "toast-slot", role: "status", "aria-live": "polite" });
  const dock = panel.hasBar ? h("div", { class: "dock" }, slot, panel.bar) : null;

  clear(
    box,
    h("div", { class: "review-top" }, h("a", { class: "back", href: `#/libro/${bookId}` }, icon("back", 18), h("span", { class: "back-text", lang: titleLang(source) }, title)), steps),
    legend,
    heading,
    panel.notice,
    h("div", { class: "panels" }, bookPanel, scripturePanel),
    panel.detail,
    reasoning(app, session, o),
    dock,
  );
  announce(`Observación ${i + 1} de ${total} · ${title}`, heading);

  // ---- upkeep
  if (dock) view.onLeave(setToastSlot(slot));
  view.onLeave(session.subscribe(() => (paintDots(), panel.refresh())));
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector("dialog[open]")) return;
    // Arrows move between observations only from the page itself, the heading or the progress row; anywhere
    // else (a button, a note, a fold) they keep their usual meaning.
    const at = document.activeElement;
    if (at && at !== document.body && at !== heading && !steps.contains(at)) return;
    if (e.key === "ArrowLeft" && i > 0) app.go(url(i - 1));
    if (e.key === "ArrowRight") app.go(url(i + 1));
  };
  document.addEventListener("keydown", onKey);
  // Keyboard focus is never hidden behind the bar: the page knows how tall it is (scroll-padding in the CSS).
  const root = document.documentElement;
  const measure = new ResizeObserver(() => root.style.setProperty("--bar-h", `${dock ? dock.offsetHeight : 0}px`));
  if (dock) measure.observe(dock);
  view.onLeave(() => {
    document.removeEventListener("keydown", onKey);
    measure.disconnect();
    root.style.setProperty("--bar-h", "0px");
  });
}

/**
 * A Bible passage. Scripture's own voice carries only the reference, the version and the text; that the
 * passage «contradice», «pone en duda» or «matiza» the book is the AI's opinion and is said in the AI's block.
 */
export function passage(app, p, open, { forPrint = false } = {}) {
  const verses = p.verses ?? [];
  const chapters = new Set(verses.map((v) => String(v.n).split(":")[0]));
  const num = (v) => (chapters.size > 1 ? String(v.n) : String(v.n).split(":").pop());
  const first = verses.findIndex((v) => v.in_range);
  const last = verses.findLastIndex((v) => v.in_range);
  const long = !forPrint && verses.length > 7 && first !== -1;
  const visible = (k) => !long || (k >= first - 1 && k <= last + 1);
  const text = h(
    "p",
    { class: "verses" },
    verses.map((v, k) => h("span", { class: `verse ${v.in_range ? "" : "ctx"} ${visible(k) ? "" : "extra"}`, hidden: !visible(k) }, h("sup", {}, num(v)), v.text, " ")),
  );
  const more = long && verses.some((_, k) => !visible(k))
    ? h("button", { class: "link", type: "button", onclick: (e) => {
        const extra = [...text.querySelectorAll(".extra")];
        for (const s of extra) s.hidden = false;
        e.currentTarget.remove();
        focusText(extra[0]);
      } }, "Ver el pasaje completo")
    : null;
  const relation = p.relation ? app.vocab.label("relations", p.relation) : "";
  const why = p.explanation || relation
    ? h(
        "div",
        { class: "why" },
        h("p", { class: "why-label" }, "Por qué se señala", h("span", { class: "ai-tag" }, "IA · borrador")),
        relation ? h("p", { class: "why-relation" }, "La IA cree que este pasaje ", h("em", {}, relation), " lo que dice el libro.") : null,
        p.explanation ? h("p", { class: "why-text" }, p.explanation) : null,
      )
    : null;
  const ref = [h("span", { class: "ref-name" }, p.ref), h("span", { class: "ref-version" }, app.vocab.bibleVersion)];
  if (open) return h("article", { class: "passage" }, h("h3", { class: "ref" }, ref), text, more, why);
  return h("details", { class: "passage folded" }, h("summary", { class: "ref" }, ref, icon("down", 18)), text, more, why);
}

/**
 * «Ver el razonamiento completo»: the finer detail, for whoever asks. Plain-language labels from the library's
 * framework, said as what the analysis thinks (never as a verdict), and the internal codes only at the very
 * end, small, for whoever needs to cite the observation.
 */
function reasoning(app, session, o) {
  const v = app.vocab;
  const fromClaim = h("div", {});
  const row = (term, ...value) => (value.flat().some(Boolean) ? [h("dt", {}, term), h("dd", {}, value)] : null);
  const errors = (o.errors ?? []).map((e) => dotted(v.label("error_codes", e.code), v.label("severities", e.severity)));
  const fill = () => {
    const c = session.claims?.find((x) => x.id === o.claim_id);
    if (!c) return clear(fromClaim);
    clear(
      fromClaim,
      h(
        "dl",
        { class: "facts" },
        row("Solidez del argumento, según el análisis", v.label("argument_validity", c.argument_validity)),
        row("Uso que el análisis recomendaría", v.label("treatments", c.treatment), c.treatment_note ? h("p", {}, c.treatment_note) : null),
        row("Razonamiento del análisis", c.rationale),
        row("Cómo habría que acotarla", c.narrowed),
        row("Otra lectura posible", c.dissent),
      ),
    );
  };
  const codes = dotted(
    o.claim_id,
    o.evidence_class,
    (o.errors ?? []).map((e) => e.code),
    o.location?.pdf_page ? `página ${o.location.pdf_page} del archivo` : null,
  );
  const details = h(
    "details",
    { class: "inline-fold reasoning" },
    h("summary", {}, h("span", {}, "Ver el razonamiento completo"), icon("down", 18)),
    h("p", { class: "ai-note" }, h("span", { class: "ai-tag" }, "IA · borrador"), "Todo lo que sigue lo escribió la IA y nadie lo ha aprobado."),
    h(
      "dl",
      { class: "facts" },
      row("Cómo lo formuló el análisis", o.flagged),
      row("Respaldo bíblico, según el análisis", v.label("evidence_classes", o.evidence_class)),
      row("Dificultades que el análisis cree ver", errors.length ? h("ul", {}, errors.map((e) => h("li", {}, e))) : null),
      row("Nota del análisis", o.status_note),
    ),
    fromClaim,
    codes ? h("p", { class: "codes" }, "Para citar esta observación: ", h("span", { class: "code" }, codes)) : null,
  );
  details.addEventListener("toggle", () => {
    if (!details.open || session.claims) return fill();
    clear(fromClaim, h("p", { class: "wait-note", role: "status" }, "Cargando el resto…"));
    session.loadClaims().then(fill, () => clear(fromClaim, h("p", { class: "wait-note", role: "status" }, "No se pudo cargar el resto del razonamiento. Cierre y vuelva a abrir para reintentar.")));
  });
  return details;
}
