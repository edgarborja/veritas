// Invented data for the demonstration mode (?demo). Every book, author, statement and explanation here is
// fictional and written for this file. The Bible verses are quoted from the Reina-Valera 1909 (public domain).
// Never copy content from a real library into this file: the repository is public.

const V = (n, text, in_range = true) => ({ n, text, in_range });
const P = (ref, relation, explanation, verses) => ({ ref, relation, explanation, verses });

const JN18 = (relation, explanation) =>
  P("Juan 18:36", relation, explanation, [
    V("18:35", "Pilato respondió: ¿Soy yo Judío? Tu gente, y los pontífices, te han entregado á mí: ¿qué has hecho?", false),
    V("18:36", "Respondió Jesús: Mi reino no es de este mundo: si de este mundo fuera mi reino, mis servidores pelearían para que yo no fuera entregado á los Judíos: ahora, pues, mi reino no es de aquí."),
    V("18:37", "Díjole entonces Pilato: ¿Luego rey eres tú? Respondió Jesús: Tú dices que yo soy rey. Yo para esto he nacido, y para esto he venido al mundo, para dar testimonio á la verdad. Todo aquél que es de la verdad, oye mi voz.", false),
  ]);
const LK17 = (relation, explanation) =>
  P("Lucas 17:20-21", relation, explanation, [
    V("17:20", "Y preguntado por los Fariseos, cuándo había de venir el reino de Dios, les respondió y dijo: El reino de Dios no vendrá con advertencia;"),
    V("17:21", "Ni dirán: Helo aquí, ó helo allí: porque he aquí el reino de Dios entre vosotros está."),
  ]);
const MT6_33 = (relation, explanation) =>
  P("Mateo 6:33", relation, explanation, [
    V("6:32", "Porque los Gentiles buscan todas estas cosas: que vuestro Padre celestial sabe que de todas estas cosas habéis menester.", false),
    V("6:33", "Mas buscad primeramente el reino de Dios y su justicia, y todas estas cosas os serán añadidas."),
    V("6:34", "Así que, no os congojéis por el día de mañana; que el día de mañana traerá su fatiga: basta al día su afán.", false),
  ]);
const TI6 = (relation, explanation) =>
  P("1 Timoteo 6:9-10", relation, explanation, [
    V("6:9", "Porque los que quieren enriquecerse, caen en tentación y lazo, y en muchas codicias locas y dañosas, que hunden á los hombres en perdición y muerte."),
    V("6:10", "Porque el amor del dinero es la raíz de todos los males: el cual codiciando algunos, se descaminaron de la fe, y fueron traspasados de muchos dolores."),
  ]);
const CO15 = (relation, explanation) =>
  P("1 Corintios 15:24-25", relation, explanation, [
    V("15:23", "Mas cada uno en su orden: Cristo las primicias; luego los que son de Cristo, en su venida.", false),
    V("15:24", "Luego el fin; cuando entregará el reino á Dios y al Padre, cuando habrá quitado todo imperio, y toda potencia y potestad."),
    V("15:25", "Porque es menester que él reine, hasta poner á todos sus enemigos debajo de sus pies."),
    V("15:26", "Y el postrer enemigo que será deshecho, será la muerte.", false),
  ]);
const MT25 = (relation, explanation) =>
  P("Mateo 25:34", relation, explanation, [
    V("25:34", "Entonces el Rey dirá á los que estarán á su derecha: Venid, benditos de mi Padre, heredad el reino preparado para vosotros desde la fundación del mundo:"),
  ]);
const COL1 = (relation, explanation) =>
  P("Colosenses 1:13", relation, explanation, [
    V("1:12", "Dando gracias al Padre que nos hizo aptos para participar de la suerte de los santos en luz:", false),
    V("1:13", "Que nos ha librado de la potestad de las tinieblas, y trasladado al reino de su amado Hijo;"),
    V("1:14", "En el cual tenemos redención por su sangre, la remisión de pecados:", false),
  ]);
