// The decision. Three buttons of equal weight and identical structure, no default, no confirmation dialog.
// It has three parts, which the host screen places:
//   bar     the question and the buttons (pinned to the bottom of an observation); absent for readers
//   notice  what the person must know before deciding again (the analysis changed, a save failed)
//   detail  what does not belong in the bar: the person's note and what other people decided
// Repainting never strands the keyboard: nothing is redrawn unless what it shows changed, and focus returns
// to the same control (data-focus) or to the logical next one.

import { DECIDE, ROLE_AS_AUTHOR, claimWords } from "../copy.js";
import { clear, fmtDate, h } from "../dom.js";
import { setDraft } from "../store.js";

const MAX = 2000;
let serial = 0;

/**
 * target: { kind: "claim" | "book", type, id, hash }
 * onDecided(key, decision): called after the person decides (the host advances and shows «Guardado · Deshacer»).
 * next: { label, run } — the single main button shown once this target is decided.
 */
export function decidePanel(app, session, target, { onDecided, onWithdrawn, next }) {
  const words = target.kind === "claim" ? claimWords(target.class) : DECIDE[target.kind];
  const uid = `d${++serial}`;
  const bar = h("section", { class: "decide", "aria-label": "Su decisión" });
  const notice = h("div", { class: "decide-notice" });
  const detail = h("section", { class: "decide-detail", "aria-label": "Decisiones registradas" });
  const canDecide = app.can("review.submit");
  const hasBar = canDecide && !!target.hash;
  const key = `${target.type}:${target.id}`;
  const roots = [bar, notice, detail];
  let changing = false;
  let composing = null; // decision id being composed
  let peekOpen = false;
  let withdrawing = false; // "ask" while the inline confirmation is shown, "busy" while it is sent
  let withdrawError = "";
  let reviewsFailed = false;
  let last = "";

  const said = (d) => words.said[d] ?? d;
  const find = (focusKey) => roots.map((r) => r.querySelector(`[data-focus="${focusKey}"]`)).find(Boolean);
  const setTheDraft = (draft) => setDraft(session.id, target.type, target.id, draft);

  function entry(who, d, extra) {
    return h(
      "li",
      {},
      h("p", { class: "others-line" }, h("span", { class: "others-who" }, who), h("strong", {}, said(d.decision)), h("span", { class: "others-when" }, fmtDate(d.at)), d.stale ? h("span", { class: "others-when" }, "sobre una versión anterior del análisis") : null),
      d.comment ? h("p", { class: "note" }, d.comment) : null,
      extra,
    );
  }
  const othersList = (list) =>
    list.length
      ? h("ul", { class: "others" }, list.map((d) => entry(d.final ? (d.reviewer?.label ? `Decisión final · ${d.reviewer.label}` : "Decisión final") : d.reviewer?.label || ROLE_AS_AUTHOR[d.reviewer?.role] || "Otra persona", d)))
      : null;

  // ---------------------------------------------------------------- the three states of the bar

  function paintReadOnly() {
    const finals = session.others(target.type, target.id).filter((d) => d.final);
    clear(notice, canDecide ? h("div", { class: "strip" }, h("p", {}, "Esta observación no se puede decidir todavía: al análisis le falta un dato. Avise a la persona responsable de la biblioteca.")) : null);
    clear(
      detail,
      h("h2", { class: "label" }, "Decisión final"),
      !session.reviewsLoaded && !reviewsFailed
        ? h("p", { class: "quiet-note" }, "Cargando…")
        : finals.length
          ? h("ul", { class: "others" }, finals.map((d) => entry(d.reviewer?.label || "La persona responsable", d)))
          : h("p", { class: "quiet-note" }, reviewsFailed ? "No se pudieron cargar las decisiones." : "Todavía no hay una decisión final."),
    );
  }

  function paintWaiting() {
    clear(notice);
    clear(detail);
    clear(bar, h("p", { class: "bar-wait", role: "status" }, "Cargando sus decisiones…"));
  }

  /** «Retirar mi decisión»: confirmed in place, never in a dialog. */
  function paintWithdraw(m) {
    clear(notice);
    const busy = withdrawing === "busy";
    clear(
      bar,
      h(
        "div",
        { class: "withdraw", role: "group", "aria-label": "Retirar mi decisión" },
        h(
          "div",
          { class: "withdraw-text" },
          h("p", { class: "withdraw-title" }, `¿Retirar su decisión («${DECIDE.short[m.decision] ?? said(m.decision)}»)?`),
          h("p", { class: "rule", role: "status" }, withdrawError || (target.kind === "book" ? "El informe volverá a quedar sin su decisión. " : "La observación volverá a quedar sin decidir. ") + (app.role === "owner" ? "El historial se conserva." : "La persona responsable conserva el historial.")),
        ),
        h(
          "div",
          { class: "compose-actions" },
          h("button", { class: "btn quiet", type: "button", "data-focus": "withdraw-no", "aria-disabled": busy ? "true" : null, onclick: () => {
            if (busy) return;
            withdrawing = false;
            withdrawError = "";
            render("withdraw");
          } }, "No retirar"),
          h("button", { class: "btn", type: "button", "data-focus": "withdraw-yes", "aria-disabled": busy ? "true" : null, onclick: async () => {
            if (busy) return;
            withdrawing = "busy";
            withdrawError = "";
            render("withdraw-yes");
            try {
              await session.withdraw(target.type, target.id);
              withdrawing = false;
              render(`choice-${words.options[0].id}`);
              onWithdrawn?.();
            } catch (err) {
              withdrawing = "ask";
              withdrawError = err?.code === "forbidden" ? "Su invitación no permite retirar decisiones." : "No se pudo retirar: la biblioteca no respondió. Su decisión sigue guardada. Puede intentarlo de nuevo.";
              render("withdraw-yes");
            }
          } }, busy ? "Un momento…" : "Sí, retirar"),
        ),
      ),
    );
  }

  function paintDone(m) {
    if (withdrawing) return paintWithdraw(m);
    const others = session.others(target.type, target.id);
    clear(notice);
    clear(
      bar,
      h(
        "div",
        { class: "mine" },
        h(
          "p",
          { class: "mine-line" },
          h("span", { class: "label" }, "Su decisión"),
          h("strong", {}, said(m.decision)),
          h("span", { class: "mine-when" }, fmtDate(m.at)),
          h(
            "span",
            { class: "mine-links" },
            m.state === "held" ? h("button", { class: "link", type: "button", "data-focus": "undo", onclick: () => (session.undo(key), render("choice-agree")) }, "Deshacer") : null,
            h("button", { class: "link", type: "button", "data-focus": "change", onclick: () => ((changing = true), render(`choice-${words.options[0].id}`)) }, "Cambiar"),
            !m.comment && m.decision === "agree" ? h("button", { class: "link", type: "button", "data-focus": "add-note", onclick: () => api.compose("agree") }, "Añadir una nota") : null,
            m.state !== "sending" ? h("button", { class: "link", type: "button", "data-focus": "withdraw", onclick: () => ((withdrawing = "ask"), (withdrawError = ""), render("withdraw-no")) }, "Retirar mi decisión") : null,
          ),
        ),
        next ? h("button", { class: "btn primary", type: "button", "data-focus": "next", onclick: next.run }, next.label) : null,
      ),
    );
    const waiting = m.decision === "defer" ? (target.kind === "book" ? "Mientras no decida, el libro sigue en curso." : "Queda para después. El libro sigue en curso hasta que la decida.") : m.decision === "request_more_review" ? "Su petición llega a la persona responsable de la biblioteca." : "";
    // The bar already shows the decision; here only what it cannot show: the note, or what happens next.
    const own = m.comment || waiting ? entry("Usted", m, waiting ? h("p", { class: "quiet-note" }, waiting) : null) : null;
    const hasFinal = app.role !== "owner" && others.some((d) => d.final);
    clear(
      detail,
      own || others.length ? h("h2", { class: "label" }, target.kind === "book" ? "Decisiones sobre el informe" : "Decisiones sobre esta observación") : null,
      own ? h("ul", { class: "others" }, own) : null,
      othersList(others),
      hasFinal ? h("p", { class: "quiet-note" }, "La persona responsable ya tomó la decisión final. Si usted cambia la suya, también la verá.") : null,
    );
  }

  function submit(decision, comment = "") {
    changing = false;
    composing = null;
    const k = session.decide({ type: target.type, id: target.id, hash: target.hash, decision, comment });
    onDecided?.(k, decision);
  }

  function paintAsk(m) {
    const draft = session.draft(target.type, target.id);
    // Reopen what the person was writing; a bare «Sí» that failed to save needs no note field.
    if (composing === null && !changing && draft?.decision && (draft.text || words.options.find((o) => o.id === draft.decision)?.required)) composing = draft.decision;
    const option = words.options.find((o) => o.id === composing);
    const required = !!option?.required;
    const prompt = option?.prompt ?? DECIDE.notePrompt[composing] ?? "Nota (opcional)";

    // ---- what to know before deciding again
    let strip = null;
    if (m?.state === "failed") {
      strip = h(
        "div",
        { class: "strip warn", role: "alert" },
        h("p", {}, h("strong", {}, "No se pudo guardar su decisión"), ` («${DECIDE.short[m.decision] ?? said(m.decision)}»). `, m.comment ? "Su nota sigue aquí." : "No se ha perdido: se volverá a enviar."),
        h("button", { class: "btn", type: "button", "data-focus": "retry", onclick: () => session.retry(key) }, "Reintentar"),
      );
    } else if (m?.stale) {
      strip = h(
        "div",
        { class: "strip" },
        h(
          "p",
          {},
          target.kind === "book" ? "El informe se actualizó" : "El análisis de esta observación se actualizó",
          ` después de su decisión del ${fmtDate(m.at)}. Su decisión anterior fue `,
          h("em", {}, DECIDE.short[m.decision] ?? said(m.decision)),
          ". ¿Sigue valiendo?",
        ),
        m.comment ? h("p", { class: "note" }, m.comment) : null,
        m.comment
          ? h("button", { class: "link", type: "button", "data-focus": "reuse", onclick: () => {
              setTheDraft({ decision: m.decision, text: m.comment });
              composing = m.decision;
              render("note");
            } }, "Reutilizar esta nota")
          : null,
      );
    } else if (draft?.changed) {
      strip = h("div", { class: "strip" }, h("p", {}, "El análisis se actualizó antes de que su decisión se guardara. ", draft.text ? "Su nota sigue aquí. " : "", "Mire de nuevo la observación y decida."));
    } else if (reviewsFailed) {
      strip = h("div", { class: "strip" }, h("p", {}, "No se pudieron cargar sus decisiones anteriores. Puede decidir igualmente."), h("button", { class: "btn", type: "button", "data-focus": "retry", onclick: watchReviews }, "Reintentar"));
    }
    clear(notice, strip);

    // ---- the three answers
    const noteId = `${uid}-note`;
    const choices = h(
      "div",
      { class: "choices" },
      words.options.map((o) =>
        h(
          "button",
          {
            type: "button",
            class: `choice ${composing === o.id ? "is-chosen" : ""}`,
            "data-focus": `choice-${o.id}`,
            "aria-expanded": o.required ? String(composing === o.id) : null,
            "aria-controls": o.required && composing === o.id ? `${uid}-compose` : null,
            onclick: () => {
              if (!o.required && composing !== o.id) return submit(o.id);
              composing = composing === o.id ? null : o.id;
              if (composing === null) setTheDraft(null);
              render(composing ? "note" : `choice-${o.id}`);
            },
          },
          h("span", { class: "choice-main" }, o.main),
          h("span", { class: "choice-sub" }, h("span", { class: "sr" }, ", "), o.sub),
        ),
      ),
    );

    let compose = null;
    if (composing) {
      const hintId = `${uid}-hint`;
      const area = h("textarea", { id: noteId, rows: "3", maxlength: String(MAX), "data-focus": "note", "aria-required": required ? "true" : null, "aria-describedby": hintId });
      area.value = draft?.decision === composing ? (draft.text ?? "") : m?.decision === composing ? (m.comment ?? "") : "";
      const hint = h("p", { class: "field-hint", id: hintId, role: "status" });
      const counter = h("p", { class: "field-hint counter" });
      const isRequest = composing === "request_more_review";
      const save = h("button", { class: "btn primary", type: "button", "data-focus": "save", onclick: () => {
        if (required && !area.value.trim()) {
          hint.textContent = "Escriba una nota para guardar.";
          return area.focus();
        }
        submit(composing, area.value);
      } }, isRequest ? "Pedir otra opinión" : "Guardar");
      const sync = () => {
        const empty = !area.value.trim();
        // «Guardar» stays reachable with the keyboard; it explains itself when pressed too early.
        if (required && empty) save.setAttribute("aria-disabled", "true");
        else save.removeAttribute("aria-disabled");
        if (!empty) hint.textContent = "";
        const len = area.value.length;
        counter.hidden = len < 1800;
        counter.textContent = len >= 1800 ? `${len} de ${MAX} caracteres${len >= MAX ? ": no cabe más" : ""}` : "";
        if (len >= MAX) hint.textContent = "La nota llegó al máximo de 2000 caracteres.";
        setTheDraft({ decision: composing, text: area.value });
      };
      area.addEventListener("input", sync);
      sync();
      const back = words.options.some((o) => o.id === composing) ? `choice-${composing}` : "out-request";
      compose = h(
        "div",
        { class: "compose", id: `${uid}-compose` },
        h("label", { for: noteId }, prompt),
        area,
        h(
          "div",
          { class: "compose-foot" },
          h("div", { class: "compose-hints" }, hint, counter),
          h(
            "div",
            { class: "compose-actions" },
            h("button", { class: "btn quiet", type: "button", "data-focus": "cancel", onclick: () => {
              setTheDraft(null);
              composing = null;
              render(back);
            } }, "Cancelar"),
            save,
          ),
        ),
      );
    }

    clear(
      bar,
      h("div", { class: "ask" }, words.claimed ? h("p", { class: "claimed" }, words.claimed) : null, h("p", { class: "question" }, words.question), h("p", { class: "rule" }, words.rule), app.role === "owner" ? h("p", { class: "rule" }, "Su decisión es la final para esta biblioteca.") : null),
      choices,
      compose,
      h(
        "p",
        { class: "ways-out" },
        h("button", { class: "link", type: "button", "data-focus": "out-defer", onclick: () => submit("defer") }, "Decidir después"),
        h("span", { "aria-hidden": "true" }, " · "),
        h("button", { class: "link", type: "button", "data-focus": "out-request", onclick: () => {
          composing = "request_more_review";
          render("note");
        } }, "Pedir otra opinión"),
        changing ? [h("span", { "aria-hidden": "true" }, " · "), h("button", { class: "link", type: "button", "data-focus": "keep", onclick: () => ((changing = false), (composing = null), render("change")) }, "No cambiar")] : null,
      ),
    );
    bar.classList.toggle("composing", !!composing);

    // What the reviewers said is reading before deciding: it lives in the page, not in the bar.
    const before = app.role === "owner" ? session.others(target.type, target.id) : [];
    const peek = before.length
      ? h("details", { class: "inline-fold peek", open: peekOpen }, h("summary", { "data-focus": "peek" }, h("span", {}, `Ver lo que dijeron los revisores (${before.length})`)), othersList(before))
      : null;
    peek?.addEventListener("toggle", () => (peekOpen = peek.open));
    clear(detail, peek);
  }

  // ---------------------------------------------------------------- painting, without disturbing the keyboard

  function signature() {
    const m = session.mine(target.type, target.id);
    const draft = session.draft(target.type, target.id);
    const others = session.others(target.type, target.id);
    return JSON.stringify([session.reviewsLoaded, reviewsFailed, m?.decision, m?.state, m?.stale, m?.at, m?.comment, changing, composing, withdrawing, withdrawError, others.length, others.filter((d) => d.final).length, !!draft?.changed]);
  }

  function paint() {
    bar.classList.remove("composing");
    bar.hidden = !hasBar;
    if (!hasBar) return paintReadOnly();
    const m = session.mine(target.type, target.id);
    if (!m) withdrawing = false;
    if (!m && !session.reviewsLoaded && !reviewsFailed) return paintWaiting();
    if (m && !m.stale && m.state !== "failed" && !changing) return paintDone(m);
    paintAsk(m);
  }

  /** Repaint. `focusKey`, when given, is where the keyboard should land (the action decided it). */
  function render(focusKey) {
    const active = document.activeElement;
    const inside = roots.some((r) => r.contains(active));
    const want = focusKey ?? (inside ? active.dataset?.focus : null);
    paint();
    last = signature();
    if (!inside && !focusKey) return;
    const target_ = (want && find(want)) || (inside ? bar.querySelector("button, textarea") : null);
    target_?.focus({ preventScroll: true });
  }

  function watchReviews() {
    reviewsFailed = false;
    session.loadReviews().then(
      () => api.refresh(),
      () => ((reviewsFailed = true), render()),
    );
    render();
  }

  const api = {
    bar,
    notice,
    detail,
    hasBar,
    /** Called whenever the session changes. Redraws only if what this panel shows changed. */
    refresh() {
      if (signature() === last) return;
      // Do not disturb someone who is typing: their note is safe as a draft, and the panel catches up after.
      if (bar.contains(document.activeElement) && document.activeElement?.tagName === "TEXTAREA") return;
      render();
    },
    /** Reopen the form with a decision chosen (used by «Añadir una nota»). */
    compose(decision) {
      changing = true;
      composing = decision;
      render("note");
    },
  };

  if (session.reviewsLoaded) render();
  else watchReviews();
  return api;
}
