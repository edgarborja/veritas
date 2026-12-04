# Veritas protocol

The wire contract between the Veritas viewer (`viewer/`, a static page) and a Veritas worker (`worker/`), both built on `shared/`. It follows the [worker–viewer architecture](https://github.com/edgarborja/worker-viewer-architecture): private request and response over Nostr relays. The transport sections below are kept from that architecture; [Veritas methods](#veritas-methods) is specific to this app.

Worker and viewer are separate programs, and this document is what keeps them compatible. Keep it true.

The words MUST, SHOULD and MAY are used as in RFC 2119.

## Building blocks

| Piece | Standard |
|---|---|
| Event format, signatures, subscriptions, kind ranges | [NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md) |
| Encryption between two keys | [NIP-44](https://github.com/nostr-protocol/nips/blob/master/44.md) version 2 |
| Event expiration | [NIP-40](https://github.com/nostr-protocol/nips/blob/master/40.md) |
| Human-readable keys (`npub1…`) | [NIP-19](https://github.com/nostr-protocol/nips/blob/master/19.md) |

Use a maintained library for all of them. Veritas uses [`nostr-tools`](https://github.com/nbd-wtf/nostr-tools). Do not implement the cryptography yourself.

## Identities

* The worker has one secp256k1 keypair, generated on first run and stored on its machine.
* Each viewer installation (one browser profile) has its own keypair, generated in the browser.
* A user is a viewer public key on the worker's allow list. There are no usernames, passwords or sessions.

## Event kinds

| Kind | Direction | Content | Stored by relays |
|---|---|---|---|
| `25910` | viewer → worker | NIP-44 encrypted request | no (ephemeral) |
| `25911` | worker → viewer | NIP-44 encrypted response | no (ephemeral) |
| `35910` | worker → anyone | plaintext status, optional | newest only (addressable, `d` = `status`) |

These numbers are Veritas's own (defined in `shared/protocol.js`), so its events never collide with another application's. Check the [list of assigned kinds](https://github.com/nostr-protocol/nips#event-kinds) and pick unassigned ones. Define them in one file.

### Choosing kinds

The range decides what relays do with an event, and this is the most consequential choice in the protocol.

| Range | Relay behavior | Use for |
|---|---|---|
| `1000`–`9999` regular | stored | Commands that should survive a short disconnection of the worker |
| `20000`–`29999` ephemeral | forwarded to live subscribers, not stored | Requests and responses where a lost message is simply retried |
| `30000`–`39999` addressable | newest event per (kind, author, `d` tag) is stored, older ones replaced | Current state: status, configuration, a published record |

**Ephemeral** is the safe default for RPC. Nothing lingers on relays, and a restarted worker cannot receive old commands. The price: if the worker's socket to a relay is down at the moment a request is published, the request is gone, and the viewer must time out and retry.

**Regular** kinds let a relay hand over what arrived during a brief gap. If you use them, three things become mandatory:

1. The worker MUST subscribe with `since` set to the current time on every start. Otherwise each restart re-fetches and re-runs every command the relay still holds.
2. Every event MUST carry a short NIP-40 `expiration` (K1 Portal uses about 15 minutes), so relays do not keep commands forever.
3. Mutating methods MUST be safe to receive twice.

**Addressable** kinds are how one side leaves something for the other to find later, with no one online at the same time. A viewer can read the worker's last status without waking it; a viewer can leave an encrypted setting for a worker that is currently off.

## Event format

A request:

```json
{
  "kind": 25910,
  "pubkey": "<viewer public key, hex>",
  "created_at": 1790000000,
  "tags": [
    ["p", "<worker public key, hex>"],
    ["expiration", "1790000120"]
  ],
  "content": "<NIP-44 v2 ciphertext of the request envelope>",
  "id": "…",
  "sig": "…"
}
```

A response has kind `25911`, `pubkey` set to the worker, a `p` tag naming the viewer, the same kind of `expiration`, and one more tag: `["e", "<id of the request event>"]`.

* The event is signed by the sender's real key. The receiver authenticates the sender from `pubkey` after verifying `sig`.
* The conversation key is NIP-44's ECDH between the sender's secret key and the recipient's public key.
* `content` is the JSON envelope below, serialized, then encrypted. Plaintext MUST be at most 60,000 bytes.

## Envelopes

Request:

```json
{ "v": 1, "id": "5f1c…32 hex chars", "method": "echo", "params": { "text": "hola" }, "exp": 1790000120 }
```

| Field | Type | Rules |
|---|---|---|
| `v` | integer | Envelope version, currently `1`. |
| `id` | string | 16 to 64 characters from `A–Z a–z 0–9 _ -`. Random, at least 128 bits. Unique per request. |
| `method` | string | A letter followed by letters, digits or dots, at most 64 characters. |
| `params` | object | Optional. Omitted means `{}`. |
| `exp` | integer | Unix seconds after which the request MUST NOT be run. At most 600 seconds ahead. Veritas uses 120. |

The worker MUST reject a request with any other top-level field.

Response:

```json
{ "v": 1, "id": "<same id>", "ok": true, "result": { "text": "hola" } }
{ "v": 1, "id": "<same id>", "ok": false, "error": { "code": "invalid_request", "message": "text must be a string" } }
```

Error codes:

| Code | Meaning |
|---|---|
| `invalid_request` | Malformed envelope or parameters |
| `unsupported_version` | The worker does not speak this `v` |
| `unknown_method` | No such method on this worker |
| `rate_limited` | Too many requests from this key |
| `too_large` | The result does not fit in one message |
| `expired` | `exp` has passed |
| `internal` | The handler failed. The message is a fixed string. |

`message` is for display. Internal details (paths, stack traces, upstream response bodies) MUST NOT be put in it.

## What the worker checks

For every incoming event, in this order. Cheap checks come first, because any stranger can make the worker spend this effort.

1. `kind` is the request kind.
2. `created_at` is within 180 seconds in the past and 90 seconds in the future.
3. The signature is valid.
4. A `p` tag equals the worker's own public key. Without this check, a request captured on its way to one worker could be delivered to another.
5. The content decrypts.
6. The event `id` has not been seen before, and `created_at` is not earlier than the worker's start time. Remember ids for the whole freshness window.
7. The envelope is valid, `v` is supported and `exp` has not passed.
8. The sender is on the allow list. **If not, the worker sends nothing**, unless the method is `pair`.
9. The sender is within its rate limit.
10. The method exists.

Only then does the handler run.

Silence toward strangers is deliberate. An error reply would tell anyone who asks that a worker exists at this key and is online now.

## What the viewer checks

1. Subscribe once, for the life of the page: `{ kinds: [25911], authors: [worker], "#p": [me], since: now − 300 }`.
2. For each event: `pubkey` equals the worker's key, the signature is valid, a `p` tag is the viewer's key, the content decrypts and parses.
3. Match the envelope `id` to a pending call. Ignore anything else. The same response arrives once per relay, so duplicates are normal.

Keep `since` loose. Correctness comes from the `id` match. A tight `since` silently hides valid responses when the two clocks disagree by a few seconds.

A call that gets no response within its timeout (15 seconds in Veritas) ends as "no answer". The viewer MUST NOT present this as proof that the worker is down.

## Pairing

The link:

```
<viewerUrl>?worker=<npub>&relay=<wss url>&relay=<wss url>&name=<label>#invite=<token>
```

* `worker` is the worker's public key. `relay` repeats once per relay and is omitted when the list equals the built-in default. `name` is a display label.
* `invite` is a single-use token. It goes in the URL **fragment**, which browsers do not send to the web host.
* A link MUST NOT contain a secret key.
* The viewer MUST accept only `wss://` relays from a link (plain `ws://` only when the page itself is on `localhost`), and MUST remove the parameters from the address bar after reading them.
* If the viewer already uses a different worker, it MUST ask before switching.

A viewer that opens a link with an invite MUST redeem it without asking the user anything. [viewer.md](viewer.md#onboarding-one-link-no-questions) describes the whole flow.

The method:

| Request | Result |
|---|---|
| `pair { invite, label? }` | `{ status: "approved" }` if the token matches an unused, unexpired invite. The token is consumed and the sender is added to the allow list. Otherwise `{ status: "denied" }`. |
| `pair { label? }` | `{ status: "pending" }`. The sender is recorded for the owner to approve with `users approve <npub>`. |
| `pair` from an allowed key | `{ status: "approved" }` |

The worker stores only the SHA-256 of each token. Invites expire (7 days by default). The pending list is bounded (50); requests without an invite share a small rate budget, and invite checks happen before that budget is consulted, so a flood of junk cannot make a real invitation fail.

K1 Portal uses a stricter rule for a machine that holds money: a pairing request only stages a candidate, and a person must approve it on the machine's own screen. Choose the strength that fits what your worker controls.

## Capability discovery

Workers in the field run old versions. The viewer is updated centrally and moves faster. Do not keep a version compatibility table.

`info` returns:

```json
{ "app": "veritas", "name": "Biblioteca de Ana", "version": "0.1.0", "protocol": 1, "role": "reviewer", "label": "portátil",
  "methods": ["info", "library.summary", "library.list", "book.get", "book.details", "book.conflicts", "book.claims", "review.list", "review.submit"],
  "library": { "bundle_id": "VLB-…", "name": "…", "generated_at": "…", "notice": "…", "sources": 128, "reports": 115 },
  "framework": { "…": "labels, see BUNDLE.md" }, "time": 1790000000000 }
```

The viewer calls `info` when it connects and shows only the features whose methods are listed.

Evolving the protocol:

* Adding a method, or an optional field to a result, needs no version change.
* Receivers of results SHOULD ignore unknown fields and treat a missing optional field the same as `null`.
* Change `v` only when the envelope itself changes meaning.

## Optional public status

When the owner enables it, the worker publishes every 60 seconds:

```json
{ "kind": 35910, "tags": [["d", "status"], ["expiration", "<now + 180>"]], "content": "{\"at\":1790000000000,\"name\":\"Home server\",\"version\":\"0.1.0\"}" }
```

A viewer can read the newest one from a relay without a round trip to the worker, and say "online 20 seconds ago". It is off by default, because it tells the world that this key is a running worker.

## Large payloads

One message carries at most 20,000 bytes of JSON before encryption (`LIMITS.maxPlaintextBytes`). NIP-44 itself allows 65,535, but public relays refuse far less: relay.primal.net rejects ephemeral events over 32,768 bytes, and relay.damus.io limits bytes per minute per key. For more, in order of preference:

1. **Paginate.** Give list methods `page` and `pageSize` with a hard cap. Simple and stateless.
2. **Cap and say so.** Return the newest part and `truncated: true`.
3. **Pass a URL, not bytes.** To get a file onto the worker, send a URL and let the worker download it over HTTPS with its own validation (size, type, and never a private address).
4. **Fragment.** Split a message into numbered parts, each its own event, and reassemble under strict limits: a maximum count, total size, deadline and number of pending messages per sender, plus a hash over the whole. Reassemble only for allowed senders.
5. **Stream.** For output that grows over time, send numbered deltas and a final message that states the count, and let the receiver ask for missing numbers. See [variants.md](variants.md#b-private-streaming-relayllm).

## Deferred work

If a method cannot run immediately, do not hold the request open. Answer at once with `{ ok: true, result: { deferred: true } }` (or a job id), and let the viewer poll a status method, or send a second response with the same `id` when the work is done. The viewer needs a visible "queued" state for this, distinct from "loading".

## Veritas methods

### Roles

The worker gives each paired key one role. The role is stored in the worker's config and comes from the invite that was redeemed (or from `users approve/role` on the command line). It is never taken from a request.

| Role | Can |
|---|---|
| `owner` | everything; their review decisions are marked `final: true` |
| `reviewer` | read the library and record review decisions |
| `reader` | read the library and the recorded decisions |
| `agent` | only `info` and `me.leave` for now; analysis jobs arrive in a later protocol phase |

`veritas init` prints the owner's invite. `veritas pair --invite` grants `reviewer` unless `--role` says otherwise. A key approved by hand from the pending list is a `reader` unless `--role` is given. Keys paired before roles existed are readers.

`info.methods` lists only the methods the caller's role may call. Calling anything else returns `forbidden`.

### Paging

Every list result has the form `{ items, offset, next, total }`. A worker fills a page up to about 12 KB of JSON (every message must stay under 20 KB before encryption, because public relays refuse ephemeral events over 32 KB), so the number of items varies; call again with `offset: next` until `next` is `null`.

### Methods

| Method | Roles | Params | Result |
|---|---|---|---|
| `info` | all | — | see [Capability discovery](#capability-discovery) |
| `library.summary` | owner, reviewer, reader | — | `{ sources, reports, pending, claims, conflicts: {class: n}, relevance: {band: n}, reviewed_books }` |
| `library.list` | owner, reviewer, reader | `offset?`, `q?` (title, original title, author or id; accents ignored), `tab?` (`pending`, `done`, `all`), `flag?` (`contradiction`, `stale`, `attention` — owner only), `sort?` (`next` default, `title`, `score`, `conflicts`, `relevance`), `relevance?`, `conflict?`, `only_reports?` | page of source rows (BUNDLE.md), each with `mine` (the caller's progress, below) and `glance`: `{ claims, evidence_classes, argument_validity, full_reading }` (the book's evaluated claims counted by class, for the library cards), or `null` for a source without a report |
| `me.summary` | owner, reviewer, reader | — | `{ name, role, books: { done, in_progress, pending, unanalyzed }, stale_decisions, contradiction_books_open, next }`; the owner also gets `awaiting_final` and `awaiting_final_books` |
| `book.get` | owner, reviewer, reader | `id` | the book's header: the book file without `claims` and `conflicts`, with `report` reduced to `summary`, `thesis` and `critical_warnings` and `rubric` reduced to `{ id, rating, weight? }`; plus `source` (its row), `counts: { claims, conflicts }` and `indicators: { claims, observations, conflict_classes, evidence_classes, argument_validity }` (counts over the book's evaluated claims; a claim without a class counts as `none` / `unresolved` / `unknown`). Small enough for one message however long the report |
| `book.cover` | owner, reviewer, reader | `id` | `{ id, cover, mime: "image/jpeg", data }`: the source's cover thumbnail, base64, one per message; `cover` is the row's hash, so a viewer may keep it while the hash is the same. `not_found` when the source has none |
| `book.text` | owner, reviewer | `id`, `block?`, `remember?` | one reading page of the book's text: `{ id, block, blocks, pdf: [first, last]|null, printed: [first, last]|null, paras: [{ id, kind, page, text, cont? }], saved }`. Without `block`, the page where the caller left off (or the first). Asking for a `block` saves it as the caller's place in that book (per person, in the worker's `positions.json`) unless `remember` is `false`. `not_found` when the bundle has no text for the book. Not for readers: it is the full text of a licensed work |
| `book.place` | owner, reviewer | `id` | where the caller left off in the book's text, without the text: `{ id, blocks, block: n|null, at: iso|null }` (`block` null: not started). For the book page's reading card |
| `book.details` | owner, reviewer, reader | `id`, `offset?` | page of the rest of the report: items `{ kind: "report", key, value }` (each remaining report section) and `{ kind: "rubric", id, positive, negative, claim_ids }` (the reasons behind each rating). Fetched when the reader asks for them |
| `book.conflicts` | owner, reviewer, reader | `id`, `offset?` | page of conflicts, each with its Bible passages and verse text |
| `book.claims` | owner, reviewer, reader | `id`, `offset?` | page of evaluated claims |
| `me.leave` | all | — | `{ left: true }`: removes the caller's own key from the allow list (unlinking a device) |
| `library.overview` | owner | — | the whole library at a glance: `{ sources, reports, unanalyzed, conflicts, relevance, alignment: { bands: [{from,to,count}], unscored, median }, review: { observations, untouched, reviewed, disputed, final, reports_final }, awaiting_final_books, editors: [{label, role, decided, last_at}], needs_review: [{id, title, contradictions, observations, untouched, reviewed, disputed, final}] }` |
| `library.authors` | owner | `offset?`, `sort?` (`name` · `score` · `contradictions` · `pending`) | a page of `{ name, books, reports, book_ids, score_avg, score_min, contradictions, observations, untouched }` |
| `review.withdraw` | owner, reviewer | `book`, `target_type`, `target_id` | the ledger entry (`decision: "withdrawn"`): the caller's decision on that target no longer counts; the history stays. `not_found` if the caller has none |
| `review.list` | owner, reviewer, reader | `book`, `offset?` | a page `{ book, decisions, hidden, offset, next, total }`: the latest decision of each reviewer on each target of that book, with `stale` (the target changed since) and `mine`. See [independent judgment](#independent-judgment). |
| `review.submit` | owner, reviewer | `book`, `target_type` (`book` or `claim`), `target_id`, `target_hash`, `decision`, `comment?` | the stored record |

### Progress

An **observation** is one entry of `book.conflicts`. For each book, `mine` is
`{ status, observations, decided, deferred, stale, report_decision, report_stale }`:

* an observation is *decided* when the caller's latest decision on it is for its current `target_hash` and is not `defer`; *deferred* when it is `defer`; *stale* when it was for an older version;
* `status` is `unanalyzed` (no report), `pending` (no decision at all), `done` (every observation decided and a current, non-deferred decision on the report) or `in_progress`.

`sort: "next"` orders books for "what to review next": books with a stale decision of the caller, then books in progress, then pending books with a possible contradiction, then other pending books, then done books, then unanalyzed ones; within each group by relevance (`very_high` first) and then by number of observations.

`awaiting_final` (owner only) counts targets whose current reviewer decisions disagree (more than one of `agree`, `revise`, `disagree`) or include `request_more_review`, and that have no current, non-deferred decision of an owner.

The draft `score` (and `rated_weight`) is returned to owners only.

### Independent judgment

A reviewer does not see other people's decisions on a target until they have a current decision on it themselves; `hidden` maps `"<target_type>:<target_id>"` to the number of decisions withheld. Readers see only owners' final decisions. Owners see everything.

`review.submit` rules:

* `decision` is one of `agree`, `disagree`, `revise`, `defer`, `request_more_review`. `disagree` and `revise` need a non-empty `comment` (at most 2,000 characters).
* `target_hash` MUST be the hash the viewer was shown. If the target has changed in the current bundle, the call fails with `stale` and nothing is stored.
* The record carries the reviewer's public key (from the event signature), label (the name given in their invite) and role, the bundle id and the time. The worker appends it to `reviews.jsonl` in its home directory and never rewrites or deletes a record; a newer decision supersedes an older one from the same key.
* A recorded decision is not an approval of the book or its theology. It is a reviewer's response to an AI screening report. Whatever process consumes these records decides what they mean.

### Error codes added by Veritas

| Code | Meaning |
|---|---|
| `forbidden` | the caller's role does not allow this method |
| `no_library` | the worker has not imported a library bundle yet |
| `not_found` | no such book (with a report) or claim in the current bundle |
| `stale` | `review.submit` against a target that has changed |

### Observation review states (owner overview)

For each observation, across all editors' current decisions: **untouched** (no editor has decided, or only
deferred), **reviewed** (editors decided and agree), **disputed** (editors disagree, or one asked for another
opinion, and the owner has not decided), **final** (the owner decided). A withdrawn decision counts as none.
