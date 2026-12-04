// Veritas viewer: a static page with no data of its own. Everything it shows comes from the library the
// visitor was invited to, through relays. Text from the library is only ever written as text, never as HTML.
//
// With ?demo in the address (and no invitation), the page talks to a pretend library made of invented data.

import { WorkerClient } from "../../shared/client.js";
import { hexToNpub, normalizeRelayUrl, npubToHex, parsePairingUrl } from "../../shared/pairing.js";
import { APP, DEFAULT_RELAYS } from "../../shared/protocol.js";
import { createApi } from "./api.js";
import { buildVocabulary } from "./copy.js";
import { createDemo } from "./demo.js";
import { forgetIdentity, loadOrCreateSecretKey } from "./identity.js";
import { installPrint } from "./print.js";
import { BookSession } from "./session.js";
import { clearToast, renderHeader, startRouter, toast } from "./shell.js";
import { forgetAll, getOutbox, initStore, setWelcomed, wasWelcomed } from "./store.js";
import { book } from "./views/book.js";
import { closing } from "./views/close.js";
import * as gate from "./views/gate.js";
import { openHelp } from "./views/help.js";
import { home } from "./views/home.js";
import { library } from "./views/library.js";
import { observation } from "./views/observation.js";
import { reader } from "./views/reader.js";
import { overview } from "./views/overview.js";

const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
// Storage keys carry the application's name: on a shared origin (*.github.io) another page must not collide.
const WORKER_KEY = "veritas:worker"; // localStorage: { pubkey, relays, name }. Nothing in it is secret.
const OLD_WORKER_KEY = "worker";
const INVITE_KEY = "veritas:invite"; // sessionStorage: an invitation not yet answered by the library

// ------------------------------------------------------------------ the app, once the library answers

let started = false; // the application starts once per page, whatever path led to it

