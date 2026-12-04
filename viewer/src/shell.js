// The frame around every screen: header, router, loading and problem states, the «Guardado · Deshacer» notice.

import { clear, h, icon } from "./dom.js";

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ header

export function renderHeader(app) {
  // The header shows only the person's name. What they can do is explained in «Ayuda».
  const state = h("span", { class: "who-state" });
  const who = h(
    "button",
    { class: "who", type: "button", "aria-haspopup": "dialog", onclick: () => app.openHelp() },
    app.name ? h("span", { class: "who-name" }, app.name) : h("span", { class: "who-name" }, "Ayuda"),
    state,
    h("span", { class: "sr" }, ". Abrir la ayuda"),
  );
  const unsent = h("button", { class: "unsent", type: "button", hidden: true, onclick: () => app.retryUnsent?.() });
  const top = $("top");
  clear(
    top,
    h(
      "div",
      { class: "top-in" },
      // Two places: the library (its name, the start page) and, for those who have it, the overview.
      h(
        "nav",
        { "aria-label": "Secciones" },
        h("a", { class: "brand", href: "#/biblioteca", title: app.libraryName, "data-nav": "library" }, icon("library", 22), h("span", { class: "brand-name" }, app.libraryName)),
        app.hasOverview ? h("a", { href: "#/panorama", "data-nav": "overview" }, icon("overview", 22), h("span", {}, "Panorama")) : null,
      ),
      unsent,
      h("button", { class: "help-link", type: "button", "aria-haspopup": "dialog", "aria-label": "Ayuda", onclick: () => app.openHelp() }, h("span", { class: "help-word" }, "Ayuda"), icon("help", 22)),
      who,
    ),
  );
  top.hidden = false;
  // Nothing is shown while the library answers; words (not a colour) appear when it does not.
  app.setConnection = (value) => {
    app.connection = value;
    state.textContent = value === "silent" ? "Sin respuesta" : "";
    who.classList.toggle("silent", value === "silent");
  };
  app.setConnection(app.connection ?? "ok");
  app.setUnsent = (count) => {
    unsent.hidden = !count;
    clear(unsent, icon("refresh", 16), count === 1 ? "1 decisión sin guardar · Reintentar" : `${count} decisiones sin guardar · Reintentar`);
  };
  app.setUnsent(app.unsentCount?.() ?? 0);
}

