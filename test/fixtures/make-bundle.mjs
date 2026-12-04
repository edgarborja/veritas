// Builds a SYNTHETIC library bundle for tests. Every title, claim and passage here is invented placeholder
// text; it is not taken from any book and asserts nothing theological.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

/** Not a picture: just bytes that start like a JPEG, enough for the bundle checks. */
export const FAKE_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("synthetic cover bytes")]);

export function makeBundle(dir, { bundleId = "VLB-test0000000001", claimHash = "h-claim-1", bookHash = "h-book-1", padding = 0, cover = false, text = false } = {}) {
  mkdirSync(join(dir, "books"), { recursive: true });
  const framework = {
    id: "test-framework",
    name: "Marco de prueba",
    rubric: [{ id: "alignment", label: "Alineación", weight: 100 }],
    evidence_classes: [{ id: "T1", label: "explícita" }],
    conflict_classes: [{ id: "contradiction", label: "Contradicción", tone: "red" }, { id: "none", label: "Sin conflicto", tone: "green" }],
    error_codes: [],
    decisions: [{ id: "agree", label: "de acuerdo" }],
  };
  const sources = [
    { id: "S-test-a", title: "Libro de prueba A", authors: ["Autor Ficticio"], has_report: true, claims: 2,
      conflicts: { contradiction: 1 }, score: 50, relevance: "high", target_hash: bookHash,
      cover: cover ? createHash("sha256").update(FAKE_JPEG).digest("hex").slice(0, 16) : null,
      ...(text ? { text_blocks: 3 } : {}) },
    { id: "S-test-b", title: "Libro de prueba B", authors: ["Otra Autora"], has_report: false, claims: 0, conflicts: {} },
  ];
  const claims = Array.from({ length: 2 + padding }, (_, i) => ({
    id: `C${String(i + 1).padStart(2, "0")}`, statement: `Afirmación sintética ${i + 1}. ${"x".repeat(padding ? 3000 : 0)}`,
    conflict_class: i === 0 ? "contradiction" : "none", target_hash: i === 0 ? claimHash : `h-claim-${i + 1}`,
  }));
  const book = {
    id: "S-test-a", target_hash: bookHash, score: 50, relevance: "high",
    report: { summary: "Resumen sintético.", thesis: "Tesis sintética." },
    rubric: [{ id: "alignment", rating: 2 }],
    conflicts: [{ claim_id: "C01", class: "contradiction", statement: "Afirmación sintética 1.", target_hash: claimHash,
      passages: [{ ref: "Ref 1:1", start: "GEN.1.1", end: "GEN.1.1", relation: "contradicts", explanation: "Explicación sintética.",
        verses: [{ n: "1:1", text: "Texto de versículo de prueba.", in_range: true }] }] }],
    claims,
  };
  writeFileSync(join(dir, "library.json"), JSON.stringify({ format: "veritas-library-1", bundle_id: bundleId, name: "Biblioteca de prueba",
    generated_at: "2026-01-01T00:00:00Z", framework, sources }));
  writeFileSync(join(dir, "books", "S-test-a.json"), JSON.stringify(book));
  if (text) {
    mkdirSync(join(dir, "text"), { recursive: true });
    const blocks = [0, 1, 2].map((k) => ({ pdf: [k + 1, k + 1], printed: null, paras: [{ id: `P${k}`, kind: "paragraph", page: null, text: `Texto sintético, página ${k + 1}.` }] }));
    writeFileSync(join(dir, "text", "S-test-a.json"), JSON.stringify({ format: "veritas-text-1", id: "S-test-a", blocks }));
  }
  if (cover) {
    mkdirSync(join(dir, "covers"), { recursive: true });
    writeFileSync(join(dir, "covers", "S-test-a.jpg"), FAKE_JPEG);
  }
  return dir;
}
