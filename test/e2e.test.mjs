// End-to-end: a real worker and a real client talking through a local relay.
// No internet needed.   npm test

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { startRelay } from "../scripts/dev-relay.mjs";
import { WorkerClient, newPool } from "../shared/client.js";
import { seal } from "../shared/channel.js";
import { KIND_REQUEST, KIND_RESPONSE, LIMITS, buildRequest, nowSec } from "../shared/protocol.js";
import { buildPairingUrl, parsePairingUrl } from "../shared/pairing.js";
import { Store } from "../worker/src/config.js";
import { createHandlers } from "../worker/src/handlers.js";
import { Ledger } from "../worker/src/ledger.js";
import { Library, splitBook, validateBundle } from "../worker/src/library.js";
import { startWorker } from "../worker/src/worker.js";
import { FAKE_JPEG, makeBundle } from "./fixtures/make-bundle.mjs";

let relay, store, worker, home, library;
const pools = [];
const clients = [];

function newClient(sk = generateSecretKey()) {
  const pool = newPool();
  pools.push(pool);
  const client = new WorkerClient({ sk, workerPubkey: worker.pubkey, relays: [relay.url], pool });
  client.start();
  clients.push(client);
  return client;
}
const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const responsesTo = (pubkey) => relay.seen.filter((e) => e.kind === KIND_RESPONSE && e.tags.some((t) => t[1] === pubkey));

before(async () => {
  relay = await startRelay();
  home = mkdtempSync(join(tmpdir(), "veritas-test-"));
  store = new Store(home);
  store.init({ relays: [relay.url], publicStatus: true, name: "Test Worker" });
  library = new Library(store);
  library.import(makeBundle(join(home, "incoming"), { padding: 30, text: true }));
  const handlers = createHandlers({ library, ledger: new Ledger(store) });
  const pool = newPool();
  pools.push(pool);
  worker = startWorker({ store, pool, handlers: { ...handlers, boom: async () => { throw new Error("secret path /etc/x"); }, big: async () => ({ blob: "x".repeat(70_000) }) } });
  await settle(300);
});

after(async () => {
  for (const c of clients) c.close();
  worker.stop();
  for (const p of pools) p.destroy?.();
  await relay.close();
  rmSync(home, { recursive: true, force: true });
});

test("a stranger gets no answer at all", async () => {
  const client = newClient();
  await assert.rejects(client.call("info", undefined, { timeoutMs: 600 }), { code: "timeout" });
  assert.equal(responsesTo(client.pubkey).length, 0, "the worker published nothing");
});

test("a wrong invite is denied and a request without invite is left pending", async () => {
  const client = newClient();
  assert.deepEqual(await client.call("pair", { invite: "A".repeat(32) }), { status: "denied" });
  assert.deepEqual(await client.call("pair", { label: "Anna's phone" }), { status: "pending" });
  assert.equal(store.config.access.pending.at(-1).label, "Anna's phone");
  await assert.rejects(client.call("info", undefined, { timeoutMs: 600 }), { code: "timeout" });
});

test("an invite grants access once", async () => {
  const token = store.createInvite({ label: "laptop" });
  const first = newClient();
  assert.deepEqual(await first.call("pair", { invite: token }), { status: "approved" });
  const info = await first.call("info");
  assert.equal(info.name, "Test Worker");
  assert.equal(info.role, "reviewer", "an invite grants the reviewer role by default");
  assert.ok(info.methods.includes("review.submit"));
  assert.equal(info.library.bundle_id, "VLB-test0000000001");

  const second = newClient();
  assert.deepEqual(await second.call("pair", { invite: token }), { status: "denied" }, "the invite was consumed");
});

test("approving from the command line reaches the running worker", async () => {
  const client = newClient();
  await client.call("pair", {});
  new Store(home).addUser(client.pubkey, "approved by hand"); // what `users approve` does, from another process
  await settle(50);
  const info = await client.call("info");
  assert.equal(info.app, "veritas");
  assert.equal(info.role, "reader", "a key approved by hand is a reader");
});