function startApp({ transport, info, isDemo, technical, unlink }) {
  if (started) return;
  started = true;
  const app = {
    isDemo,
    info,
    role: info.role,
    name: info.label || "",
    libraryName: info.library?.name || info.name || "Biblioteca",
    vocab: buildVocabulary(info.framework),
    can: (method) => (info.methods ?? []).includes(method),
    sessions: new Map(),
    technical,
    connection: "ok",
  };
  app.libraryRef = `«${app.libraryName}»`;
  app.hasOverview = app.role === "owner" && app.can("library.overview");
  // A fold that opens near the bottom of the screen (or of the help sheet) brings its content into view.
  document.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d instanceof HTMLDetailsElement && d.open) requestAnimationFrame(() => d.scrollIntoView({ block: "nearest" }));
  }, true);
  app.api = createApi(transport, { pauseMs: isDemo ? 2500 : 8000, onState: (state) => app.setConnection?.(state) });
  app.openHelp = () => openHelp(app);
  app.go = (hash) => (location.hash === hash ? app.rerender() : (location.hash = hash));
  app.unsentCount = () => [...app.sessions.values()].reduce((a, s) => a + s.failedCount(), 0);
  app.retryUnsent = () => {
    for (const s of app.sessions.values()) s.retryAll();
  };

  app.session = (id) => {
    let s = app.sessions.get(id);
    if (!s) {
      s = new BookSession(app, id);
      app.sessions.set(id, s);
      s.subscribe((event, entry) => {
        if (event === "change") return;
        const here = location.hash.startsWith(`#/libro/${id}`);
        const where = () => {
          if (entry.type === "book") return `#/libro/${id}/cierre`;
          const k = s.observations.findIndex((o) => o.claim_id === entry.id);
          return k === -1 ? `#/libro/${id}` : `#/libro/${id}/revisar/${k + 1}`;
        };
        app.setUnsent?.(app.unsentCount());
        if (event === "saved" || event === "withdrawn") {
          app.libraryCache?.clear(); // progress changed: lists are fetched afresh
        } else if (event === "failed") {
          toast({ text: entry.comment ? "No se pudo guardar su decisión. Su nota sigue aquí." : "No se pudo guardar su decisión. No se ha perdido.", ms: 0, tone: "warn", actions: [{ label: "Reintentar", run: () => s.retry(`${entry.type}:${entry.id}`) }, { label: "Ver", run: () => app.go(where()) }] });
        } else if (event === "report-changed") {
          toast({ text: "El análisis de este libro acaba de actualizarse. Su decisión no se guardó; su nota sigue aquí.", ms: 0, actions: [{ label: "Ver", run: () => app.go(where()) }] });
          if (here) app.go(where());
        } else if (event === "forbidden") {
          toast({ text: "Su invitación no permite guardar decisiones. Hable con la persona responsable.", ms: 0, tone: "warn" });
        } else if (event === "rejected") {
          toast({ text: "La biblioteca no aceptó esta decisión. Su nota sigue en este dispositivo.", ms: 0, tone: "warn", actions: [{ label: "Ver", run: () => app.go(where()) }] });
        }
      });
    }
    return s;
  };
  app.flushAll = () => Promise.all([...app.sessions.values()].map((s) => s.flush()));
  app.unlink = async () => {
    await Promise.race([app.flushAll(), new Promise((r) => setTimeout(r, 4000))]);
    return unlink();
  };

  // Leaving a book sends whatever was still being held for «Deshacer». Sessions of other books that have
  // nothing pending are let go, so the page does not keep every report it has shown.
  const clearPrint = installPrint(app);
  app.onRoute = (path) => {
    const current = path.match(/^\/libro\/([^/]+)/)?.[1];
    for (const [id, s] of app.sessions) {
      if (id === current) continue;
      s.flush();
      if (!s.local.size && app.sessions.size > 4) app.sessions.delete(id);
    }
    clearPrint();
    document.getElementById("help").close?.();
  };
  window.addEventListener("pagehide", app.flushAll);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && app.flushAll());

  // Decisions that did not reach the library on an earlier visit are sent now. They live in the outbox until
  // the library confirms them; if their target changed meanwhile, the note is kept and the person is told.
  if (app.can("review.submit")) for (const entry of getOutbox()) if (entry?.book && entry?.type && entry?.id) app.session(entry.book).resume(entry);

  const routes = [
    [/^\/$/, (view) => (app.role === "reader" || !app.can("me.summary") ? library(app, view) : home(app, view))],
    [/^\/biblioteca$/, (view) => library(app, view)],
    [/^\/panorama$/, (view) => (app.hasOverview ? overview(app, view) : location.replace("#/"))],
    [/^\/biblioteca\/(contradicciones|desactualizadas|atencion)$/, (view, flag) => library(app, view, flag)],
    [/^\/libro\/([A-Za-z0-9_-]{1,64})$/, (view, id) => book(app, view, id)],
    [/^\/libro\/([A-Za-z0-9_-]{1,64})\/revisar(?:\/(\d{1,3}))?$/, (view, id, n) => observation(app, view, id, n)],
    [/^\/libro\/([A-Za-z0-9_-]{1,64})\/cierre$/, (view, id) => closing(app, view, id)],
    [/^\/libro\/([A-Za-z0-9_-]{1,64})\/leer(?:\/(\d{1,6}))?$/, (view, id, n) => reader(app, view, id, n)],
  ];
  const enter = () => {
    renderHeader(app);
    startRouter(app, routes);
  };
  if (wasWelcomed()) enter();
  else {
    gate.welcome(app, () => {
      setWelcomed();
      enter();
    });
  }
}

/**
 * Ask the library who we are and open it; otherwise say plainly that there was no answer.
 * With `quiet`, nothing on screen is redrawn unless the library answers (used by the automatic retry):
 * it resolves to true when the app took over the page.
 */
async function connect(ctx, { quiet = false } = {}) {
  if (started) return true;
  const attempt = (ctx.attempt = (ctx.attempt ?? 0) + 1);
  const stale = () => started || attempt !== ctx.attempt;
  ctx.cancelWait?.();
  const stop = quiet ? () => {} : gate.opening(ctx.name);
  let info;
  try {
    // An invitation still unanswered is redeemed first: until then the library does not know this device.
    await ctx.redeem?.();
    info = await ctx.transport.call("info");
  } catch (err) {
    stop();
    if (stale()) return started;
    if (err.code === "invite_denied") return gate.inviteUsed({ name: ctx.name, hasOther: false }), false;
    if (err.code === "timeout" || err.code === "no_relay") {
      if (!quiet) ctx.cancelWait = gate.noAnswer({ ...ctx.noAnswer, name: ctx.name, retry: () => connect(ctx), retrySilently: () => connect(ctx, { quiet: true }) });
    } else if (!quiet) gate.unexpected({ retry: () => connect(ctx) });
    return false;
  }
  stop();
  if (stale()) return started;
  ctx.cancelWait?.();
  if (info.app && info.app !== APP.id) return gate.notForReading({ onForget: ctx.isDemo ? null : ctx.forget }), false;
  if (!info.library) return gate.emptyLibrary({ retry: () => connect(ctx) }), false;
  if (!(info.methods ?? []).includes("library.list")) return gate.notForReading({ onForget: ctx.isDemo ? null : ctx.forget }), false;
  startApp({ transport: ctx.transport, info, isDemo: ctx.isDemo, technical: ctx.technical, unlink: ctx.unlink });
  return true;
}

