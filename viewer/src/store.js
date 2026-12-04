// What this device remembers: the notes the person is writing, the last position in each book, and the
// decisions that have not reached the library yet (the outbox). All of it is the person's own text; never any
// content from the library. Everything is namespaced `veritas:<library>:…` so two libraries, or another page
// on the same origin, cannot mix.

let ns = "veritas";
let area = null;

export function initStore(namespace, storage) {
  ns = `veritas:${namespace}`;
  area = storage;
}

function read(key) {
  try {
    return JSON.parse(area.getItem(`${ns}:${key}`)) ?? {};
  } catch {
    return {};
  }
}
function write(key, value) {
  try {
    area.setItem(`${ns}:${key}`, JSON.stringify(value));
  } catch {
    /* storage full or blocked: nothing persists, the page still works */
  }
}

const draftKey = (book, type, id) => `${book}|${type}|${id}`;

/** A draft is { decision, text, changed? }: what the person chose and wrote and the library has not confirmed. */
export function getDraft(book, type, id) {
  return read("drafts")[draftKey(book, type, id)] ?? null;
}
export function setDraft(book, type, id, draft) {
  const all = read("drafts");
  if (draft && (draft.text || draft.decision)) all[draftKey(book, type, id)] = draft;
  else delete all[draftKey(book, type, id)];
  write("drafts", all);
}

// ---- outbox: decisions waiting to be sent (held for «Deshacer», being sent, or failed)

export const getOutbox = () => Object.values(read("outbox"));
export function putOutbox({ book, type, id, hash, decision, comment, at }) {
  const all = read("outbox");
  all[draftKey(book, type, id)] = { book, type, id, hash, decision, comment, at };
  write("outbox", all);
}
/** Remove an entry, but only if it is still the same decision (a newer one may have replaced it). */
export function dropOutbox(book, type, id, at) {
  const all = read("outbox");
  const k = draftKey(book, type, id);
  if (!all[k] || (at !== undefined && all[k].at !== at)) return;
  delete all[k];
  write("outbox", all);
}

export const getPosition = (book) => read("pos")[book] ?? null;
export function setPosition(book, index) {
  const all = read("pos");
  all[book] = index;
  write("pos", all);
}

export const wasWelcomed = () => read("flags").welcomed === true;
export const setWelcomed = () => write("flags", { ...read("flags"), welcomed: true });

/** Remove everything this device remembers about the current library. */
export function forgetAll() {
  try {
    for (const k of Object.keys(area)) if (k.startsWith(`${ns}:`)) area.removeItem(k);
  } catch {
    /* nothing to forget */
  }
}