test("errors are specific for the caller and never leak internals", async () => {
  const sk = generateSecretKey();
  store.addUser(getPublicKey(sk), "tester", "owner");
  const client = newClient(sk);
  await assert.rejects(client.call("nope"), { code: "unknown_method" });
  await assert.rejects(client.call("library.list", { offset: -1 }), { code: "invalid_request" });
  await assert.rejects(client.call("boom"), (err) => err.code === "internal" && !err.message.includes("/etc"));
  await assert.rejects(client.call("big"), { code: "too_large" });
});

test("a replayed request is not run twice, and an expired or misaddressed one is ignored", async () => {
  const sk = generateSecretKey();
  const pubkey = getPublicKey(sk);
  store.addUser(pubkey, "replayer");
  const client = newClient(sk);
  await client.call("info");
  await settle();
  const request = relay.seen.findLast((e) => e.kind === KIND_REQUEST && e.pubkey === pubkey);
  const before = responsesTo(pubkey).length;
  relay.replay(request);
  await settle(300);
  assert.equal(responsesTo(pubkey).length, before, "no second response");

  // Expired inside the envelope: answered with an error, handler not run.
  const expired = { ...buildRequest("info"), exp: nowSec() - 1 };
  await pools[0].publish([relay.url], seal({ kind: KIND_REQUEST, sk, to: worker.pubkey, message: expired }))[0];
  // Encrypted to the worker but tagged for someone else: dropped.
  const other = getPublicKey(generateSecretKey());
  const stray = seal({ kind: KIND_REQUEST, sk, to: other, message: buildRequest("info") });
  relay.replay({ ...stray });
  await settle(300);
  assert.equal(responsesTo(pubkey).length, before + 1, "only the expired request got an (error) response");
});

test("an oversized request is refused before it is sent", () => {
  const sk = generateSecretKey();
  assert.throws(
    () => seal({ kind: KIND_REQUEST, sk, to: worker.pubkey, message: buildRequest("library.list", { q: "x".repeat(LIMITS.maxPlaintextBytes) }) }),
    { code: "too_large" },
  );
});

test("the public heartbeat can be read without asking the worker", async () => {
  const client = newClient();
  const status = await client.lastStatus({ maxWaitMs: 1000 });
  assert.equal(status.name, "Test Worker");
  assert.ok(Date.now() - status.at < 60_000);
});

test("pairing links round-trip and reject unsafe input", () => {
  const info = { workerPubkey: worker.pubkey, relays: ["wss://a.example", "wss://b.example"], name: "Home", invite: "t".repeat(32) };
  const url = buildPairingUrl("https://user.github.io/app/", info);
  assert.ok(url.includes("#invite="), "the invite is in the fragment");
  assert.ok(!new URL(url).search.includes("invite"), "and not in the query string");
  assert.deepEqual(parsePairingUrl(url), info);

  const plain = `https://x.example/?worker=${worker.pubkey}&relay=ws://192.168.1.1:8080`;
  assert.deepEqual(parsePairingUrl(plain).relays, ["wss://nos.lol", "wss://relay.damus.io", "wss://relay.primal.net", "wss://relay.k1.sv"], "ws:// is dropped");
  assert.deepEqual(parsePairingUrl(plain, { allowInsecureRelays: true }).relays, ["ws://192.168.1.1:8080"]);
  assert.equal(parsePairingUrl("https://x.example/?worker=nonsense"), null);
});

// ---------------------------------------------------------------- Veritas methods

function userWithRole(role) {
  const sk = generateSecretKey();
  store.addUser(getPublicKey(sk), `${role} test`, role);
  return newClient(sk);
}

