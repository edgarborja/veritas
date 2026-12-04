// DOM helpers. Text from the library is only ever written as text nodes (never as HTML).

/** Build an element. String children become text nodes; null/false are skipped. */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

export function append(el, ...children) {
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

export const clear = (el, ...children) => {
  el.replaceChildren();
  return append(el, children);
};

const SVG = "http://www.w3.org/2000/svg";
const PATHS = {
  back: ["M15 5l-7 7 7 7"],
  next: ["M9 5l7 7-7 7"],
  down: ["M5 9l7 7 7-7"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  search: ["M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z", "M15.5 15.5L20 20"],
  print: ["M7 9V4h10v5", "M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2", "M7 14h10v6H7z"],
  help: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.8.5-1.2 1-1.2 2", "M12 16.8v.2"],
  refresh: ["M19 12a7 7 0 1 1-2.1-5", "M19 4v4h-4"],
  library: ["M4 20h16", "M5.5 4h3v16h-3z", "M10.5 4h3v16h-3z", "M15.6 6.4l2.9-.8 3 13.6-2.9.8z"],
  overview: ["M4 20h16", "M7 16.5v-5", "M12 16.5V7", "M17 16.5v-8.5"],
  book: ["M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z", "M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"],
};

/** A small stroked icon, decorative (hidden from assistive technology). */
export function icon(name, size = 20) {
  const s = document.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", size);
  s.setAttribute("height", size);
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.75");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", `icon icon-${name}`);
  for (const d of PATHS[name] ?? []) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    s.append(p);
  }
  return s;
}

/** Join parts with a middle dot, skipping empty ones. */
export const dotted = (...parts) => parts.flat().filter((p) => p !== null && p !== undefined && p !== false && p !== "").join(" · ");

const DAY = new Intl.DateTimeFormat("es", { day: "numeric", month: "long" });
const DAY_YEAR = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" });
export function fmtDate(at, withYear = false) {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return (withYear || d.getFullYear() !== new Date().getFullYear() ? DAY_YEAR : DAY).format(d);
}

/** "1 libro" / "3 libros". */
export const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** `lang` for a title shown in its original language (so a screen reader pronounces it properly). */
export const titleLang = (row) => (row?.language && row.language !== "es" && !row.original_title ? row.language : null);

/**
 * Repaint without stranding the keyboard: if focus was inside one of `roots`, it returns to the element with
 * the same data-focus key after `paint()`, or to `fallback` (an element, or a function returning one).
 */
export function keepFocus(roots, paint, fallback) {
  const active = document.activeElement;
  const inside = roots.some((r) => r && r.contains(active));
  const key = inside ? active.dataset?.focus : null;
  paint();
  if (!inside) return;
  const now = document.activeElement;
  if (now && now !== document.body && now.isConnected && roots.some((r) => r && r.contains(now))) return; // paint placed it
  const same = key ? roots.map((r) => r?.querySelector(`[data-focus="${key}"]`)).find(Boolean) : null;
  const target = same ?? (typeof fallback === "function" ? fallback() : fallback);
  target?.focus({ preventScroll: true });
}

/** Move focus to something that is not a control (a paragraph, a heading) so reading continues from there. */
export function focusText(el) {
  if (!el) return;
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}