const RO14 = (relation, explanation) =>
  P("Romanos 14:17", relation, explanation, [
    V("14:16", "No sea pues blasfemado vuestro bien:", false),
    V("14:17", "Que el reino de Dios no es comida ni bebida, sino justicia y paz y gozo por el Espíritu Santo."),
    V("14:18", "Porque el que en esto sirve á Cristo, agrada á Dios, y es acepto á los hombres.", false),
  ]);
const AC1 = (relation, explanation) =>
  P("Hechos 1:6-7", relation, explanation, [
    V("1:6", "Entonces los que se habían juntado le preguntaron, diciendo: Señor, ¿restituirás el reino á Israel en este tiempo?"),
    V("1:7", "Y les dijo: No toca á vosotros saber los tiempos ó las sazones que el Padre puso en su sola potestad;"),
    V("1:8", "Mas recibiréis la virtud del Espíritu Santo que vendrá sobre vosotros; y me sereís testigos en Jerusalem, y en toda Judea, y Samaria, y hasta lo último de la tierra.", false),
  ]);
const MT5 = (relation, explanation) =>
  P("Mateo 5:3", relation, explanation, [
    V("5:2", "Y abriendo su boca, les enseñaba, diciendo:", false),
    V("5:3", "Bienaventurados los pobres en espíritu: porque de ellos es el reino de los cielos."),
    V("5:4", "Bienaventurados los que lloran: porque ellos recibirán consolación.", false),
  ]);
const JN3 = (relation, explanation) =>
  P("Juan 3:3", relation, explanation, [
    V("3:3", "Respondió Jesús, y díjole: De cierto, de cierto te digo, que el que no naciere otra vez, no puede ver el reino de Dios."),
  ]);
const MT7 = (relation, explanation) =>
  P("Mateo 7:21", relation, explanation, [
    V("7:20", "Así que, por sus frutos los conoceréis.", false),
    V("7:21", "No todo el que me dice: Señor, Señor, entrará en el reino de los cielos: mas el que hiciere la voluntad de mi Padre que está en los cielos."),
    V("7:22", "Muchos me dirán en aquel día: Señor, Señor, ¿no profetizamos en tu nombre, y en tu nombre lanzamos demonios, y en tu nombre hicimos muchos milagros?", false),
  ]);
const MK1 = (relation, explanation) =>
  P("Marcos 1:14-15", relation, explanation, [
    V("1:14", "Mas después que Juan fué encarcelado, Jesús vino á Galilea predicando el evangelio del reino de Dios,"),
    V("1:15", "Y diciendo: El tiempo es cumplido, y el reino de Dios está cerca: arrepentíos, y creed al evangelio."),
  ]);
const MT12 = (relation, explanation) =>
  P("Mateo 12:28", relation, explanation, [
    V("12:27", "Y si yo por Beelzebub echo fuera los demonios, ¿vuestros hijos por quién los echan? Por tanto, ellos serán vuestros jueces.", false),
    V("12:28", "Y si por espíritu de Dios yo echo fuera los demonios, ciertamente ha llegado á vosotros el reino de Dios."),
    V("12:29", "Porque, ¿cómo puede alguno entrar en la casa del valiente, y saquear sus alhajas, si primero no prendiere al valiente? y entonces saqueará su casa.", false),
  ]);
const PS103 = (relation, explanation) =>
  P("Salmos 103:19", relation, explanation, [
    V("103:19", "Jehová afirmó en los cielos su trono; y su reino domina sobre todos."),
    V("103:20", "Bendecid á Jehová, vosotros sus ángeles, poderosos en fortaleza, que ejecutáis su palabra, obedeciendo á la voz de su precepto.", false),
  ]);
const DN2 = (relation, explanation) =>
  P("Daniel 2:44", relation, explanation, [
    V("2:44", "Y en los días de estos reyes, levantará el Dios del cielo un reino que nunca jamás se corromperá: y no será dejado á otro pueblo este reino; el cual desmenuzará y consumirá todos estos reinos, y él permanecerá para siempre."),
  ]);
