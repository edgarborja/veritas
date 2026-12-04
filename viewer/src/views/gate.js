// The screens before the library is open: opening, problems with the link, no answer, and the welcome.
// None of them mentions workers, relays or keys, except behind «datos técnicos».

import { clear, h, icon } from "../dom.js";
import { announce } from "../shell.js";

const main = () => document.getElementById("main");

function gate(title, ...children) {
  const heading = h("h1", {}, title);
  const el = main();
  el.className = "gate";
  clear(el, h("div", { class: "gate-in" }, heading, children));
  document.getElementById("top").hidden = true;
  announce(title, heading);
  return el;
}

const ref = (name) => (name ? `«${name}»` : "la biblioteca");

export function opening(name) {
  const el = gate(`Abriendo ${ref(name)}…`, h("div", { class: "pulse", "aria-hidden": "true" }, h("span"), h("span"), h("span")));
  const late = setTimeout(() => el.querySelector(".gate-in")?.append(h("p", { class: "wait-note", role: "status" }, "Tarda más de lo normal…")), 4000);
  return () => clearTimeout(late);
}

export function noLink({ onTechnical }) {
  gate(
    "Para entrar necesita un enlace de invitación",
    h("p", {}, "Se lo envía la persona responsable de la biblioteca. Al abrirlo en este dispositivo, la biblioteca se abre sola."),
    h("p", {}, "Ábralo en el dispositivo donde vaya a trabajar: cada enlace sirve para un solo dispositivo."),
    h("p", { class: "gate-foot" }, h("button", { class: "link", type: "button", onclick: onTechnical }, "Tengo datos técnicos de conexión")),
  );
}

export function technical({ onSubmit, onBack }) {
  const note = h("p", { class: "field-hint", id: "tech-note", role: "status" });
  const key = h("input", { id: "tech-key", required: true, autocomplete: "off", spellcheck: "false", "aria-describedby": "tech-note" });
  const relays = h("textarea", { id: "tech-relays", rows: "3", spellcheck: "false" });
  gate(
    "Datos técnicos de conexión",
    h("p", {}, "Solo si la persona responsable le dio estos datos en lugar de un enlace."),
    h(
      "form",
      {
        class: "form",
        onsubmit: (e) => {
          e.preventDefault();
          if (onSubmit(key.value, relays.value)) return;
          note.textContent = "Ese dato no es válido. Compruebe que copió completa la clave pública.";
          key.setAttribute("aria-invalid", "true");
          key.focus();
        },
      },
      h("label", { for: "tech-key" }, "Clave pública de la biblioteca (npub)"),
      key,
      h("label", { for: "tech-relays" }, "Servidores de conexión, uno por línea (opcional)"),
      relays,
      note,
      h("div", { class: "state-actions" }, h("button", { class: "btn primary" }, "Conectar"), h("button", { class: "btn quiet", type: "button", onclick: onBack }, "Volver")),
    ),
  );
}

export function inviteUsed({ name, hasOther, onContinue }) {
  gate(
    "Este enlace ya se usó o caducó",
    h("p", {}, "Cada enlace de invitación sirve una sola vez y en un solo dispositivo. Pida uno nuevo a la persona responsable de la biblioteca."),
    hasOther ? h("div", { class: "state-actions" }, h("button", { class: "btn primary", type: "button", onclick: onContinue }, `Abrir ${ref(name)}`)) : null,
  );
}

export function switchLibrary({ from, to, onAccept, onDecline }) {
  gate(
    "Este enlace es de otra biblioteca",
    h("p", {}, `En este dispositivo ya tiene abierta ${ref(from)}. Si abre ${ref(to)}, dejará de ver la anterior aquí.`),
    h(
      "div",
      { class: "state-actions" },
      h("button", { class: "btn primary", type: "button", onclick: onAccept }, `Abrir ${ref(to)}`),
      h("button", { class: "btn quiet", type: "button", onclick: onDecline }, `Seguir con ${ref(from)}`),
    ),
  );
}

/**
 * No answer. We never say the library is off: we do not know.
 * `seenAgo()` resolves to minutes since its last sign of life, or null.
 * `retrySilently()` tries again without redrawing this screen or moving the focus; it resolves to true when
 * the library answered (and the app took over the page).
 */