test("a reader can browse the library, a book, and paged conflicts and claims", async () => {
  const reader = userWithRole("reader");
  const summary = await reader.call("library.summary");
  assert.equal(summary.reports, 1);
  assert.equal(summary.pending, 1);
  assert.equal(summary.conflicts.contradiction, 1);
  const list = await reader.call("library.list", { only_reports: true });
  assert.deepEqual(list.items.map((s) => s.id), ["S-test-a"]);
  assert.equal((await reader.call("library.list", { q: "autora" })).items[0].id, "S-test-b", "search ignores accents and case");
  const book = await reader.call("book.get", { id: "S-test-a" });
  assert.equal(book.counts.claims, 32);
  assert.equal(book.claims, undefined, "claims are paged separately");
  assert.deepEqual(book.indicators.conflict_classes, { contradiction: 1, none: 31 }, "the header carries the book's totals");
  assert.equal(book.indicators.claims, 32);
  assert.deepEqual(book.rubric, [{ id: "alignment", rating: 2 }], "ratings travel in the header");
  const conflicts = await reader.call("book.conflicts", { id: "S-test-a" });
  assert.equal(conflicts.items[0].passages[0].verses[0].text, "Texto de versículo de prueba.");
  // 32 claims of ~3 KB do not fit in one message: they come in pages.
  let page = await reader.call("book.claims", { id: "S-test-a" });
  const got = [...page.items];
  assert.ok(page.next !== null && page.items.length < 32);
  while (page.next !== null) {
    page = await reader.call("book.claims", { id: "S-test-a", offset: page.next });
    got.push(...page.items);
  }
  assert.equal(got.length, 32);
  await assert.rejects(reader.call("book.get", { id: "S-test-b" }), { code: "not_found" });
  await assert.rejects(reader.call("book.get", { id: "../library.json" }), { code: "invalid_request" });
});

test("a reader cannot record decisions; a reviewer can, bound to the version they saw", async () => {
  const reader = userWithRole("reader");
  const decision = { book: "S-test-a", target_type: "claim", target_id: "C01", target_hash: "h-claim-1", decision: "agree" };
  await assert.rejects(reader.call("review.submit", decision), { code: "forbidden" });
  assert.ok(!(await reader.call("info")).methods.includes("review.submit"), "info lists only what the role may call");

  const reviewer = userWithRole("reviewer");
  const saved = await reviewer.call("review.submit", decision);
  assert.equal(saved.reviewer.role, "reviewer");
  assert.equal(saved.final, false);
  await assert.rejects(reviewer.call("review.submit", { ...decision, target_hash: "old" }), { code: "stale" });
  await assert.rejects(reviewer.call("review.submit", { ...decision, decision: "disagree" }), { code: "invalid_request" }, "disagreeing needs a comment");
  await assert.rejects(reviewer.call("review.submit", { ...decision, decision: "approve" }), { code: "invalid_request" });
  await assert.rejects(reviewer.call("review.submit", { ...decision, target_id: "C99" }), { code: "not_found" });

  const owner = userWithRole("owner");
  const final = await owner.call("review.submit", { ...decision, decision: "disagree", comment: "Motivo de prueba." });
  assert.equal(final.final, true, "the owner's decision is the final one");
  const listed = await reader.call("review.list", { book: "S-test-a" });
  assert.deepEqual(listed.decisions.map((d) => d.final), [true], "a reader sees only the owner's final decision");
  assert.equal(listed.hidden["claim:C01"], 1);
  const ownerView = await owner.call("review.list", { book: "S-test-a" });
  assert.equal(ownerView.decisions.length, 2, "the owner sees every decision");
  assert.ok(ownerView.decisions.every((d) => d.stale === false));
});

test("a new bundle that changes a claim makes earlier decisions on it stale", async () => {
  const reviewer = userWithRole("reviewer");
  await reviewer.call("review.submit", { book: "S-test-a", target_type: "book", target_id: "S-test-a", target_hash: "h-book-1", decision: "defer" });
  await reviewer.call("review.submit", { book: "S-test-a", target_type: "claim", target_id: "C01", target_hash: "h-claim-1", decision: "agree" });
  new Library(new Store(home)).import(makeBundle(join(home, "incoming2"), { bundleId: "VLB-test0000000002", claimHash: "h-claim-1-v2", padding: 30 }));
  await settle(50);
  const { decisions } = await reviewer.call("review.list", { book: "S-test-a" });
  assert.ok(decisions.filter((d) => d.target_type === "claim").every((d) => d.stale), "claim decisions are stale");
  assert.ok(decisions.filter((d) => d.target_type === "book").every((d) => !d.stale), "the unchanged book decision is not");
  assert.equal((await reviewer.call("info")).library.bundle_id, "VLB-test0000000002");
  const mine = await reviewer.call("me.summary");
  assert.equal(mine.stale_decisions, 1, "the stale claim decision is counted");
  assert.equal(mine.next.id, "S-test-a", "a book with a stale decision comes next");
  assert.deepEqual((await reviewer.call("library.list", { flag: "stale" })).items.map((x) => x.id), ["S-test-a"]);
});