export function markNav(section) {
  for (const a of document.querySelectorAll("#top [data-nav]")) {
    if (a.dataset.nav === section) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

/** Set the tab title and move focus to the screen's heading, so keyboards and screen readers follow. */
export function announce(title, heading) {
  document.title = title ? `${title} · Veritas` : "Veritas";
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

// ------------------------------------------------------------------ loading and problems

export function skeleton(kind = "page") {
  const line = (cls) => h("div", { class: `sk ${cls}` });
  const shapes = {
    page: [line("sk-title"), line("sk-sub"), line("sk-card"), line("sk-p"), line("sk-p"), line("sk-p short")],
    home: [line("sk-title"), line("sk-card"), line("sk-p short")],
    rows: [line("sk-row"), line("sk-row"), line("sk-row"), line("sk-row"), line("sk-row")],
    panels: [line("sk-sub"), h("div", { class: "sk-two" }, line("sk-panel"), line("sk-panel")), line("sk-bar")],
  };
  return h("div", { class: `skeleton skeleton-${kind}`, "aria-hidden": "true" }, shapes[kind]);
}

const silent = (err) => err?.code === "timeout" || err?.code === "no_relay";

/**
 * Show a skeleton while `task` runs, then `render(result)`. Slow answers get a quiet note; no answer gets
 * a plain explanation with «Reintentar». The automatic retry every 30 seconds changes one status line only:
 * it never redraws the message or moves the focus.
 */
export function load(app, view, container, { kind, task, render, home = true }) {
  let slow, auto;
  view.onLeave(() => {
    clearTimeout(slow);
    clearTimeout(auto);
  });
  const opts = (note) => ({ alive: () => view.alive, onPause: () => note && (note.textContent = "Un momento…") });
  const fail = (err, focus) => {
    const status = h("p", { class: "wait-note", role: "status" });
    const box = problem(app, err, { retry: () => run(true), home, status });
    clear(container, box);
    if (focus) box.querySelector("button, a")?.focus({ preventScroll: true });
    if (silent(err)) schedule(status);
  };
  const schedule = (status) => {
    clearTimeout(auto);
    auto = setTimeout(async () => {
      if (!view.alive) return;
      status.textContent = "Intentándolo de nuevo…";
      try {
        const result = await task(opts(null));
        if (!view.alive) return;
        clear(container);
        render(result);
      } catch (err) {
        if (!view.alive) return;
        if (silent(err)) {
          status.textContent = "Sigue sin respuesta. Se volverá a intentar en 30 segundos.";
          schedule(status);
        } else fail(err, false);
      }
    }, 30_000);
  };
  const run = async (byHand = false) => {
    clearTimeout(auto);
    const note = h("p", { class: "wait-note", role: "status" });
    clear(container, skeleton(kind), note);
    slow = setTimeout(() => (note.textContent = "Tarda más de lo normal…"), 4000);
    try {
      const result = await task(opts(note));
      clearTimeout(slow);
      if (!view.alive) return;
      clear(container);
      render(result);
    } catch (err) {
      clearTimeout(slow);
      if (!view.alive || err?.code === "cancelled") return;
      fail(err, byHand);
    }
  };
  return run();
}

/** A problem, said where it happened: what happened, whether anything was lost, what to do. */
export function problem(app, err, { retry, home = true, status = null } = {}) {
  const code = err?.code;
  const lib = app.libraryRef;
  const back = home ? h("a", { class: "btn quiet", href: "#/biblioteca" }, "Volver a la biblioteca") : null;
  const again = retry ? h("button", { class: "btn primary", type: "button", "data-focus": "retry", onclick: retry }, "Reintentar") : null;
  let title, body, actions;
  if (silent(err)) {
    title = `No se pudo conectar con ${lib}.`;
    body = "No hemos recibido respuesta de la biblioteca. Puede que el equipo donde se guarda no esté conectado. Las decisiones que ya guardó no se pierden.";
    actions = [again];
  } else if (code === "no_library") {
    title = "Esta biblioteca aún está vacía.";
    body = "La persona responsable todavía no ha cargado los libros.";
    actions = [again];
  } else if (code === "forbidden") {
    title = "Su invitación no permite esta acción.";
    body = "Si cree que debería poder hacerlo, hable con la persona responsable de la biblioteca.";
    actions = [h("a", { class: "btn primary", href: "#/biblioteca" }, "Volver a la biblioteca")];
  } else if (code === "not_found") {
    title = "Este libro no está disponible.";
    body = "Puede que ya no esté en la biblioteca o que todavía no tenga informe.";
    actions = [h("a", { class: "btn primary", href: "#/biblioteca" }, "Ir a la biblioteca")];
  } else if (code === "too_large") {
    title = "Este informe es demasiado grande para enviarlo.";
    body = "No es culpa suya. Avise a la persona responsable de la biblioteca.";
    actions = [back];
  } else {
    title = "Algo no salió bien.";
    body = "No es culpa suya. Puede intentarlo de nuevo; lo que ya guardó sigue guardado.";
    actions = [again, back];
  }
  return h("div", { class: "state", role: "alert" }, h("h2", {}, title), h("p", {}, body), h("div", { class: "state-actions" }, actions), status);
}

/** An empty or informative state (not an error). */
export function emptyState(title, body, ...actions) {
  return h("div", { class: "state" }, h("h2", {}, title), body ? h("p", {}, body) : null, actions.length ? h("div", { class: "state-actions" }, actions) : null);
}

// ------------------------------------------------------------------ notice (toast)

let live = null; // the notice on screen: { dismiss }
let slot = null; // where notices go while a screen offers a place of its own (beside its decision bar)

/** A screen with a decision bar hands over an element placed just before the bar, in the page and in the tab order. */
export function setToastSlot(el) {
  slot = el;
  if (live) el.append(live.box); // a notice raised while the screen was changing follows to the new screen
  return () => {
    if (slot !== el) return;
    slot = null;
    if (live && el.contains(live.box)) $("toast").append(live.box);
  };
}

/**
 * One notice at a time. `actions` are { label, run }. `ms: 0` keeps it until dismissed.
 * The countdown pauses while the notice has the focus or the pointer over it.
 */
export function toast({ text, actions = [], ms = 6000, tone = "", spoken = "" }) {
  live?.dismiss();
  const region = slot?.isConnected ? slot : $("toast");
  let timer = null;
  let left = ms;
  let since = 0;
  const me = { dismiss, box: null };
  function dismiss() {
    clearTimeout(timer);
    if (box.isConnected) box.remove();
    if (live === me) live = null;
  }
  const bar = ms ? h("span", { class: "toast-timer", "aria-hidden": "true" }) : null;
  const box = h(
    "div",
    { class: `toast ${tone}`, role: tone === "warn" ? "alert" : null },
    tone === "ok" ? icon("check", 18) : null,
    h("span", { class: "toast-text" }, text, spoken ? h("span", { class: "sr" }, ` ${spoken}`) : null),
    actions.map((a) => h("button", { type: "button", class: "toast-action", onclick: () => (dismiss(), a.run()) }, a.label)),
    h("button", { type: "button", class: "toast-close", "aria-label": "Cerrar aviso", onclick: dismiss }, icon("close", 18)),
    bar,
  );
  const start = () => {
    if (!ms || timer) return;
    since = Date.now();
    timer = setTimeout(dismiss, left);
    box.classList.remove("paused");
  };
  const pause = () => {
    if (!ms || !timer) return;
    clearTimeout(timer);
    timer = null;
    left = Math.max(1500, left - (Date.now() - since));
    box.classList.add("paused");
  };
  const resumeIfFree = () => !box.matches(":hover") && !box.contains(document.activeElement) && start();
  box.addEventListener("pointerenter", pause);
  box.addEventListener("pointerleave", resumeIfFree);
  box.addEventListener("focusin", pause);
  box.addEventListener("focusout", () => setTimeout(resumeIfFree, 0));
  if (bar) bar.style.animationDuration = `${ms}ms`;
  me.box = box;
  clear(region, box);
  live = me;
  start();
  return dismiss;
}
export const clearToast = () => live?.dismiss();

// ------------------------------------------------------------------ router

/**
 * routes: [[regexp, (view, ...groups) => void]]. A view object is handed to each screen:
 * view.el (where to render), view.alive, view.onLeave(fn).
 */
export function startRouter(app, routes) {
  let current = null;
  const main = $("main");
  const go = () => {
    const path = location.hash.replace(/^#/, "") || "/";
    if (current) {
      current.alive = false;
      for (const fn of current.leave) fn();
    }
    const view = { el: main, alive: true, leave: [], onLeave: (fn) => view.leave.push(fn), path };
    current = view;
    app.onRoute?.(path);
    clear(main);
    main.className = "";
    window.scrollTo(0, 0);
    for (const [re, handler] of routes) {
      const m = path.match(re);
      if (m) return handler(view, ...m.slice(1));
    }
    location.replace("#/");
  };
  window.addEventListener("hashchange", go);
  app.rerender = go;
  go();
}
