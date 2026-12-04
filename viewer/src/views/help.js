// «Ayuda»: a side sheet. What this is, what each kind of observation means, what each decision means, how to
// read the progress row, what happens with decisions. The technical details and «Desvincular este dispositivo»
// live at the bottom, closed. The texts are written to be edited by the owner.

import { CLASS_HELP, DECIDE, PROGRESS_LEGEND, ROLE_CAN } from "../copy.js";
import { clear, h, icon } from "../dom.js";

export function openHelp(app) {
  const dialog = document.getElementById("help");
  const close = () => dialog.close();
  const reader = app.role === "reader";
  const owner = app.role === "owner";
  const said = DECIDE.claim.said;

  const unlink = h("div", { class: "unlink" });
  const idleUnlink = (focus) => {
    const open = h("button", { class: "link", type: "button", onclick: askUnlink }, "Desvincular este dispositivo");
    clear(unlink, open);
    if (focus) open.focus();
  };
  function askUnlink() {
    const yes = h("button", { class: "btn danger", type: "button", onclick: async () => {
      yes.textContent = "Un momento…";
      yes.setAttribute("aria-disabled", "true");
      await app.unlink();
    } }, "Sí, desvincular");
    clear(
      unlink,
      h("p", {}, "Dejará de ver esta biblioteca en este dispositivo. Para volver a entrar necesitará un enlace de invitación nuevo. Las decisiones que ya guardó no se borran."),
      h("div", { class: "state-actions" }, yes, h("button", { class: "btn quiet", type: "button", onclick: () => idleUnlink(true) }, "Cancelar")),
    );
    yes.focus();
  }
  idleUnlink(false);

  const tech = app.technical();
  const silent = app.connection === "silent";
  clear(
    dialog,
    h(
      "div",
      { class: "sheet" },
      h("header", { class: "sheet-head" }, h("h2", { id: "help-title" }, "Ayuda"), h("button", { class: "icon-btn", type: "button", "aria-label": "Cerrar la ayuda", onclick: close }, icon("close"))),
      h(
        "p",
        { class: "sheet-who" },
        h("span", { class: "sheet-name" }, [app.name, ROLE_CAN[app.role]].filter(Boolean).join(" · ")),
        h("span", { class: "sheet-conn" }, silent ? "La biblioteca no responde por ahora. Las decisiones que ya guardó no se pierden." : "La biblioteca responde."),
      ),

      h("h3", {}, "Qué es esto"),
      h(
        "p",
        {},
        "Es un espacio para revisar con calma. Una inteligencia artificial (IA) leyó una muestra de cada libro de la biblioteca y anotó los lugares donde lo que el libro dice podría chocar con la Escritura. Cada anotación es una observación en borrador: puede estar equivocada, y por eso se pide a una persona que la mire.",
      ),
      h(
        "p",
        {},
        reader
          ? "Usted puede consultar los libros, sus informes y las decisiones finales que ya se han tomado. Nada de lo que ve aquí es enseñanza aprobada salvo que se indique como decisión final, y aun entonces la Escritura es la autoridad final."
          : owner
            ? "Usted revisa las observaciones como el resto de las personas, y su decisión es la final para esta biblioteca. La Escritura sigue siendo la autoridad final; esta herramienta solo ayuda a mirar."
            : "Su parte es leer el pasaje y decir, observación por observación, si lo que anotó la IA es correcto. No se le pide juzgar el libro entero ni resolver cuestiones de doctrina. La Escritura es la autoridad final.",
      ),
      h("p", {}, "En cada observación, el resumen de lo que dice el libro y la elección de los pasajes también son de la IA. El texto bíblico se muestra tal cual, sin comentario."),

      h("h3", {}, "Los tipos de observación"),
      h(
        "dl",
        { class: "glossary" },
        app.vocab.classOrder.map((id) => [h("dt", {}, h("span", { class: `type-dot tone-${app.vocab.tone(id)}`, "aria-hidden": "true" }), app.vocab.classLabel(id)), h("dd", {}, CLASS_HELP[id] ?? "")]),
      ),
      h("p", {}, "Ninguno de estos nombres es un veredicto: es lo que la IA cree haber visto, y está pendiente de que una persona lo confirme."),

      reader
        ? null
        : [
            h("h3", {}, "Qué significa cada decisión"),
            h("p", {}, `La regla es una sola. ${DECIDE.claim.rule}`),
            h(
              "dl",
              { class: "glossary" },
              h("dt", {}, said.agree),
              h("dd", {}, "El libro dice eso y el pasaje plantea de verdad esa dificultad."),
              h("dt", {}, said.revise),
              h("dd", {}, "Tiene algo de cierto, pero habría que precisarla: el libro no dice exactamente eso, o el pasaje solo lo plantea en parte. Se le pedirá que diga qué."),
              h("dt", {}, said.disagree),
              h("dd", {}, "El libro no dice eso, o el pasaje no plantea esa dificultad. Se le pedirá que explique por qué."),
            ),
            h("p", {}, "Ninguna decisión es «la buena». Si no lo tiene claro, o no puede comprobar lo que dice el libro, puede elegir «Decidir después» o «Pedir otra opinión»."),

            h("h3", {}, "Cómo leer el avance"),
            h("p", {}, "Arriba de cada observación hay una barra con todas las del libro, de la más grave a la menos grave, agrupadas por color según su tipo (rojo: posible contradicción; ámbar: tensión; azul: en disputa; gris: poco respaldo). Cada raya es una observación. Toque o arrastre sobre la barra para ir a otra: antes de soltar verá cuál es. Debajo, cada tipo dice cuántas lleva decididas y lleva a la primera pendiente de ese tipo."),
            h("ul", { class: "legend" }, PROGRESS_LEGEND.map(([state, text]) => h("li", {}, h("span", { class: `tick tick-sample ${state === "current" ? "open current" : state}`, "aria-hidden": "true" }), text))),
            h("p", {}, "Lo que deja para después no se pierde: el libro sigue en curso, y al terminar se le recuerda cuántas quedan."),

            h("h3", {}, "Qué pasa con sus decisiones"),
            h(
              "p",
              {},
              owner
                ? "Cada decisión se guarda con su nombre y la fecha. La suya es la final para esta biblioteca. Puede cambiarla cuando quiera; se conserva el historial de cambios."
                : "Cada decisión se guarda con su nombre y la fecha, y le llega a la persona responsable de la biblioteca, que toma la decisión final. Puede cambiar una decisión cuando quiera; la persona responsable conserva el historial de cambios.",
            ),
            owner ? null : h("p", {}, "No verá lo que opinaron otras personas sobre una observación hasta que usted haya decidido. Así cada juicio es independiente. Después, ellas verán también la suya, con su nombre."),
            h("p", {}, "Tras cada decisión tiene unos segundos para deshacerla. Pasado ese tiempo sigue pudiendo cambiarla: vuelva a la observación y elija «Cambiar»."),
            h("p", {}, owner ? "También puede retirar una decisión con «Retirar mi decisión»: la observación vuelve a quedar sin decidir. El historial se conserva." : "También puede retirar una decisión con «Retirar mi decisión»: la observación vuelve a quedar sin decidir, como si no la hubiera visto. La persona responsable conserva el historial."),
          ],

      h("h3", {}, "En este dispositivo"),
      h(
        "p",
        {},
        `Aquí solo se guardan las notas que deje a medio escribir, las decisiones que todavía no hayan llegado a la biblioteca y el punto donde se quedó. El contenido de los libros no se guarda en su dispositivo. El texto bíblico es el de la ${app.vocab.bibleName}.`,
      ),
      h("p", {}, "Si quiere usar Veritas en otro dispositivo, pida otro enlace a la persona responsable: cada enlace sirve para un solo dispositivo."),

      h(
        "details",
        { class: "inline-fold tech" },
        h("summary", {}, h("span", {}, "Datos técnicos de la conexión"), icon("down", 18)),
        h("p", {}, "Solo hacen falta si la persona responsable se los pide para resolver un problema."),
        tech.map(([label, value]) => [h("p", { class: "tech-label" }, label), h("code", {}, value)]),
      ),
      app.isDemo ? null : unlink,
    ),
  );
  // A handler set as a property cancels the click when it returns false; this one must return nothing, or no
  // link, button or fold inside the sheet would do its job.
  dialog.onclick = (e) => {
    if (e.target === dialog) close();
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