test("an agent key cannot read the library", async () => {
  const agent = userWithRole("agent");
  await assert.rejects(agent.call("library.list"), { code: "forbidden" });
  assert.deepEqual((await agent.call("info")).methods.sort(), ["info", "me.leave"]);
});

test("a malformed bundle is refused whole", () => {
  const dir = makeBundle(join(home, "broken"), { bundleId: "bad id with spaces" });
  assert.throws(() => validateBundle(dir), /bundle_id/);
  assert.throws(() => new Library(store).import(dir));
  assert.equal(new Library(store).currentId, "VLB-test0000000002", "the current library is unchanged");
});

test("an unreachable or silent relay does not stop the worker", async () => {
  // A "relay" that accepts TCP connections and never answers the WebSocket handshake, so the client's
  // connection timeout (3 s in nostr-tools) fires while the socket is still connecting.
  const silent = createServer(() => {});
  await new Promise((r) => silent.listen(0, "127.0.0.1", r));
  const h = mkdtempSync(join(tmpdir(), "veritas-deadrelay-"));
  const st = new Store(h);
  st.init({ relays: ["ws://127.0.0.1:9", `ws://127.0.0.1:${silent.address().port}`, relay.url], name: "Dead relay" }); // port 9: refused
  const pool = newPool();
  pools.push(pool);
  const w = startWorker({ store: st, pool, handlers: createHandlers({ library: new Library(st), ledger: new Ledger(st) }) });
  await settle(4000);
  const sk = generateSecretKey();
  st.addUser(getPublicKey(sk), "t", "reader");
  const p2 = newPool();
  pools.push(p2);
  const c = new WorkerClient({ sk, workerPubkey: w.pubkey, relays: [relay.url], pool: p2 });
  c.start();
  clients.push(c);
  assert.equal((await c.call("info")).name, "Dead relay");
  w.stop();
  silent.close();
  rmSync(h, { recursive: true, force: true });
});

test("every event the worker published fits what public relays accept (32 KB)", () => {
  const sizes = relay.seen.filter((e) => e.kind === KIND_RESPONSE).map((e) => Buffer.byteLength(JSON.stringify(e)));
  assert.ok(sizes.length > 20);
  assert.ok(Math.max(...sizes) < 32_768, `largest response event: ${Math.max(...sizes)} bytes`);
});

// ---------------------------------------------------------------- progress, "next", independence

async function current(client) {
  const k = (await client.call("book.conflicts", { id: "S-test-a" })).items[0];
  const b = await client.call("book.get", { id: "S-test-a" });
  return { claim: { book: "S-test-a", target_type: "claim", target_id: k.claim_id, target_hash: k.target_hash },
           report: { book: "S-test-a", target_type: "book", target_id: "S-test-a", target_hash: b.target_hash } };
}

test("a reviewer's progress goes pending -> in progress -> done, and 'next' follows it", async () => {
  const r = userWithRole("reviewer");
  let s = await r.call("me.summary");
  assert.equal(s.name, "reviewer test");
  assert.deepEqual(s.books, { done: 0, in_progress: 0, pending: 1, unanalyzed: 1 });
  assert.equal(s.next.id, "S-test-a");
  assert.equal(s.next.mine.status, "pending");
  assert.equal(s.next.score, undefined, "reviewers do not see the draft score");
  assert.equal(s.awaiting_final, undefined, "only the owner gets the awaiting-final count");
  const t = await current(r);
  await r.call("review.submit", { ...t.claim, decision: "defer" });
  s = await r.call("me.summary");
  assert.equal(s.next.mine.status, "in_progress");
  assert.equal(s.next.mine.deferred, 1);
  await r.call("review.submit", { ...t.claim, decision: "agree" });
  await r.call("review.submit", { ...t.report, decision: "agree" });
  s = await r.call("me.summary");
  assert.deepEqual(s.books, { done: 1, in_progress: 0, pending: 0, unanalyzed: 1 });
  assert.equal(s.next, null);
  const done = await r.call("library.list", { tab: "done" });
  assert.deepEqual(done.items.map((x) => x.id), ["S-test-a"]);
  assert.equal((await r.call("library.list", { tab: "pending" })).items.length, 0);
  assert.equal((await r.call("library.list", { flag: "contradiction" })).items.length, 1);
  await assert.rejects(r.call("library.list", { flag: "attention" }), { code: "forbidden" });
});

