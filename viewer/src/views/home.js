// Inicio: what do I do now, how far along am I, is anything urgent. One main button: «Continuar».

import { estimate, greeting, totalObservations } from "../copy.js";
import { append, dotted, h, icon, n, titleLang } from "../dom.js";
import { announce, load, markNav } from "../shell.js";

export function home(app, view) {
  markNav("home");
  app.lastList = null;
  view.el.className = "page";
  const box = h("div", {});
  view.el.append(box);
  load(app, view, box, {
    kind: "home",
    home: false,
    task: (opts) => app.api.call("me.summary", {}, opts),
    render: (s) => render(app, box, s),
  });
}

function render(app, box, s) {
  const name = s.name || app.name;
  const heading = h("h1", { class: "greeting" }, name ? `${greeting()}, ${name}.` : `${greeting()}.`);
  const b = s.books ?? {};
  append(box, [heading, s.next ? nextCard(app, s.next) : allDone(b), progressLine(b), attention(app, s)]);
  announce("Inicio", heading);
}

function nextCard(app, row) {
  const m = row.mine ?? {};
  const total = m.observations ?? totalObservations(row.conflicts);
  const started = m.status === "in_progress" || m.stale > 0;
  const left = Math.max(0, total - (m.decided ?? 0));
  const meta = total
    ? dotted(n(total, "observación", "observaciones"), app.vocab.classCounts({ contradiction: row.conflicts?.contradiction }), estimate(left))
    : "Sin observaciones: solo falta su opinión sobre el informe";
  const changed = m.stale > 0 || m.report_stale;
  return h(
    "section",
    { class: "next-card", "aria-labelledby": "next-title" },
    h("p", { class: "eyebrow" }, "Siguiente"),
    h("h2", { id: "next-title", class: "next-title", lang: titleLang(row) }, row.title),
    h("p", { class: "next-author" }, (row.authors ?? []).join(", ")),
    h("p", { class: "next-meta" }, meta),
    // Said calmly and in ink: nothing was lost, there is simply something to look at again.
    changed ? h("p", { class: "next-changed" }, icon("refresh", 16), "El análisis se actualizó después de una decisión suya. Conviene volver a mirarla.") : null,
    h(
      "div",
      { class: "next-foot" },
      started && total ? h("div", { class: "next-progress" }, h("span", {}, dotted(`Lleva ${m.decided ?? 0} de ${total}`, m.deferred ? `${m.deferred} para después` : null)), meter(m.decided ?? 0, total)) : h("span", {}),
      h("a", { class: "btn primary large", href: started ? `#/libro/${row.id}/revisar` : `#/libro/${row.id}` }, "Continuar"),
    ),
  );
}

/** A thin, purely decorative bar; the words beside it carry the meaning. */
export function meter(value, total) {
  const bar = h("span", { class: "meter", "aria-hidden": "true" }, h("span", { class: "meter-fill" }));
  bar.firstChild.style.width = `${total ? Math.round((value / total) * 100) : 0}%`;
  return bar;
}

function allDone(b) {
  const any = (b.done ?? 0) > 0;
  return h(
    "section",
    { class: "next-card done" },
    h("p", { class: "eyebrow" }, "Siguiente"),
    h("h2", { class: "next-title" }, any ? "No queda ningún libro por revisar." : "Todavía no hay libros con informe."),
    h("p", { class: "next-meta" }, any ? "Gracias por su trabajo. Si la biblioteca recibe libros o informes nuevos, aparecerán aquí." : "Cuando la biblioteca tenga libros analizados, aparecerán aquí."),
    h("div", { class: "next-foot" }, h("span", {}), h("a", { class: "btn primary large", href: "#/biblioteca" }, "Ver la biblioteca")),
  );
}

function progressLine(b) {
  const part = (count, one, many) => [h("strong", {}, String(count ?? 0)), ` ${count === 1 ? one : many}`];
  return h(
    "section",
    { class: "progress-line", "aria-label": "Su avance" },
    h("h2", { class: "label" }, "Su avance"),
    h("p", {}, part(b.done, "libro revisado", "libros revisados"), h("span", { class: "sep" }, " · "), part(b.in_progress, "en curso", "en curso"), h("span", { class: "sep" }, " · "), part(b.pending, "por revisar", "por revisar")),
  );
}

function attention(app, s) {
  // [tone of the observation type, or null when the line is about the state of the work; text; link]
  const lines = [];
  if (s.stale_decisions > 0) {
    lines.push([null, s.stale_decisions === 1 ? "1 decisión suya necesita revisarse" : `${s.stale_decisions} decisiones suyas necesitan revisarse`, "#/biblioteca/desactualizadas"]);
  }
  if (app.role === "owner" && s.awaiting_final > 0) {
    lines.push([null, s.awaiting_final === 1 ? "1 observación espera su decisión final" : `${s.awaiting_final} observaciones esperan su decisión final`, "#/biblioteca/atencion"]);
  }
  if (s.contradiction_books_open > 0) {
    lines.push(["red", s.contradiction_books_open === 1 ? "La IA señaló una posible contradicción en 1 libro" : `La IA señaló una posible contradicción en ${s.contradiction_books_open} libros`, "#/biblioteca/contradicciones"]);
  }
  if (!lines.length) return null;
  return h(
    "section",
    { class: "attention", "aria-labelledby": "attention-title" },
    h("h2", { id: "attention-title", class: "label" }, "Requiere atención"),
    h(
      "ul",
      {},
      lines.slice(0, 3).map(([tone, text, href]) =>
        h("li", {}, h("a", { href }, tone ? h("span", { class: `type-dot tone-${tone}`, "aria-hidden": "true" }) : null, h("span", { class: "attention-text" }, text), h("span", { class: "attention-go" }, "Ver", icon("next", 16)))),
      ),
    ),
  );
}