// ------------------------------------------------------------------ demonstration

async function mainDemo(search) {
  document.getElementById("demo").hidden = false;
  document.body.classList.add("is-demo");
  initStore("demo", sessionStorage);
  const demo = createDemo(search);
  const name = demo.workerName;
  if (demo.fault === "sin-enlace") {
    const noLink = () => gate.noLink({ onTechnical: () => gate.technical({ onSubmit: () => true, onBack: noLink }) });
    return noLink();
  }
  if (demo.fault === "enlace") {
    const stop = gate.opening(name);
    const res = await demo.call("pair", { invite: "demo" });
    stop();
    if (res.status === "denied") return gate.inviteUsed({ name, hasOther: false });
  }
  await connect({
    transport: demo,
    name,
    isDemo: true,
    noAnswer: { seenAgo: async () => 3 },
    technical: () => [["Demostración", "No hay conexión: los datos son inventados y solo existen en esta página."]],
    unlink: async () => {
      const revoked = await demo.call("me.leave", {}).then(() => true, () => false);
      gate.unlinked({ revoked });
    },
  });
}

// ------------------------------------------------------------------ the real thing

function loadWorker() {
  try {
    // A library saved under the old, generic key is moved to the namespaced one.
    const old = localStorage.getItem(OLD_WORKER_KEY);
    if (old && !localStorage.getItem(WORKER_KEY)) {
      const w = JSON.parse(old);
      if (w && npubToHex(w.pubkey) && Array.isArray(w.relays)) {
        localStorage.setItem(WORKER_KEY, old);
        localStorage.removeItem(OLD_WORKER_KEY);
      }
    }
    const w = JSON.parse(localStorage.getItem(WORKER_KEY));
    if (!w || !npubToHex(w.pubkey) || !Array.isArray(w.relays)) return null;
    // Stored relays are checked again: only secure ones (or local ones during development).
    const relays = w.relays.map(normalizeRelayUrl).filter((r) => r && (isLocal || r.startsWith("wss://")));
    return { pubkey: w.pubkey, name: typeof w.name === "string" ? w.name.slice(0, 64) : undefined, relays: relays.length ? relays : [...DEFAULT_RELAYS] };
  } catch {
    return null;
  }
}
const saveWorker = (w) => localStorage.setItem(WORKER_KEY, JSON.stringify(w));

const pendingInvite = (pubkey) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(INVITE_KEY));
    return saved?.worker === pubkey && typeof saved.invite === "string" ? saved.invite : null;
  } catch {
    return null;
  }
};

