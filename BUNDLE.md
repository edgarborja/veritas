# Library bundle format (`veritas-library-1`)

A bundle is a directory produced by an analysis pipeline and imported into a worker with `veritas library import <dir>`.
The worker validates it and refuses it whole if anything is malformed. Bundles are private data: do not commit them.

```
<dir>/library.json
<dir>/books/<source_id>.json     one per source with has_report: true
<dir>/covers/<source_id>.jpg     optional cover thumbnail, for sources whose row has `cover`
<dir>/text/<source_id>.json      optional text for the reading view, for sources whose row has `text_blocks`
```

Identifiers (`bundle_id`, source ids, claim ids) match `^[A-Za-z0-9_-]{1,64}$`. Each file is at most 2 MB.
Each single conflict, claim, source row, report section and rubric entry, and the book's header (the book file without
its `claims`, `conflicts`, long report sections and rubric reasons: see `book.get` in PROTOCOL.md), must stay under 19 KB
of JSON, because each is sent in one relay message (PROTOCOL.md, large payloads). The report as a whole may be longer: the
worker sends `summary`, `thesis`, `critical_warnings` and the ratings in the header and the rest through `book.details`. Import refuses larger items. Each observation's `target_hash` must equal its claim's.
Unknown fields are kept and ignored. Text fields are shown as plain text, never as HTML.
`title` is the title shown to readers (in the viewer's language); when it is a translation, `original_title` keeps the
title as printed and `title_source` says where the translation came from.

## library.json

| Field | Type | Notes |
|---|---|---|
| `format` | `"veritas-library-1"` | required |
| `bundle_id` | id | required; a content hash is a good choice |
| `name` | string | shown as the page title |
| `generated_at` | ISO time | |
| `notice` | string | shown in a banner (e.g. a confidentiality notice) |
| `framework` | object | required; labels for everything below |
| `sources` | list | required; one row per registered source |

### framework

Everything the viewer labels comes from here, so Veritas carries no fixed theology or rubric.

| Field | Shape |
|---|---|
| `name`, `disclaimer`, `authority`, `policy_version` | strings |
| `rubric` | `[{ id, label, weight }]` |
| `evidence_classes` | `[{ id, label }]` |
| `conflict_classes` | `[{ id, label, tone }]`, tone one of `red amber blue grey green`; id `none` means no conflict |
| `error_codes`, `argument_validity`, `bands`, `states` | `[{ id, label }]` |
| `decisions` | `[{ id, label }]` for the ids the worker accepts (`agree disagree revise defer request_more_review`) |

### source row

`{ id, title, original_title?, title_source?, authors[], year, language, state, group: {id, role}|null, has_report, claims, conflicts: {class: n},
score, score_status, relevance, depth, target_hash? }`

`cover` (optional, on a source row): the first 16 or more hex digits of the SHA-256 of `covers/<id>.jpg`, a JPEG of at
most 13,000 bytes (it is sent base64 in one message by `book.cover`). Import refuses a bundle whose cover is missing,
too large, not a JPEG or does not match its hash. The viewer shows a plain tile when there is no cover.

`text_blocks` (optional, on a source row): the number of reading pages in `text/<id>.json`, which is
`{ format: "veritas-text-1", id, blocks: [{ pdf, printed, paras: [{ id, kind, page, text, cont? }] }] }` (at most
16 MB). A block is one reading page, about what a half-letter page holds at a readable size; `kind` is `paragraph`,
`heading`, `blockquote` or `footnote`; `cont` marks the rest of a paragraph that began on the page before. Each block
must stay under 18,000 bytes of JSON. Import refuses a text whose block count differs from the row.

`text_translation` (optional, on a source row with `text_blocks`): `es-machine` when the text is a Spanish machine
translation of a book in another language, `mixed` when only some paragraphs are translated. The reader says so above
the text. Absent when the text is the book's own.

## books/<id>.json

| Field | Notes |
|---|---|
| `id` | must equal the file name and the source row |
| `target_hash` | required; identifies this exact report version. Review decisions bind to it. |
| `report` | `{ summary, thesis, method, contributions[], strengths[], weaknesses[], critical_warnings[], limitations[], proposed_use, conditions }` |
| `rubric` | `[{ id, rating (0–4 or null), positive, negative, claim_ids[] }]` |
| `score`, `rated_weight`, `score_status`, `relevance`, `depth`, `policy_version`, `publisher`, `coverage` | |
| `conflicts` | `[{ claim_id, class, statement (what the book says), flagged? (the analysis's formulation of the flagged point; AI voice), status_note, evidence_class, errors[], location, target_hash, passages: [{ ref, start, end, relation, explanation, verses: [{ n, text, in_range }] }] }]` |
| `claims` | `[{ id, statement, speaker, stance, importance, claim_type, location, evidence_class, review_status, argument_validity, conflict_class, treatment, narrowed, rationale, dissent, errors[], target_hash }]` |

`location` is `{ printed_page, pdf_page, epub_location }` (any may be null). `errors[]` items are `{ code, severity, status }`.

When a new bundle changes a report's or claim's `target_hash`, earlier decisions on it are shown as stale.

### Editions

`other_editions` (optional, on a source row): other editions or translations of the same work that the pipeline left
out of the bundle, as `[{ title, year, language }]`. Only one edition of a work is reviewed.