const MT6_10 = (relation, explanation) =>
  P("Mateo 6:9-10", relation, explanation, [
    V("6:9", "Vosotros pues, oraréis así: Padre nuestro que estás en los cielos, santificado sea tu nombre."),
    V("6:10", "Venga tu reino. Sea hecha tu voluntad, como en el cielo, así también en la tierra."),
    V("6:11", "Danos hoy nuestro pan cotidiano.", false),
  ]);
const RV11 = (relation, explanation) =>
  P("Apocalipsis 11:15", relation, explanation, [
    V("11:15", "Y el séptimo ángel tocó la trompeta, y fueron hechas grandes voces en el cielo, que decían: Los reinos del mundo han venido á ser los reinos de nuestro Señor, y de su Cristo: y reinará para siempre jamás."),
  ]);

/** The pool of invented observations. Books below pick from it. */
export const OBSERVATIONS = {
  politico: {
    class: "contradiction", evidence_class: "T6", page: "87", errors: [{ code: "E08", severity: "material", status: "confirmed" }],
    statement: "El autor sostiene que el Reino de Dios es, ante todo, un orden político que la iglesia debe instaurar en las naciones mediante el ejercicio del poder civil.",
    flagged: "Reduce el Reino de Dios a un orden político instaurado por el poder civil, contra la distinción que Jesús hace ante Pilato.",
    excerpt: "El Reino no es una idea piadosa: es un gobierno. Y un gobierno se ejerce. Mientras la iglesia no ocupe los lugares donde se decide la vida de las naciones, seguirá orando por un Reino que no se atreve a instaurar.",
    status_note: "La afirmación aparece dos veces en el capítulo y el autor no trata ningún pasaje que la limite.",
    treatment: "reject_as_stated", validity: "defective",
    rationale: "El capítulo cita textos sobre la soberanía de Dios y de ellos pasa, sin argumento intermedio, a un programa de gobierno. El pasaje de Juan 18 no se menciona.",
    dissent: "Podría leerse como una exhortación a la participación cívica y no como una definición del Reino.",
    passages: [
      JN18("contradicts", "Ante Pilato, Jesús distingue su reino de los que se defienden por la fuerza. El libro afirma lo contrario y no trata este pasaje."),
      LK17("qualifies", "El Reino no llega de un modo que pueda señalarse en un lugar. Esto limita cualquier identificación con un orden visible."),
    ],
  },
  prosperidad: {
    class: "tension", evidence_class: "T5", page: "112", errors: [{ code: "E03", severity: "material", status: "plausible" }],
    statement: "Según el libro, quien busca primero el Reino recibe siempre prosperidad material, y esa prosperidad es la señal visible de la aprobación de Dios.",
    flagged: "Convierte la promesa de lo necesario en una promesa de abundancia, y la abundancia en señal de aprobación divina.",
    excerpt: "Quien pone primero el Reino no conoce la escasez. La abundancia de su casa es la firma de Dios sobre su vida, la prueba que todos pueden ver de que camina en su favor.",
    treatment: "not_teaching", validity: "defective",
    rationale: "El autor toma «todas estas cosas» como abundancia. En el contexto inmediato son el alimento y el vestido.",
    passages: [
      MT6_33("challenges", "En su contexto, «todas estas cosas» son la comida, la bebida y el vestido de los versículos anteriores. El pasaje promete lo necesario; no presenta la abundancia como señal de aprobación."),
      TI6("challenges", "Pablo advierte contra el deseo de enriquecerse. Cuesta conciliarlo con una prosperidad presentada como señal segura."),
    ],
  },
  presente: {
    class: "tension", evidence_class: "T4", page: "41", errors: [{ code: "E08", severity: "minor", status: "plausible" }],
    statement: "El libro afirma que el Reino ya está presente por completo y que al creyente no le queda nada por esperar.",
    flagged: "Afirma un Reino presente «por completo», sin dejar lugar a la consumación futura que anuncian otros pasajes.",
    treatment: "qualified", validity: "sound_with_qualifications",
    rationale: "La dimensión presente tiene respaldo. Lo que se señala es solo la expresión «por completo».",
    passages: [
      CO15("challenges", "Pablo habla de un fin todavía futuro en el que el reino es entregado al Padre. El «por completo» del libro no deja lugar para ese momento."),
      MT25("qualifies", "El Rey invita a heredar el reino en una escena de juicio que aún no ha ocurrido."),
      COL1("qualifies", "Este pasaje respalda la parte presente de la afirmación: el creyente ya ha sido trasladado. La observación se dirige solo a la palabra «completo»."),
    ],
  },
  iglesia: {
    class: "disputed", evidence_class: "T4", page: "59", errors: [],
    statement: "El autor identifica sin más el Reino de Dios con la iglesia visible, de modo que pertenecer a una equivale a pertenecer al otro.",
    treatment: "qualified", validity: "sound_with_qualifications",
    rationale: "La relación entre Reino e iglesia se entiende de varias maneras entre intérpretes serios. El libro presenta una de ellas como la única.",
    passages: [
      RO14("qualifies", "Pablo describe el Reino por sus frutos en la vida común de los creyentes, sin identificarlo con una institución. Hay lecturas distintas sobre cuán estrecha es esa relación."),
    ],
  },
  dentro: {
    class: "disputed", evidence_class: "T4", page: "23", errors: [{ code: "E05", severity: "minor", status: "plausible" }],
    statement: "El libro lee «el reino de Dios está entre vosotros» como «dentro de cada persona», y de ahí deduce que el Reino es sobre todo una experiencia interior.",
    flagged: "Presenta como única una traducción que admite otra, y saca de ella una conclusión general.",
    treatment: "qualified", validity: "sound_with_qualifications",
    rationale: "La expresión original admite las dos traducciones. El autor no avisa de que existe la otra.",
    passages: [
      LK17("qualifies", "La expresión admite «entre vosotros» o «dentro de vosotros»; esta versión traduce «entre». Jesús habla a fariseos, lo que hace más difícil la lectura interior."),
    ],
  },
  israel: {
    class: "disputed", evidence_class: "T4", page: "140", errors: [],
    statement: "Para el autor, la pregunta de los discípulos sobre la restauración del reino a Israel fue un error que Jesús corrigió.",
    treatment: "qualified", validity: "sound_with_qualifications",
    rationale: "Que la respuesta de Jesús sea una corrección es una lectura posible, no la única.",
    passages: [
      AC1("qualifies", "Jesús no niega la restauración: responde sobre el tiempo y dirige la atención al testimonio. El texto no dice que la pregunta fuera un error."),
    ],
  },
  requisitos: {
    class: "insufficient_support", evidence_class: "T5", page: "76", errors: [{ code: "E10", severity: "minor", status: "plausible" }],
    statement: "El libro asegura que las bienaventuranzas son los requisitos de entrada al Reino.",
    treatment: "not_teaching", validity: "indeterminate",
    rationale: "El pasaje declara de quiénes es el Reino. El libro lo convierte en condición sin mostrar por qué.",
    passages: [
      MT5("qualifies", "El texto declara de quiénes es el Reino; no lo formula como una condición de ingreso. El libro lo afirma con más seguridad de la que da el pasaje."),
      JN3("qualifies", "Cuando Jesús habla expresamente de la entrada, habla de nacer de nuevo."),
    ],
  },
  confesion: {
    class: "tension", evidence_class: "T5", page: "95", errors: [{ code: "E08", severity: "material", status: "plausible" }],
    statement: "El autor enseña que basta confesar a Jesús como Señor para tener asegurada la entrada en el Reino, sin referencia alguna a la obediencia.",
    excerpt: "Basta la confesión. Quien ha dicho con su boca que Jesús es el Señor tiene ya la puerta abierta, y nada de lo que haga después puede cerrarla.",
    treatment: "qualified", validity: "defective",
    rationale: "La afirmación se apoya en textos sobre la confesión y omite los que la unen a hacer la voluntad del Padre.",
    passages: [
      MT7("challenges", "Jesús distingue entre decir «Señor, Señor» y hacer la voluntad del Padre. El libro no menciona este pasaje."),
    ],
  },
  predicacion: {
    class: "tension", evidence_class: "T4", page: "128", errors: [],
    statement: "Se afirma que el Reino avanza únicamente por la predicación y que las obras de misericordia no forman parte de su anuncio.",
    treatment: "qualified", validity: "sound_with_qualifications",
    rationale: "El «únicamente» es lo que se señala; la centralidad de la predicación tiene respaldo.",
    passages: [
      MT12("challenges", "Jesús presenta la liberación de los oprimidos como señal de que el Reino ha llegado, junto a su predicación."),
      MK1("qualifies", "Este pasaje respalda la centralidad de la predicación, que el libro subraya con razón."),
    ],
  },
  alcance: {
    class: "contradiction", evidence_class: "T6", page: "34", errors: [{ code: "E08", severity: "material", status: "confirmed" }],
    statement: "El libro afirma que el reinado de Dios se limita a quienes lo reconocen y no alcanza al resto de la creación.",
    flagged: "Limita el reinado de Dios a quienes lo reconocen.",
    excerpt: "Dios reina allí donde se le deja reinar. Fuera del corazón que lo reconoce, su reinado es solo una posibilidad.",
    treatment: "reject_as_stated", validity: "defective",
    rationale: "El autor confunde el reconocimiento del reinado con su alcance.",
    passages: [
      PS103("contradicts", "El salmo declara que su reino «domina sobre todos», sin limitarlo a quienes lo reconocen."),
      DN2("qualifies", "El reino que Dios levanta se impone sobre los demás reinos; no depende de que lo acepten."),
    ],
  },
  padrenuestro: {
    class: "insufficient_support", evidence_class: "T5", page: "151", errors: [],
    statement: "El autor afirma que, al decir «venga tu reino», el Padrenuestro pide exclusivamente la segunda venida de Cristo.",
    treatment: "not_teaching", validity: "indeterminate",
    rationale: "El «exclusivamente» no se demuestra con el texto citado.",
    passages: [
      MT6_10("qualifies", "La petición continúa con «hágase tu voluntad… en la tierra», lo que sugiere también un alcance presente. El texto no respalda el «exclusivamente»."),
    ],
  },
  progreso: {
    class: "tension", evidence_class: "T4", page: "203", errors: [{ code: "E09", severity: "minor", status: "plausible" }],
    statement: "El libro presenta el reinado final de Cristo como el resultado del progreso gradual de la sociedad.",
    treatment: "qualified", validity: "defective",
    rationale: "Los pasajes citados atribuyen la llegada del reino a la acción de Dios.",
    passages: [
      DN2("challenges", "El reino lo levanta «el Dios del cielo»; el pasaje no lo describe como fruto de un proceso humano."),
      RV11("challenges", "El cambio se anuncia como un acontecimiento, no como una evolución."),
    ],
  },
};