async function main() {
  // Refuse to run inside another page's frame.
  if (window.top !== window.self) return gate.embedded();

  const search = new URLSearchParams(location.search);
  // A pairing link is read once and removed from the address bar and the history, valid or not.
  const pairing = parsePairingUrl(location.href, { allowInsecureRelays: isLocal });
  const carriesLink = search.has("worker") || /(^|[#&])invite=/.test(location.hash);
  if (carriesLink) history.replaceState(null, "", location.pathname + (pairing ? "" : location.search.replace(/[?&](worker|relay|name)=[^&]*/g, "").replace(/^&/, "?")));
  // An invitation always wins over the demonstration.
  if (search.has("demo") && !pairing) return mainDemo(search);

  let worker = loadWorker();
  if (pairing) {
    const offered = { pubkey: pairing.workerPubkey, relays: pairing.relays, name: pairing.name };
    let accepted = true;
    if (worker && worker.pubkey !== offered.pubkey) {
      accepted = await new Promise((resolve) => gate.switchLibrary({ from: worker.name, to: offered.name, onAccept: () => resolve(true), onDecline: () => resolve(false) }));
    }
    if (accepted) {
      saveWorker(offered);
      worker = offered;
      // Kept (for this tab only) until the library answers it: a library that is off must not cost the invitation.
      if (pairing.invite) sessionStorage.setItem(INVITE_KEY, JSON.stringify({ worker: offered.pubkey, invite: pairing.invite }));
    }
  }

  if (!worker) {
    const noLink = () =>
      gate.noLink({
        onTechnical: () =>
          gate.technical({
            onBack: noLink,
            onSubmit: (key, relayText) => {
              const pubkey = npubToHex(key.trim());
              if (!pubkey) return false;
              const relays = relayText.split(/\s+/).map(normalizeRelayUrl).filter((r) => r && (isLocal || r.startsWith("wss://")));
              saveWorker({ pubkey, relays: relays.length ? relays : DEFAULT_RELAYS });
              location.reload();
              return true;
            },
          }),
      });
    return noLink();
  }

  initStore(worker.pubkey.slice(0, 16), localStorage);
  const stopOpening = gate.opening(worker.name);
  const sk = await loadOrCreateSecretKey();
  const client = new WorkerClient({ sk, workerPubkey: worker.pubkey, relays: worker.relays });
  client.start();

  /** Forget this library on this device: what it remembers, where the library is, and the device's key. */
  const forgetLocally = async () => {
    forgetAll();
    localStorage.removeItem(WORKER_KEY);
    sessionStorage.removeItem(INVITE_KEY);
    await forgetIdentity();
  };
  const ctx = {
    transport: client,
    name: worker.name,
    isDemo: false,
    /** «Desvincular este dispositivo»: ask the library to withdraw this device's access, then forget it here. */
    unlink: async () => {
      const revoked = await client.call("me.leave", {}, { timeoutMs: 8000 }).then((r) => r?.left === true, () => false);
      await forgetLocally();
      document.getElementById("help").close?.();
      gate.unlinked({ revoked });
    },
    forget: async () => {
      await forgetLocally();
      location.reload();
    },
    /** Redeem the invitation while it is still unanswered. Throws when the library does not answer. */
    redeem: async () => {
      const invite = pendingInvite(worker.pubkey);
      if (!invite) return;
      // The name comes from the invitation itself: nothing is asked.
      const res = await client.call("pair", { invite });
      sessionStorage.removeItem(INVITE_KEY); // approved or denied: it has been answered
      if (res?.status === "denied") {
        // An already-approved device still answers «info»; only say the link is spent if it does not.
        const ok = await client.call("info", undefined, { timeoutMs: 8000 }).then(() => true, () => false);
        if (!ok) throw Object.assign(new Error("invite_denied"), { code: "invite_denied" });
      }
    },
    technical: () => [
      ["Biblioteca", hexToNpub(worker.pubkey)],
      ["Este dispositivo", hexToNpub(client.pubkey)],
      ["Servidores de conexión", worker.relays.join("\n")],
    ],
  };
  ctx.noAnswer = {
    deviceKey: hexToNpub(client.pubkey),
    onForget: ctx.unlink,
    seenAgo: async () => {
      const status = await client.lastStatus().catch(() => null);
      const minutes = status?.at ? Math.round((Date.now() - status.at) / 60_000) : null;
      return minutes !== null && minutes >= 0 && minutes < 24 * 60 ? minutes : null;
    },
    requestAccess: async (cancelWait) => {
      try {
        const { status } = await client.call("pair", {});
        if (status === "approved") {
          cancelWait?.(); // one start only: the waiting screen's own retry must not open the app again
          connect(ctx);
          return "Acceso concedido.";
        }
        return status === "pending" ? "Solicitud recibida. Pida a la persona responsable que apruebe este dispositivo y pulse «Reintentar»." : "La solicitud no fue aceptada.";
      } catch {
        return "La biblioteca no respondió. Inténtelo más tarde.";
      }
    },
  };

  stopOpening();
  clearToast();
  await connect(ctx);
}

main().catch((err) => {
  console.error(err);
  gate.unexpected({ retry: () => location.reload() });
});