test("reviewers do not see each other's decisions until they decide; disagreement waits for the owner", async () => {
  const a = userWithRole("reviewer");
  const b = userWithRole("reviewer");
  const owner = userWithRole("owner");
  const t = await current(a);
  const before = (await owner.call("me.summary")).awaiting_final;
  await a.call("review.submit", { ...t.claim, decision: "agree" });
  const seen = await b.call("review.list", { book: "S-test-a" });
  assert.ok(!seen.decisions.some((d) => d.reviewer.pubkey === a.pubkey), "b cannot see a's decision yet");
  assert.ok(seen.hidden["claim:C01"] >= 1);
  await b.call("review.submit", { ...t.claim, decision: "disagree", comment: "Motivo sintético." });
  const after = await b.call("review.list", { book: "S-test-a" });
  assert.ok(after.decisions.some((d) => d.reviewer.pubkey === a.pubkey), "after deciding, b sees a's decision");
  const waiting = await owner.call("me.summary");
  assert.ok(waiting.awaiting_final >= 1 && waiting.awaiting_final > before - 1);
  assert.deepEqual((await owner.call("library.list", { flag: "attention" })).items.map((x) => x.id), ["S-test-a"]);
  await owner.call("review.submit", { ...t.claim, decision: "revise", comment: "Decisión final sintética." });
  assert.equal((await owner.call("library.list", { flag: "attention" })).items.length, 0);
  assert.equal(typeof (await owner.call("book.get", { id: "S-test-a" })).score, "number", "the owner sees the score");
});

test("review.list is paged, so long comments never exceed one message", async () => {
  const owner = userWithRole("owner");
  const t = await current(owner);
  for (let i = 0; i < 12; i++) {
    const r = userWithRole("reviewer");
    await r.call("review.submit", { ...t.claim, decision: "revise", comment: `Comentario sintético ${i}. ${"palabra ".repeat(240)}` });
  }
  let pg = await owner.call("review.list", { book: "S-test-a" });
  const got = [...pg.decisions];
  assert.ok(pg.next !== null, "more than one page");
  while (pg.next !== null) {
    pg = await owner.call("review.list", { book: "S-test-a", offset: pg.next });
    got.push(...pg.decisions);
  }
  assert.equal(got.length, pg.total);
  assert.ok(got.length >= 12);
});

test("a device can unlink itself, and is then a stranger", async () => {
  const r = userWithRole("reviewer");
  assert.deepEqual(await r.call("me.leave"), { left: true });
  await settle(50);
  await assert.rejects(r.call("info", undefined, { timeoutMs: 600 }), { code: "timeout" });
});

test("a long report is split: a small header with the totals, the rest paged in book.details", async () => {
  // Synthetic: a report and rubric reasons far longer than one relay message, like a full-reading report.
  const dir = makeBundle(join(home, "long-report"), { bundleId: "VLB-longreport00001" });
  const p = join(dir, "books", "S-test-a.json");
  const b = JSON.parse(readFileSync(p, "utf8"));
  const prose = (k) => `Texto sintético ${k}. ${"y".repeat(1800)}`;
  b.report = { ...b.report, critical_warnings: ["Advertencia sintética."], method: prose("método"),
    limitations: [prose("l1"), prose("l2")], strengths: [prose("f1")], weaknesses: [prose("d1")], contributions: [prose("a1")] };
  b.rubric = Array.from({ length: 8 }, (_, i) => ({ id: `dim${i}`, rating: i % 5, positive: prose(`p${i}`), negative: prose(`n${i}`), claim_ids: ["C01"] }));
  writeFileSync(p, JSON.stringify(b));
  assert.ok(Buffer.byteLength(JSON.stringify(b.report)) + Buffer.byteLength(JSON.stringify(b.rubric)) > LIMITS.maxPlaintextBytes);
  validateBundle(dir); // would have been refused when the whole report travelled in the header

  const { head, details } = splitBook(b);
  assert.ok(Buffer.byteLength(JSON.stringify(head)) < 4000, "the header stays small");
  assert.deepEqual(Object.keys(head.report).sort(), ["critical_warnings", "summary", "thesis"]);
  assert.ok(head.rubric.every((d) => d.positive === undefined && typeof d.rating === "number"));
  assert.equal(head.indicators.observations, 1);
  const parts = details.filter((d) => d.kind === "report").map((d) => d.key).sort();
  assert.deepEqual(parts, ["contributions", "limitations", "method", "strengths", "weaknesses"]);
  assert.equal(details.filter((d) => d.kind === "rubric").length, 8, "every rating's reasons are there");
});