/** Invented claims with no observation, to fill «Todas las afirmaciones». */
export const PLAIN_CLAIMS = [
  { statement: "Jesús comenzó su ministerio anunciando que el Reino de Dios se había acercado.", evidence_class: "T1", validity: "sound", treatment: "eligible", page: "12" },
  { statement: "El Reino pide de quien lo recibe arrepentimiento y fe.", evidence_class: "T1", validity: "sound", treatment: "eligible", page: "15" },
  { statement: "Las parábolas describen el Reino con imágenes de crecimiento lento y oculto.", evidence_class: "T2", validity: "sound", treatment: "eligible", page: "48" },
  { statement: "La oración del Padrenuestro enseña a pedir la venida del Reino.", evidence_class: "T1", validity: "sound", treatment: "eligible", page: "66" },
  { statement: "El Reino tiene una dimensión ya presente y otra todavía esperada.", evidence_class: "T2", validity: "sound_with_qualifications", treatment: "eligible_with_limits", page: "102" },
  { statement: "La justicia y la paz son frutos del Reino en la vida de la comunidad.", evidence_class: "T2", validity: "sound", treatment: "eligible", page: "119" },
];

const REPORT_1 = {
  summary:
    "El libro propone que el Reino de Dios es el tema que une toda la Escritura y recorre, en doce capítulos, cómo se anuncia en los profetas, cómo lo proclama Jesús y qué pide hoy de la iglesia. La primera mitad es expositiva y cuidadosa; la segunda se vuelve programática y saca conclusiones sobre la vida pública que el texto bíblico no siempre sostiene. Está escrito para un lector general, con abundantes citas bíblicas y pocas referencias a otros autores.",
  thesis: "El Reino de Dios ya ha llegado con Jesús y la tarea de la iglesia es hacerlo visible en todos los ámbitos de la sociedad.",
  method: "Exposición temática con citas bíblicas agrupadas por asunto. Apenas dialoga con otras interpretaciones.",
  contributions: ["Presenta el Reino como hilo conductor de los dos Testamentos.", "Recupera el vínculo entre el anuncio de Jesús y los profetas."],
  strengths: ["Claridad de exposición.", "Uso abundante del texto bíblico en los capítulos 1 a 6."],
  weaknesses: ["Pasa de la soberanía de Dios a un programa político sin argumento intermedio.", "Omite los pasajes que limitan sus conclusiones."],
  critical_warnings: [
    "Los capítulos 8 a 10 presentan como enseñanza bíblica un programa político que el texto no establece.",
    "Trata la prosperidad material como señal de la aprobación de Dios.",
    "Afirma que el Reino está presente «por completo», sin lugar para una esperanza futura.",
    "Cita versículos aislados de su contexto en varios puntos clave.",
  ],
  limitations: ["Se leyeron la introducción y los capítulos 1, 4, 8 y 12. Lo que el libro dice en el resto no se evaluó."],
  proposed_use: "Útil como panorama introductorio del tema en sus seis primeros capítulos.",
  conditions: "No usar los capítulos 8 a 10 como base de enseñanza sin contrastarlos con los pasajes señalados.",
};