export function noAnswer({ name, retry, retrySilently, seenAgo, deviceKey, requestAccess, onForget }) {
  const seen = h("p", { class: "wait-note" });
  const auto = h("p", { class: "wait-note", role: "status" }, "Se volverá a intentar automáticamente cada 30 segundos.");
  const accessNote = h("p", { class: "field-hint", role: "status" });
  let timer = null;
  const cancel = () => clearTimeout(timer);
  const el = gate(
    `No se pudo conectar con ${ref(name)}`,
    h("p", {}, "No hemos recibido respuesta de la biblioteca. Puede que el equipo donde se guarda no esté conectado. No es un problema de su dispositivo, y las decisiones que ya guardó no se pierden."),
    seen,
    h("div", { class: "state-actions" }, h("button", { class: "btn primary", type: "button", onclick: () => (cancel(), retry()) }, "Reintentar")),
    auto,
    deviceKey
      ? h(
          "details",
          { class: "inline-fold tech" },
          h("summary", {}, h("span", {}, "Datos técnicos"), icon("down", 18)),
          h("p", {}, "Si entró sin enlace de invitación, la persona responsable debe aprobar este dispositivo. Este es el identificador de este dispositivo:"),
          h("code", {}, deviceKey),
          h("p", {}, "Si la biblioteca está conectada y aun así no responde, compruebe que la fecha y la hora de este dispositivo son correctas."),
          h(
            "div",
            { class: "state-actions" },
            h(
              "button",
              {
                class: "btn quiet",
                type: "button",
                onclick: async () => {
                  accessNote.textContent = "Enviando la solicitud…";
                  accessNote.textContent = await requestAccess(cancel);
                },
              },
              "Solicitar acceso",
            ),
            h("button", { class: "btn quiet", type: "button", onclick: () => (cancel(), onForget()) }, "Desvincular este dispositivo"),
          ),
          accessNote,
        )
      : null,
  );
  seenAgo?.().then((minutes) => {
    if (minutes === null || !el.isConnected) return;
    seen.textContent = minutes < 1 ? "Estuvo activa hace menos de un minuto." : `Estuvo activa hace ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
  });
  const again = () => {
    timer = setTimeout(async () => {
      if (!auto.isConnected) return;
      auto.textContent = "Intentándolo de nuevo…";
      const opened = await retrySilently();
      if (opened || !auto.isConnected) return;
      auto.textContent = "Sigue sin respuesta. Se volverá a intentar en 30 segundos.";
      again();
    }, 30_000);
  };
  if (retrySilently) again();
  return cancel;
}

export function emptyLibrary({ retry }) {
  gate(
    "Esta biblioteca aún está vacía",
    h("p", {}, "La persona responsable todavía no ha cargado los libros. Vuelva a intentarlo más tarde."),
    h("div", { class: "state-actions" }, h("button", { class: "btn primary", type: "button", onclick: retry }, "Reintentar")),
  );
}

export function unexpected({ retry }) {
  gate(
    "Algo no salió bien",
    h("p", {}, "No es culpa suya. Puede intentarlo de nuevo."),
    h("div", { class: "state-actions" }, h("button", { class: "btn primary", type: "button", onclick: retry }, "Reintentar")),
  );
}

/** The link points at something that is not a Veritas library, or the invitation gives no access to one. */
export function notForReading({ onForget }) {
  gate(
    "Este enlace no abre una biblioteca",
    h("p", {}, "La invitación no da acceso a los libros, o el enlace es de otra aplicación. Pida un enlace nuevo a la persona responsable de la biblioteca."),
    onForget ? h("div", { class: "state-actions" }, h("button", { class: "btn", type: "button", onclick: onForget }, "Desvincular este dispositivo")) : null,
  );
}

/** After «Desvincular este dispositivo». `revoked` says whether the library confirmed it removed the access. */
export function unlinked({ revoked }) {
  gate(
    "Este dispositivo ya no abrirá la biblioteca",
    revoked
      ? h("p", {}, "Su acceso desde este dispositivo quedó retirado. Las decisiones que ya guardó no se borran. Para volver a entrar necesitará un enlace de invitación nuevo.")
      : h("p", {}, "Este dispositivo ya no abrirá la biblioteca. Si quiere retirar también su acceso, avise a la persona responsable."),
    h("div", { class: "state-actions" }, h("button", { class: "btn", type: "button", onclick: () => location.reload() }, "Entendido")),
  );
}

export function embedded() {
  gate("Esta página no se puede abrir dentro de otra", h("p", {}, "Ábrala directamente desde su enlace de invitación."));
}

/** Shown once. It replaces the permanent yellow banner: the draft warning is said here, and where decisions are made. */
export function welcome(app, onStart) {
  const reader = app.role === "reader";
  const owner = app.role === "owner";
  const el = main();
  el.className = "gate welcome";
  const heading = h("h1", {}, app.libraryName);
  clear(
    el,
    h(
      "div",
      { class: "gate-in" },
      app.name ? h("p", { class: "eyebrow" }, `Hola, ${app.name}`) : null,
      heading,
      h("p", { class: "lead" }, reader ? "Le han invitado a consultar esta biblioteca." : owner ? "Esta es su biblioteca. Sus decisiones son las finales para esta biblioteca." : "Le han invitado a revisar esta biblioteca."),
      h("p", {}, "Una inteligencia artificial (IA) leyó partes de cada libro y anotó los lugares donde lo que dice podría chocar con la Escritura. Son observaciones en borrador y pueden estar equivocadas."),
      h(
        "p",
        {},
        reader
          ? "Puede consultar los libros, sus informes y las decisiones finales que ya se han tomado."
          : "Su tarea es indicar, una por una, si la IA tiene razón en cada observación. No se le pide juzgar el libro ni si su autor tiene razón: solo leer lo que el libro dice y el pasaje, y decir si la observación de la IA es acertada.",
      ),
      h("p", {}, "La Escritura es la autoridad final. Esta herramienta solo ayuda a mirar con atención."),
      h("div", { class: "state-actions" }, h("button", { class: "btn primary large", type: "button", onclick: onStart }, reader ? "Ver la biblioteca" : "Empezar")),
      reader ? null : h("p", { class: "wait-note" }, "Puede dejarlo cuando quiera: cada decisión se guarda al momento, con su nombre."),
    ),
  );
  document.getElementById("top").hidden = true;
  announce("Bienvenida", heading);
}