test("the library can be ordered by relevance, books with a report first", async () => {
  const reader = userWithRole("reader");
  const rows = (await reader.call("library.list", { sort: "relevance" })).items;
  const RANK = { very_high: 0, high: 1, moderate: 2, low: 3 };
  const reported = rows.filter((r) => r.has_report);
  assert.deepEqual(rows.slice(0, reported.length).map((r) => r.id), reported.map((r) => r.id), "books with a report come first");
  for (let i = 1; i < reported.length; i++) assert.ok((RANK[reported[i - 1].relevance] ?? 4) <= (RANK[reported[i].relevance] ?? 4), "relevance never rises down the list");
});

test("library rows carry the card indicators; covers are checked on import and served one per message", async () => {
  const reader = userWithRole("reader");
  const rows = (await reader.call("library.list", { sort: "title" })).items;
  const a = rows.find((r) => r.id === "S-test-a");
  assert.equal(a.glance.claims, 32);
  assert.equal(typeof a.glance.evidence_classes, "object");
  assert.equal(a.glance.full_reading, false);
  assert.equal(rows.find((r) => r.id === "S-test-b").glance, null, "a book without a report has nothing to show");
  await assert.rejects(reader.call("book.cover", { id: "S-test-a" }), { code: "not_found" }, "this bundle has no covers");

  // A bundle with a cover: imported, then served as base64 with its hash.
  const dir = makeBundle(join(home, "with-cover"), { bundleId: "VLB-withcover00001", cover: true });
  validateBundle(dir);
  const lib = new Library({ home: join(home, "cover-home"), config: {}, update(fn) { fn(this.config); } });
  lib.import(dir);
  const c = lib.cover("S-test-a");
  assert.equal(c.mime, "image/jpeg");
  assert.deepEqual(Buffer.from(c.data, "base64"), FAKE_JPEG);
  assert.equal(lib.cover("S-test-b"), null);

  // Fails closed: a cover that does not match its hash, or is not a JPEG, refuses the whole bundle.
  writeFileSync(join(dir, "covers", "S-test-a.jpg"), Buffer.concat([FAKE_JPEG, Buffer.from("x")]));
  assert.throws(() => validateBundle(dir), /cover hash differs/);
  writeFileSync(join(dir, "covers", "S-test-a.jpg"), Buffer.from("GIF89a"));
  assert.throws(() => validateBundle(dir), /not a JPEG/);
  writeFileSync(join(dir, "covers", "S-test-a.jpg"), Buffer.alloc(14_000, 0xff));
  assert.throws(() => validateBundle(dir), /at most 13000/);
});

test("book.text serves one reading page at a time and remembers each person's place", async () => {
  const before = library.currentId;
  library.import(makeBundle(join(home, "with-text"), { bundleId: "VLB-withtext000001", padding: 30, text: true }));
  after(() => store.update((c) => (c.library.current = before)));
  const a = userWithRole("reviewer");
  const b = userWithRole("reviewer");
  const first = await a.call("book.text", { id: "S-test-a" });
  assert.equal(first.block, 0, "with no place yet, the first page");
  assert.equal(first.blocks, 3);
  assert.equal(first.paras[0].text, "Texto sintético, página 1.");
  assert.equal((await a.call("book.text", { id: "S-test-a", block: 2 })).saved, 2);
  assert.equal((await a.call("book.text", { id: "S-test-a" })).block, 2, "reopening goes back to where this person left off");
  assert.equal((await b.call("book.text", { id: "S-test-a" })).block, 0, "each person has their own place");
  assert.equal((await a.call("book.text", { id: "S-test-a", block: 99 })).block, 2, "past the end: the last page");
  await a.call("book.text", { id: "S-test-a", block: 1, remember: false });
  assert.equal((await a.call("book.text", { id: "S-test-a" })).block, 2, "remember: false leaves the place alone");
  const place = await a.call("book.place", { id: "S-test-a" });
  assert.equal(place.block, 2, "book.place tells where this person is, without the text");
  assert.equal(place.blocks, 3);
  assert.equal(place.paras, undefined);
  assert.equal((await b.call("book.place", { id: "S-test-a" })).block, null, "nobody else's place");
  await assert.rejects(a.call("book.text", { id: "S-test-b" }), { code: "not_found" });
  const reader = userWithRole("reader");
  await assert.rejects(reader.call("book.text", { id: "S-test-a" }), { code: "forbidden" }, "the full text is not for readers");
  assert.ok(!(await reader.call("info")).methods.includes("book.text"));

  const dir = makeBundle(join(home, "bad-text"), { bundleId: "VLB-badtext0000001", text: true });
  const lib = JSON.parse(readFileSync(join(dir, "library.json"), "utf8"));
  lib.sources[0].text_blocks = 4;
  writeFileSync(join(dir, "library.json"), JSON.stringify(lib));
  assert.throws(() => validateBundle(dir), /text has 3 blocks, the row says 4/);
});