const genericReport = (title, n) => ({
  summary: `«${title}» es un libro inventado para esta demostración. En una biblioteca real, aquí se lee un resumen de cuatro a seis líneas escrito a partir de las partes del libro que se analizaron: de qué trata, a quién se dirige y cómo está construido.`,
  thesis: "Aquí se lee, en dos o tres líneas, la idea central que el autor defiende.",
  method: "Aquí se describe cómo argumenta el autor.",
  contributions: ["Un aporte de ejemplo."],
  strengths: ["Una fortaleza de ejemplo."],
  weaknesses: ["Una debilidad de ejemplo."],
  critical_warnings: n ? ["Una advertencia de ejemplo sobre el uso de este libro."] : [],
  limitations: ["Se leyó una muestra del libro."],
  proposed_use: "Un uso recomendado de ejemplo.",
  conditions: "Una condición de ejemplo.",
});

const RUBRIC_IDS = ["biblical_alignment", "contextual_faithfulness", "canonical_consistency", "hermeneutical_integrity", "revelation_vs_inference", "contrary_evidence", "source_linguistic_accuracy", "theological_restraint"];

const B = (id, title, authors, year, relevance, obs, extra = {}) => ({ id, title, authors, year, relevance, obs, ...extra });

/** The invented library. `obs` are keys of OBSERVATIONS; null means the book has no report. */
export const BOOKS = [
  B("D-reino-entre", "El Reino entre nosotros", ["Julián Peralta"], 2011, "very_high",
    ["politico", "prosperidad", "presente", "confesion", "predicacion", "iglesia", "dentro", "israel", "requisitos"],
    { publisher: "Editorial Ejemplo", report: REPORT_1, ratings: [2, 2, 3, 2, 1, 1, 3, 2], score: 54.5 }),
  B("D-ciudadanos", "Ciudadanos del cielo", ["Elena Robledo"], 2004, "very_high", ["alcance", "progreso", "padrenuestro", "dentro", "presente"], {
    // Invented: only the most recent edition of a work is reviewed; the others are just named.
    other_editions: [{ title: "Ciudadanos del cielo", year: 1996, language: "es" }, { title: "Citizens of Heaven", year: 1992, language: "en" }], ratings: [3, 3, 3, 2, 2, 2, 3, 3], score: 68 }),
  B("D-venga", "Venga tu Reino: una teología de la esperanza", ["Rut Zaldívar"], 2016, "high",
    ["politico", "alcance", "presente", "predicacion", "dentro", "israel", "requisitos"],
    { original_title: "Thy Kingdom Come: A Theology of Hope", title_source: "traducción de la demostración", language: "en",
      // This invented book is «in English»: its literal excerpts are too, one of them with an automatic translation.
      excerpts: {
        politico: {
          text: "The Kingdom is not a pious idea; it is a government, and a government must be exercised. Until the church takes its seat where the life of nations is decided, it will go on praying for a Kingdom it does not dare to establish.",
          translation_es: "El Reino no es una idea piadosa; es un gobierno, y un gobierno debe ejercerse. Hasta que la iglesia ocupe su asiento allí donde se decide la vida de las naciones, seguirá orando por un Reino que no se atreve a instaurar.",
        },
        alcance: { text: "God reigns wherever he is allowed to reign. Beyond the heart that acknowledges him, his reign is only a possibility." },
      },
      ratings: [2, 3, 2, 2, 2, 1, 3, 2], score: 51 }),
  B("D-corona", "La corona y la cruz", ["Tomás Arrieta"], 1998, "high", ["prosperidad", "confesion", "israel", "iglesia", "requisitos", "padrenuestro"], { ratings: [3, 3, 3, 3, 2, 2, 3, 3], score: 71 }),
  B("D-parabolas", "Parábolas del Reino", ["Ismael Quiroga"], 2020, "very_high",
    ["prosperidad", "presente", "predicacion", "progreso", "iglesia", "israel", "padrenuestro", "requisitos"], { ratings: [3, 4, 3, 3, 3, 2, 3, 3], score: 77 }),
  B("D-trono", "El trono y el altar", ["Clara Villaseñor"], 1987, "high", ["progreso", "dentro", "requisitos"], { ratings: [4, 3, 3, 3, 3, 3, 3, 4], score: 82 }),
  B("D-heraldos", "Heraldos del Rey", ["Benjamín Ocaña", "Lidia Ferrán"], 2009, "moderate", ["confesion", "iglesia", "padrenuestro", "requisitos"], { ratings: [3, 3, 3, 3, 3, 2, 2, 3], score: 72 }),
  B("D-evangelio", "El evangelio del Reino para hoy", ["Noemí Santacruz"], 2013, "moderate", [], { ratings: [4, 4, 3, 4, 3, 3, 3, 4], score: 90 }),
  B("D-hijos", "Hijos del Reino", ["Mateo Lizárraga"], 1995, "moderate", ["predicacion", "progreso", "iglesia", "israel", "padrenuestro"], { ratings: [3, 3, 2, 3, 2, 2, 3, 3], score: 66 }),
  B("D-finanzas", "Finanzas del Reino", ["Óscar Belmonte"], 2018, "low", ["alcance", "prosperidad", "confesion", "iglesia", "dentro", "padrenuestro"], { ratings: [1, 1, 2, 1, 1, 1, 2, 1], score: 31 }),
  B("D-liderazgo", "Liderazgo con propósito eterno", ["Aurora Menchaca"], 2015, "low", ["prosperidad", "iglesia", "requisitos"], { ratings: [2, 2, 2, 2, 2, 2, 3, 2], score: 52 }),
  B("D-habitos", "Hábitos para una vida plena", ["Germán Solórzano"], 2019, "low", ["confesion", "requisitos"], { ratings: [2, 2, 3, 2, 2, 2, 3, 3], score: 58 }),
  B("D-jardin", "El jardín interior", ["Elena Robledo"], 2007, "low", ["israel"], { ratings: [3, 3, 3, 3, 3, 3, 3, 3], score: 75 }),
  B("D-cartas", "Cartas a un joven pastor", ["Julián Peralta"], 1979, "low", [], { ratings: [3, 3, 3, 3, 3, 3, 3, 3], score: 75 }),
  B("D-misiones", "Historia de las misiones en el Caribe", ["Rebeca Alcántara"], 1991, null, null),
  B("D-daniel", "Comentario al libro de Daniel", ["Félix Montenegro"], 2002, null, null),
];
for (const b of BOOKS) {
  if (b.obs && !b.report) b.report = genericReport(b.title, b.obs.length);
  b.rubricIds = RUBRIC_IDS;
}

