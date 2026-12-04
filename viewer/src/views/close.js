// Cierre del libro: the only "confirmation" in the product. It sums up what was decided, says apart what was
// left for later and what was not seen, and asks the one question about the report as a whole.

import { clear, dotted, h, icon, n, titleLang } from "../dom.js";
import { printReport } from "../print.js";
import { UNDO_MS } from "../session.js";
import { announce, load, markNav, toast } from "../shell.js";
import { decidePanel } from "./decide.js";

export function closing(app, view, bookId) {
  markNav(null);
  view.el.className = "page closing";
  const box = h("div", {});
  view.el.append(box);
  const session = app.session(bookId);
  load(app, view, box, {
    kind: "page",
    task: async (opts) => {
      // A failure to load the observations is an error to retry, never «este libro no tiene observaciones».
      await Promise.all([session.load(opts), session.loadObservations(opts)]);
      await session.loadReviews(opts).catch(() => {});
    },
    render: () => render(app, view, box, session),
  });
}

function render(app, view, box, session) {
  const bookId = session.id;
  const source = session.book.source ?? {};
  const title = source.title ?? "Libro";
  const decides = app.can("review.submit");
  const heading = h("h1", {});
  const summary = h("div", { class: "close-summary" });
  const finish = h("div", { class: "close-finish" });
  const reportBox = h("section", { class: "close-report", "aria-labelledby": "close-report-title" });
  let sig = "";

  const panel = decidePanel(app, session, { kind: "book", type: "book", id: bookId, hash: session.book.target_hash }, {
    onWithdrawn: () => (paint(), toast({ text: "Decisión retirada", ms: 6000 })),
    onDecided: (key, decision) => {
      paint();
      heading.focus({ preventScroll: true }); // the heading has just changed: read on from there
      window.scrollTo({ top: 0 });
      toast({
        text: decision === "defer" ? "Queda para después" : decision === "request_more_review" ? "Se pidió otra opinión" : "Guardado",
        spoken: `Puede deshacerlo durante ${UNDO_MS / 1000} segundos.`,
        tone: "ok",
        ms: UNDO_MS,
        actions: [{ label: "Deshacer", run: () => {
          if (!session.undo(key)) toast({ text: "Esa decisión ya se guardó. Puede modificarla con «Cambiar».", ms: 6000 });
        } }],
      });
    },
  });

  let busy = false;
  async function nextBook(e) {
    if (busy) return;
    busy = true;
    e.currentTarget.textContent = "Un momento…";
    try {
      await session.flush();
      const s = await app.api.call("me.summary", {});
      const row = s.next && s.next.id !== bookId ? s.next : null;
      app.go(row ? (row.mine?.status === "in_progress" ? `#/libro/${row.id}/revisar` : `#/libro/${row.id}`) : "#/");
    } catch {
      app.go("#/");
    }
  }

  function paint() {
    const p = session.progress();
    const report = session.reportStatus();
    const find = (status) => session.observations.findIndex((_, k) => session.observationStatus(k) === status);
    const finished = decides && !p.open && !p.deferred && report === "decided";
    const next = JSON.stringify([p, report, finished]);
    if (next === sig) return; // nothing visible changed: keep every node (and the focus) where it is
    sig = next;
    const unseen = p.open - p.again;
    const said = [
      p.by.agree ? n(p.by.agree, "correcta", "correctas") : null,
      p.by.revise ? `${p.by.revise} por corregir` : null,
      p.by.disagree ? n(p.by.disagree, "no correcta", "no correctas") : null,
      p.by.request_more_review ? `${p.by.request_more_review} con otra opinión pedida` : null,
    ];

    if (!decides) heading.textContent = "Sobre el informe en conjunto";
    else if (finished) heading.textContent = "Ha terminado su revisión de este libro.";
    else if (!p.total) heading.textContent = "Este libro no tiene observaciones.";
    else if (unseen) heading.textContent = unseen === 1 ? "Le queda 1 observación sin ver." : `Le quedan ${unseen} observaciones sin ver.`;
    else if (p.again) heading.textContent = p.again === 1 ? "Tiene 1 decisión que volver a mirar." : `Tiene ${p.again} decisiones que volver a mirar.`;
    else if (p.deferred) heading.textContent = p.deferred === 1 ? "Dejó 1 observación para después." : `Dejó ${p.deferred} observaciones para después.`;
    else heading.textContent = p.total === 1 ? "Ha revisado la observación de este libro." : `Ha revisado las ${p.total} observaciones.`;

    const link = (href, text) => h("a", { class: "arrow-link", href }, text, icon("next", 16));
    clear(
      summary,
      !decides
        ? null
        : !p.total
          ? h("p", { class: "lead" }, `El análisis no señaló observaciones ${session.book?.coverage?.full_reading ? "en la lectura completa" : "en las partes leídas"}.${finished ? "" : " Solo falta su opinión sobre el informe."}`)
          : [
              p.decided ? h("p", { class: "lead" }, finished && p.total > 1 ? `${p.total} observaciones: ` : null, dotted(said)) : null,
              // What was set aside and what was never seen are different things, and are said apart.
              p.deferred
                ? h("p", { class: "close-line" }, p.deferred === 1 ? "Queda 1 para después. " : `Quedan ${p.deferred} para después. `, h("span", { class: "quiet" }, "El libro sigue en curso mientras tanto: nadie le obliga a decidir lo que no tiene claro. "), link(`#/libro/${bookId}/revisar/${find("deferred") + 1}`, p.deferred === 1 ? "Ver la que dejó para después" : "Ver las que dejó para después"))
                : null,
              p.again && unseen
                ? h("p", { class: "close-line" }, p.again === 1 ? "1 decisión suya necesita revisarse. " : `${p.again} decisiones suyas necesitan revisarse. `, h("span", { class: "quiet" }, "El análisis cambió después de que usted decidiera. "), link(`#/libro/${bookId}/revisar/${Math.max(find("stale"), find("failed")) + 1}`, "Volver a mirarla"))
                : null,
              p.open ? h("div", { class: "state-actions" }, h("a", { class: "btn primary large", href: `#/libro/${bookId}/revisar` }, "Continuar la revisión")) : null,
              !p.open && p.decided ? h("p", { class: "close-links" }, link(`#/libro/${bookId}/revisar/1`, "Repasar sus decisiones")) : null,
            ],
    );

    reportBox.hidden = decides && p.open > 0;
    clear(
      finish,
      finished || (decides && !p.open && p.deferred && report === "decided")
        ? h("div", { class: "state-actions" }, h("button", { class: "btn primary large", type: "button", onclick: nextBook }, "Siguiente libro"), h("a", { class: "btn quiet", href: "#/biblioteca" }, "Volver a la biblioteca"))
        : null,
      h("p", { class: "book-tools" }, h("button", { class: "link with-icon", type: "button", onclick: (e) => printReport(app, session, e.currentTarget) }, icon("print", 18), h("span", {}, decides ? "Imprimir el informe con sus decisiones" : "Imprimir el informe"))),
    );
  }

  clear(reportBox, h("h2", { id: "close-report-title", class: decides ? "label" : "sr" }, decides ? "Sobre el informe en conjunto" : "Decisión final sobre el informe"), panel.notice, panel.hasBar ? panel.bar : null, panel.detail);
  clear(box, h("a", { class: "back", href: `#/libro/${bookId}` }, icon("back", 18), h("span", { class: "back-text", lang: titleLang(source) }, title)), heading, summary, reportBox, finish);
  heading.setAttribute("tabindex", "-1");
  paint();
  announce(`Cierre · ${title}`, heading);
  view.onLeave(session.subscribe(() => (paint(), panel.refresh())));
}
