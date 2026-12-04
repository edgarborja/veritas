// Leer el libro: the book's own text, laid out to fill the window like an e-reader: one column on a narrow screen,
// two side by side on a wide one, and no scrolling up and down. «Anterior» and «Siguiente» turn a whole screen.
//
// The text arrives one block at a time (`book.text`, about a half-letter page per message). Blocks are kept one after
// another in a single flow cut into columns of the window's height, so a screen is always full and a paragraph that
// runs on to the next block reads as one paragraph. Blocks are fetched ahead of the reader with `remember: false`; the
// block at the top of the screen is saved as the person's place (`book.text` with `remember`), so opening the reader
// again goes back there, as before. The text is what the analysis read (an automatic extraction), so it can carry
// extraction errors; it is shown as plain text, never as HTML, and kept apart from the AI's voice.

import { clear, dotted, h, icon, titleLang } from "../dom.js";
import { announce, load, markNav } from "../shell.js";

const AHEAD = 2; // screens of text kept loaded beyond the one shown

export function reader(app, view, bookId, nParam) {
  markNav(null);
  view.el.className = "page reading-page";
  const box = h("div", { class: "reading-box" });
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
  // A book not in Spanish is read in its Spanish machine translation when the library has one (`text_translation`).
  const translated = Boolean(s.text_translation);
  const flow = h("div", { class: "reading-flow", lang: translated ? "es" : titleLang(s) });
  const sheet = h("article", { class: "reading", "aria-label": `Texto de ${title}` }, h("div", { class: "reading-clip" }, flow));
  const prev = h("button", { class: "btn reading-step", type: "button", "aria-label": "Página anterior" }, icon("back", 20), h("span", {}, "Anterior"));
  const next = h("button", { class: "btn reading-step", type: "button", "aria-label": "Página siguiente" }, h("span", {}, "Siguiente"), icon("next", 20));
  const slider = h("input", { type: "range", class: "reading-range", min: "1", max: String(total), step: "1", value: "1", "aria-label": "Ir a otra parte del libro" });
  const sliderNote = h("span", { class: "reading-range-note", "aria-hidden": "true" });
  const nav = h("nav", { class: "reading-nav", "aria-label": "Avanzar en el libro" }, prev, h("label", { class: "reading-jump" }, slider, sliderNote), next);

  // The loaded run of blocks: [lo, hi], their pages, and the screen shown.
  let lo = 0, hi = -1, screen = 0;
  const meta = new Map(); // block -> { pdf, printed }
  let epoch = 0; // bumped by every jump: answers for an older run are dropped
  let saved = null; // the block last saved as the person's place
  let busy = false;
  let ready = false; // false while a jump loads its first screen: the page buttons wait for it

  const pages = (b) => {
    if (b?.printed) return b.printed[0] === b.printed[1] ? `p. ${b.printed[0]} del libro` : `pp. ${b.printed[0]}–${b.printed[1]} del libro`;
    if (b?.pdf) return b.pdf[0] === b.pdf[1] ? `página ${b.pdf[0]} del PDF` : `páginas ${b.pdf[0]}–${b.pdf[1]} del PDF`;
    return null;
  };

  // ---- the flow: one element per paragraph, each marked with the block it starts in
  const element = (p, k) => {
    const text = String(p.text ?? "");
    const el = p.kind === "heading" ? h("h2", { class: "reading-heading" }, text)
      : p.kind === "blockquote" ? h("blockquote", {}, text)
      : p.kind === "footnote" ? h("p", { class: "reading-note" }, text)
      : h("p", {}, text);
    el.dataset.block = String(k);
    return el;
  };
  const isPara = (el) => el?.tagName === "P" && !el.classList.contains("reading-note");
  const append = (b) => {
    const paras = b.paras ?? [];
    paras.forEach((p, i) => {
      // The rest of a paragraph that began in the block before joins it, so it reads as one paragraph.
      if (i === 0 && p.cont && p.kind === "paragraph" && isPara(flow.lastElementChild)) flow.lastElementChild.append(" " + String(p.text ?? ""));
      else flow.append(element(p, b.block));
    });
    hi = b.block;
  };
  const prepend = (b) => {
    const els = (b.paras ?? []).map((p) => element(p, b.block));
    const head = flow.firstElementChild;
    const last = (b.paras ?? []).at(-1);
    if (head && isPara(head) && head.dataset.cont === "1" && last?.kind === "paragraph" && els.length) {
      const into = els.at(-1);
      into.append(" " + head.textContent);
      head.remove(); // its text now ends the paragraph it continues
    }
    flow.prepend(...els);
    lo = b.block;
  };
  // Keeps the block's pages; says whether it opens with the rest of a paragraph from the block before (that
  // paragraph is joined to it if the block before is added later, going back).
  const put = (b) => {
    meta.set(b.block, { pdf: b.pdf, printed: b.printed });
    return !!b.paras?.[0]?.cont && b.paras[0].kind === "paragraph";
  };

  // ---- geometry: the flow is cut into columns as tall as the sheet; a screen is the sheet's width of columns
  const gap = () => parseFloat(getComputedStyle(flow).columnGap) || 0;
  const step = () => flow.clientWidth + gap();
  const offset = (el) => el.getBoundingClientRect().left - flow.getBoundingClientRect().left;
  const screens = () => {
    const last = flow.lastElementChild;
    if (!last) return 1;
    const right = last.getBoundingClientRect().right - flow.getBoundingClientRect().left;
    return Math.max(1, Math.ceil((right - 1) / step()));
  };
  const screenOf = (el) => Math.max(0, Math.floor((offset(el) + 1) / step()));
  const firstShown = () => {
    const left = screen * step();
    for (const el of flow.children) if (el.getBoundingClientRect().right - flow.getBoundingClientRect().left > left + 1) return el;
    return flow.lastElementChild;
  };

  const fit = () => {
    // The sheet takes the height left in the window under everything above it and above the buttons.
    const top = sheet.getBoundingClientRect().top + window.scrollY;
    const room = window.innerHeight - top - nav.offsetHeight - 16;
    sheet.style.height = `${Math.max(240, Math.floor(room))}px`;
  };
  const paint = () => {
    flow.style.transform = `translateX(${-screen * step()}px)`;
    const el = firstShown();
    const k = el ? Number(el.dataset.block) : lo;
    const n = screens();
    where.textContent = dotted(`Página ${k + 1} de ${total}`, pages(meta.get(k)), `${Math.round(((k + 1) / total) * 100)} %`);
    slider.value = String(k + 1);
    sliderNote.textContent = "";
    prev.disabled = screen <= 0 && lo <= 0;
    next.disabled = screen >= n - 1 && hi >= total - 1;
    history.replaceState(null, "", `#/libro/${session.id}/leer/${k + 1}`);
    if (k !== saved) save(k);
  };

  // ---- the text, one block per message
  const ask = (k, remember) =>
    app.api.call("book.text", { id: session.id, block: k, remember }, { alive: () => view.alive });
  let saving = null;
  const save = (k) => {
    saved = k;
    clearTimeout(saving);
    // The place is saved once the reader stops on a screen, not for every screen turned in a hurry.
    saving = setTimeout(() => ask(k, true).catch(() => { saved = null; }), 900);
  };
  const more = async (mine) => {
    // Keep AHEAD screens loaded beyond the one shown, so turning the page never shows a half-filled screen.
    while (view.alive && mine === epoch && hi < total - 1 && screens() - 1 - screen < AHEAD) {
      const b = await ask(hi + 1, false);
      if (!view.alive || mine !== epoch) return;
      put(b);
      append(b);
    }
  };
  const failed = (k, err) => {
    if (!view.alive || err?.code === "cancelled") return;
    where.textContent = "No se pudo cargar esta parte del libro.";
    clear(flow, h("p", {}, h("button", { class: "btn", type: "button", onclick: () => jump(k) }, "Volver a intentar")));
  };

  // Start a new run at block k (the place where the person left off, or where the slider points).
  const jump = async (k) => {
    const mine = ++epoch;
    ready = false;
    where.textContent = "Cargando…";
    try {
      const b = await app.api.call("book.text", k === undefined ? { id: session.id } : { id: session.id, block: k, remember: false }, { alive: () => view.alive && mine === epoch });
      if (!view.alive || mine !== epoch) return;
      clear(flow);
      lo = b.block;
      hi = b.block - 1;
      screen = 0;
      saved = k === undefined ? b.saved ?? null : saved;
      const cont = put(b);
      append(b);
      if (cont) flow.firstElementChild.dataset.cont = "1";
      fit();
      // Show the first screen as soon as it is full; the screens after it load while the person reads.
      while (view.alive && mine === epoch && hi < total - 1 && screens() < 2) {
        const nb = await ask(hi + 1, false);
        if (!view.alive || mine !== epoch) return;
        put(nb);
        append(nb);
      }
      if (mine !== epoch) return;
      ready = true;
      paint();
      more(mine).catch(() => {});
    } catch (err) {
      if (mine === epoch) failed(k ?? 0, err);
    }
  };

  const forward = async () => {
    if (busy || !ready) return;
    busy = true;
    const mine = epoch;
    try {
      if (screen >= screens() - 1) await more(mine);
      if (mine !== epoch || screen >= screens() - 1) return;
      screen++;
      paint();
      more(mine).catch((err) => failed(hi + 1, err));
    } catch (err) {
      failed(hi + 1, err);
    } finally {
      busy = false;
    }
  };
  const back = async () => {
    if (busy || !ready) return;
    busy = true;
    const mine = epoch;
    try {
      if (screen > 0) {
        screen--;
        paint();
        return;
      }
      if (lo <= 0) return;
      // At the start of the run: add the block before and show the screen that ends where this one began.
      const anchor = flow.firstElementChild;
      const b = await ask(lo - 1, false);
      if (!view.alive || mine !== epoch) return;
      const opens = flow.firstElementChild?.dataset.cont === "1";
      const cont = put(b);
      const keep = anchor.textContent;
      prepend(b);
      if (cont) flow.firstElementChild.dataset.cont = "1";
      // The anchor is where the shown screen began; when it joined the paragraph before, find that paragraph instead.
      const at = anchor.isConnected ? anchor : [...flow.children].find((el) => el.textContent.endsWith(keep)) ?? flow.lastElementChild;
      const startsScreen = !opens && Math.abs(offset(at) % step()) < 2 && at.getBoundingClientRect().top - flow.getBoundingClientRect().top < 2;
      const s = screenOf(at);
      screen = Math.max(0, startsScreen ? s - 1 : s);
      paint();
    } catch (err) {
      failed(lo - 1, err);
    } finally {
      busy = false;
    }
  };

  prev.onclick = () => back();
  next.onclick = () => forward();
  slider.addEventListener("input", () => (sliderNote.textContent = `Página ${slider.value} de ${total}`));
  slider.addEventListener("change", () => jump(Number(slider.value) - 1));
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); back(); }
    if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) { e.preventDefault(); forward(); }
  };
  // A swipe sideways on a touch screen turns the page too.
  let touch = null;
  sheet.addEventListener("touchstart", (e) => (touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null), { passive: true });
  sheet.addEventListener("touchend", (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) (dx < 0 ? forward : back)();
  });
  // A new window size gives new columns: keep the paragraph at the top of the screen in sight.
  let resizing;
  const onResize = () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      if (!ready || !flow.firstElementChild || hi < lo) return;
      const el = firstShown();
      fit();
      screen = Math.min(el ? screenOf(el) : 0, screens() - 1);
      paint();
      more(epoch).catch(() => {});
    }, 150);
  };
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);
  view.onLeave(() => {
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    clearTimeout(resizing);
  });

  const heading = h("h1", { class: "reading-title", lang: titleLang(s) }, title);
  clear(
    box,
    h(
      "div",
      { class: "reading-head" },
      h("a", { class: "back", href: `#/libro/${session.id}`, "aria-label": "Volver a la ficha del libro" }, icon("back", 18), h("span", {}, "Ficha")),
      h("div", { class: "reading-id" }, heading, h("p", { class: "reading-about" }, dotted((s.authors ?? []).join(", "), s.year))),
      where,
    ),
    h("p", { class: "reading-notice" }, translated
      ? "Traducción automática al español del texto extraído del libro: puede tener errores de lectura y de traducción. Obra con licencia: solo para consulta en esta biblioteca."
      : "Texto extraído automáticamente: puede tener errores de lectura. Obra con licencia: solo para consulta en esta biblioteca."),
    sheet,
    nav,
  );
  announce(`Leer: ${title}`, heading);
  jump(first === undefined || !(first >= 0) ? undefined : Math.min(first, total - 1));
}
