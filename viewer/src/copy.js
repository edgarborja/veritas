// Words. Labels for the library's own vocabulary come from its framework (info.framework); the texts below are
// the fallbacks for an older library, plus the wording that belongs to the page itself: the decision buttons,
// whose meaning must be identical for everyone, and the phrases built around counts.

/** What each role can do, said without guessing anyone's gender. Shown in «Ayuda», not in the header. */
export const ROLE_CAN = { owner: "Responsable de la biblioteca", reviewer: "Puede revisar", reader: "Puede consultar" };
/** Who signed a decision when the record carries no name. */
export const ROLE_AS_AUTHOR = { owner: "La persona responsable", reviewer: "Otra persona", reader: "Otra persona", agent: "Análisis de IA" };

/** Order in which observations are reviewed, and the page's fallback names. */
export const CLASS_ORDER = ["contradiction", "tension", "disputed", "insufficient_support"];
const CLASS_FALLBACK = {
  contradiction: "Posible contradicción",
  tension: "Tensión",
  disputed: "Interpretación en disputa",
  insufficient_support: "Poco respaldo bíblico",
  none: "Sin observaciones",
};
/** How each class reads inside a count: "1 posible contradicción · 4 tensiones". */
const CLASS_COUNT = {
  contradiction: ["posible contradicción", "posibles contradicciones"],
  tension: ["tensión", "tensiones"],
  disputed: ["en disputa", "en disputa"],
  insufficient_support: ["con poco respaldo", "con poco respaldo"],
};
export const CLASS_HELP = {
  contradiction: "Lo que dice el libro parece chocar con lo que afirma el texto bíblico.",
  tension: "No llega a contradecir la Escritura, pero cuesta conciliarlo con algún pasaje.",
  disputed: "Personas que leen la Biblia con atención entienden este punto de maneras distintas.",
  insufficient_support: "El libro lo afirma con más seguridad de la que permiten los textos que cita.",
};

const FALLBACK = {
  evidence_classes: {
    T1: "La Escritura lo dice expresamente",
    T2: "Se desprende con claridad de varios pasajes",
    T3: "Es una inferencia razonable",
    T4: "Es una interpretación en disputa",
    T5: "Es especulativo o tiene poco respaldo",
    T6: "No es compatible con el texto bíblico",
  },
  relations: { contradicts: "contradice", challenges: "pone en duda", qualifies: "matiza" },
  argument_validity: {
    sound: "sólido",
    sound_with_qualifications: "sólido con matices",
    defective: "defectuoso",
    indeterminate: "no se pudo determinar",
    not_applicable: "no aplica",
  },
  bands: { very_high: "muy alta", high: "alta", moderate: "moderada", low: "baja", unknown: "sin determinar" },
  treatments: {
    eligible: "Se puede usar",
    eligible_with_limits: "Se puede usar con límites",
    qualified: "Presentar con matices",
    not_teaching: "No presentar como enseñanza establecida",
    reject_as_stated: "No usar tal como está",
    withhold: "Dejar en suspenso",
    out_of_scope: "Fuera del tema",
  },
  severities: { critical: "grave", material: "importante", minor: "menor" },
  conflict_classes: CLASS_FALLBACK,
};

const BIBLE_NAMES = { RVR1960: "Reina-Valera 1960", RV1909: "Reina-Valera 1909", RVA: "Reina-Valera Antigua" };

/** Lookup tables built once from the library's framework. */
export function buildVocabulary(framework) {
  const f = framework ?? {};
  const tables = {};
  for (const [key, value] of Object.entries(f)) {
    if (Array.isArray(value)) tables[key] = new Map(value.filter((x) => x && x.id !== undefined).map((x) => [x.id, x]));
  }
  const label = (table, id) => {
    if (id === null || id === undefined || id === "") return "";
    return tables[table]?.get(id)?.label ?? FALLBACK[table]?.[id] ?? String(id);
  };
  const known = [...(tables.conflict_classes?.keys() ?? CLASS_ORDER)].filter((id) => id !== "none");
  const classOrder = [...CLASS_ORDER.filter((id) => known.includes(id)), ...known.filter((id) => !CLASS_ORDER.includes(id))];
  // The Bible version shown next to every passage comes from the library; RVR1960 is only the fallback.
  const bibleVersion = typeof f.bible_version === "string" && f.bible_version.trim() ? f.bible_version.trim().slice(0, 24) : "RVR1960";
  return {
    raw: f,
    label,
    rubric: f.rubric ?? [],
    classOrder,
    bibleVersion,
    bibleName: BIBLE_NAMES[bibleVersion] ? `${BIBLE_NAMES[bibleVersion]} (${bibleVersion})` : bibleVersion,
    classLabel: (id) => label("conflict_classes", id),
    tone: (id) => tables.conflict_classes?.get(id)?.tone ?? { contradiction: "red", tension: "amber", disputed: "blue" }[id] ?? "grey",
    /** "1 posible contradicción · 4 tensiones · 3 en disputa" from a { class: n } map. */
    classCounts(conflicts) {
      return classOrder
        .filter((id) => conflicts?.[id] > 0)
        .map((id) => {
          const c = conflicts[id];
          const words = CLASS_COUNT[id];
          return `${c} ${words ? words[c === 1 ? 0 : 1] : label("conflict_classes", id).toLowerCase()}`;
        });
    },
  };
}