test("book.details pages the rest of the report", async () => {
  const reader = userWithRole("reader");
  assert.ok((await reader.call("info")).methods.includes("book.details"));
  const pg = await reader.call("book.details", { id: "S-test-a" });
  assert.equal(pg.next, null);
  assert.equal(pg.total, pg.items.length);
  await assert.rejects(reader.call("book.details", { id: "S-test-b" }), { code: "not_found" });
});

test("an observation whose hash differs from its claim's is refused at import", async () => {
  const dir = makeBundle(join(home, "mismatch"), { bundleId: "VLB-mismatch000001" });
  const p = join(dir, "books", "S-test-a.json");
  const b = JSON.parse(readFileSync(p, "utf8"));
  b.conflicts[0].target_hash = "different";
  writeFileSync(p, JSON.stringify(b));
  assert.throws(() => validateBundle(dir), /hash differs/);
});

async function allDecisions(client, book) {
  const out = [];
  let offset = 0;
  for (;;) {
    const pg = await client.call("review.list", { book, offset });
    out.push(...pg.decisions);
    if (pg.next === null) return out;
    offset = pg.next;
  }
}

test("a reviewer can withdraw a decision; it stops counting and the ledger keeps it", async () => {
  const r = userWithRole("reviewer");
  const t = await current(r);
  await r.call("review.submit", { ...t.claim, decision: "agree" });
  let mine = (await allDecisions(r, "S-test-a")).filter((d) => d.mine && d.target_type === "claim");
  assert.equal(mine.length, 1);
  const w = await r.call("review.withdraw", { book: t.claim.book, target_type: "claim", target_id: t.claim.target_id });
  assert.equal(w.decision, "withdrawn");
  mine = (await allDecisions(r, "S-test-a")).filter((d) => d.mine && d.target_type === "claim");
  assert.equal(mine.length, 0);
  await assert.rejects(r.call("review.withdraw", { book: t.claim.book, target_type: "claim", target_id: t.claim.target_id }), { code: "not_found" });
  const reader = userWithRole("reader");
  await assert.rejects(reader.call("review.withdraw", { book: t.claim.book, target_type: "claim", target_id: t.claim.target_id }), { code: "forbidden" });
});

test("the owner's overview and summary by author; others may not see them", async () => {
  const owner = userWithRole("owner");
  const o = await owner.call("library.overview");
  assert.equal(o.reports, 1);
  assert.equal(o.unanalyzed, 1);
  assert.equal(o.review.observations, o.review.untouched + o.review.reviewed + o.review.disputed + o.review.final);
  assert.equal(o.alignment.bands.reduce((a, b) => a + b.count, 0) + o.alignment.unscored, 1);
  assert.ok(Array.isArray(o.editors) && Array.isArray(o.needs_review));
  const a = await owner.call("library.authors", { sort: "pending" });
  assert.ok(a.items.length >= 1 && "score_avg" in a.items[0] && "untouched" in a.items[0]);
  const r = userWithRole("reviewer");
  await assert.rejects(r.call("library.overview"), { code: "forbidden" });
  await assert.rejects(r.call("library.authors"), { code: "forbidden" });
});