export const FRAMEWORK = {
  name: "Marco de demostración",
  bible_version: "RV1909",
  disclaimer: "Datos inventados para mostrar el diseño.",
  rubric: [
    { id: "biblical_alignment", label: "Alineación bíblica", weight: 25 },
    { id: "contextual_faithfulness", label: "Fidelidad al contexto", weight: 20 },
    { id: "canonical_consistency", label: "Coherencia canónica", weight: 15 },
    { id: "hermeneutical_integrity", label: "Integridad hermenéutica", weight: 15 },
    { id: "revelation_vs_inference", label: "Revelación e inferencia", weight: 10 },
    { id: "contrary_evidence", label: "Trato de la evidencia contraria", weight: 5 },
    { id: "source_linguistic_accuracy", label: "Exactitud de fuentes y lenguas", weight: 5 },
    { id: "theological_restraint", label: "Moderación teológica", weight: 5 },
  ],
  evidence_classes: [
    { id: "T1", label: "La Escritura lo dice expresamente" }, { id: "T2", label: "Se desprende con claridad de varios pasajes" },
    { id: "T3", label: "Es una inferencia razonable" }, { id: "T4", label: "Es una interpretación en disputa" },
    { id: "T5", label: "Es especulativo o tiene poco respaldo" }, { id: "T6", label: "No es compatible con el texto bíblico" },
  ],
  conflict_classes: [
    { id: "contradiction", label: "Posible contradicción", tone: "red" }, { id: "tension", label: "Tensión", tone: "amber" },
    { id: "disputed", label: "Interpretación en disputa", tone: "blue" }, { id: "insufficient_support", label: "Poco respaldo bíblico", tone: "grey" },
    { id: "none", label: "Sin observaciones", tone: "green" },
  ],
  error_codes: [
    { id: "E03", label: "generalización excesiva" }, { id: "E05", label: "falacia de estudio de palabras" }, { id: "E08", label: "evidencia selectiva" },
    { id: "E09", label: "lectura introducida en el texto" }, { id: "E10", label: "certeza especulativa" },
  ],
  argument_validity: [
    { id: "sound", label: "sólido" }, { id: "sound_with_qualifications", label: "sólido con matices" },
    { id: "defective", label: "defectuoso" }, { id: "indeterminate", label: "no se pudo determinar" },
  ],
  bands: [{ id: "very_high", label: "muy alta" }, { id: "high", label: "alta" }, { id: "moderate", label: "moderada" }, { id: "low", label: "baja" }],
  relations: [{ id: "contradicts", label: "contradice" }, { id: "challenges", label: "pone en duda" }, { id: "qualifies", label: "matiza" }],
  treatments: [
    { id: "eligible", label: "Se puede usar" }, { id: "eligible_with_limits", label: "Se puede usar con límites" },
    { id: "qualified", label: "Presentar con matices" }, { id: "not_teaching", label: "No presentar como enseñanza establecida" },
    { id: "reject_as_stated", label: "No usar tal como está" }, { id: "withhold", label: "Dejar en suspenso" }, { id: "out_of_scope", label: "Fuera del tema" },
  ],
  severities: [{ id: "critical", label: "grave" }, { id: "material", label: "importante" }, { id: "minor", label: "menor" }],
  finding_statuses: [{ id: "confirmed", label: "confirmado" }, { id: "plausible", label: "plausible" }, { id: "unresolved", label: "sin resolver" }],
};