export const totalObservations = (conflicts) => Object.entries(conflicts ?? {}).reduce((a, [k, v]) => (k === "none" ? a : a + (v || 0)), 0);

/**
 * The decision buttons. Fixed by the page: these five values are protocol, and their wording is critical.
 * Every button has the same structure (a main word and a clarification) so the three weigh the same.
 */
export const DECIDE = {
  claim: {
    question: "¿Tiene razón la IA?",
    rule: "No juzga al libro: juzga si la observación de la IA es acertada (el libro dice eso y el pasaje plantea esa dificultad).",
    options: [
      { id: "agree", main: "Sí", sub: "la IA tiene razón" },
      { id: "revise", main: "En parte", sub: "hay que matizar la observación", prompt: "¿Qué habría que matizar o corregir en la observación?", required: true },
      { id: "disagree", main: "No", sub: "la IA se equivocó", prompt: "¿En qué se equivocó la IA?", required: true },
    ],
    said: { agree: "Sí, la IA tiene razón", revise: "En parte: hay que matizar la observación", disagree: "No, la IA se equivocó", defer: "Decidir después", request_more_review: "Pedir otra opinión" },
  },
  book: {
    question: "¿El informe describe bien este libro?",
    rule: "Responda por lo que ha visto al revisar; no hace falta haber leído el libro entero.",
    options: [
      { id: "agree", main: "Sí", sub: "lo describe bien" },
      { id: "revise", main: "En parte", sub: "hay que corregirlo", prompt: "¿Qué habría que corregir?", required: true },
      { id: "disagree", main: "No", sub: "no lo describe bien", prompt: "¿Por qué no lo describe bien?", required: true },
    ],
    said: { agree: "Sí, lo describe bien", revise: "En parte: hay que corregirlo", disagree: "No lo describe bien", defer: "Decidir después", request_more_review: "Pedir otra opinión" },
  },
  /** The short form, used mid-sentence: «Su decisión anterior fue En parte». */
  short: { agree: "Sí", revise: "En parte", disagree: "No", defer: "Decidir después", request_more_review: "Pedir otra opinión" },
  notePrompt: { agree: "Nota (opcional)", request_more_review: "¿Qué debería mirar la otra persona? (opcional)", defer: "Nota (opcional)" },
};

/** What the AI claims, by type of observation: said above the question so the reviewer knows what «Sí» confirms. */
const CLAIMED = {
  contradiction: ["La IA dice que esta afirmación del libro contradice el pasaje bíblico.", "sí lo contradice"],
  tension: ["La IA dice que esta afirmación del libro es difícil de conciliar con el pasaje bíblico.", "sí cuesta conciliarlos"],
  disputed: ["La IA dice que este punto está en disputa: lectores atentos de la Biblia lo entienden de maneras distintas.", "sí es un punto en disputa"],
  insufficient_support: ["La IA dice que el libro afirma esto con más seguridad de la que permiten los textos que cita.", "sí le falta respaldo"],
};

/** The decision words for one observation, naming what the AI claims for its type. */
export function claimWords(cls) {
  const [claimed, yes] = CLAIMED[cls] ?? [null, null];
  if (!claimed) return DECIDE.claim;
  return {
    ...DECIDE.claim,
    claimed,
    options: DECIDE.claim.options.map((o) => (o.id === "agree" ? { ...o, sub: yes } : o)),
  };
}

/** The states of an observation in the progress row, in words (screen readers, tooltips, «Ayuda»). */
export const STATUS_WORD = { decided: "decidida", deferred: "para después", stale: "para volver a mirar", failed: "sin guardar", open: "sin ver" };
export const PROGRESS_LEGEND = [
  ["current", "La observación que tiene delante"],
  ["decided", "Decidida"],
  ["deferred", "La dejó para después"],
  ["open", "Sin ver"],
  ["stale", "El análisis cambió después de su decisión: conviene volver a mirarla"],
  ["failed", "Su decisión no se pudo guardar todavía"],
];

export function greeting(date = new Date()) {
  const hour = date.getHours();
  return hour < 6 ? "Buenas noches" : hour < 13 ? "Buenos días" : hour < 20 ? "Buenas tardes" : "Buenas noches";
}

/** "unos 20 min": two minutes per observation, rounded to five. */
export function estimate(observations) {
  if (!observations) return "";
  const minutes = Math.max(5, Math.round((observations * 2) / 5) * 5);
  return `unos ${minutes} min`;
}
