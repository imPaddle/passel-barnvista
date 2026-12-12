import type { Breakpoint, L10n, Lang, Question, QuestionType, TranscriptSegment } from "./types";

/**
 * What an employee sees and answers inside each seeded training: the
 * transcript (English and Spanish, used as captions by the simulated player),
 * the in-video questions and the end-test questions.
 *
 * Everything here is invented for the prototype: plain, generic safety and
 * animal-care content, not Passel's real training material. The Spanish is
 * written for the prototype and is flagged for a native speaker's review
 * (plan doc > Open decisions).
 *
 * The trainings the Employee persona has open (Barn Entry Biosecurity, Fire
 * Extinguisher Use, Hazard Communication) carry five end-test questions; the
 * others carry three. Chat C's builder authors content for new trainings.
 */

const l = (en: string, es: string): L10n => ({ en, es });

type ChoiceDef = [en: string, es: string, correct?: boolean];

const question = (id: string, type: QuestionType, prompt: L10n, choices: ChoiceDef[], explanation?: L10n): Question => ({
  id,
  type,
  prompt,
  choices: choices.map(([en, es], i) => ({ id: `${id}-${String.fromCharCode(97 + i)}`, text: l(en, es) })),
  correctChoiceIds: choices.flatMap(([, , correct], i) => (correct ? [`${id}-${String.fromCharCode(97 + i)}`] : [])),
  ...(explanation ? { explanation } : {}),
});

const mc = (id: string, prompt: L10n, choices: ChoiceDef[], explanation?: L10n) =>
  question(id, "multipleChoice", prompt, choices, explanation);
const ms = (id: string, prompt: L10n, choices: ChoiceDef[], explanation?: L10n) =>
  question(id, "multiSelect", prompt, choices, explanation);
const tf = (id: string, prompt: L10n, answer: boolean, explanation?: L10n) =>
  question(id, "trueFalse", prompt, [["True", "Verdadero", answer], ["False", "Falso", !answer]], explanation);

export interface ContentDef {
  /** One caption line per part of the video, in order. */
  lines: L10n[];
  /** In-video questions: the video pauses after the line with this index (0-based). */
  pauses: { afterLine: number; question: Question }[];
  test: Question[];
}

export interface TrainingContent {
  transcripts: Record<Lang, TranscriptSegment[]>;
  breakpoints: Breakpoint[];
  testQuestions: Question[];
}

/**
 * Lay the caption lines out over the video's length (longer lines get more
 * time, on the English text so both languages share one timeline) and put each
 * in-video question at the end of its line.
 */
export const buildContent = (def: ContentDef, durationSeconds: number): TrainingContent => {
  const weights = def.lines.map((line) => line.en.length + 20);
  const total = weights.reduce((n, w) => n + w, 0);
  const bounds: number[] = [0];
  weights.forEach((w, i) => {
    bounds.push(i === weights.length - 1 ? durationSeconds : Math.round(bounds[i] + (w / total) * durationSeconds));
  });
  const segments = (lang: Lang): TranscriptSegment[] =>
    def.lines.map((line, i) => ({ start: bounds[i], end: bounds[i + 1], text: line[lang] }));
  return {
    transcripts: { en: segments("en"), es: segments("es") },
    breakpoints: def.pauses.map((p) => ({ id: `bp-${p.question.id}`, time: bounds[p.afterLine + 1], question: p.question })),
    testQuestions: def.test,
  };
};

const DEFS: Record<string, ContentDef> = {
  // ---- The Employee persona's open trainings: full content -------------------
  "t-biosecurity": {
    lines: [
      l("Every disease that reaches the herd comes in on something: boots, hands, tools, lunch boxes or vehicles.", "Toda enfermedad que llega a los animales entra con algo: botas, manos, herramientas, loncheras o vehículos."),
      l("The line between the dirty side and the clean side is the most important line on the farm.", "La línea entre el lado sucio y el lado limpio es la más importante de la granja."),
      l("Leave your street clothes, boots, jewelry and phone on the dirty side.", "Deje su ropa de calle, botas, joyas y teléfono en el lado sucio."),
      l("Shower in with soap and shampoo, then dress in the clothing and boots supplied on the clean side.", "Dúchese con jabón y champú, y luego vístase con la ropa y las botas que se entregan en el lado limpio."),
      l("Tools and supplies come in through the disinfection room, never through the shower.", "Las herramientas y los suministros entran por el cuarto de desinfección, nunca por la ducha."),
      l("When you leave, shower out and leave the farm clothing on the clean side for laundry.", "Al salir, dúchese y deje la ropa de la granja en el lado limpio para lavarla."),
      l("If you have been around other pigs, follow the downtime your farm manager gives you. When in doubt, ask before you enter.", "Si estuvo cerca de otros cerdos, respete el tiempo de espera que le indique el encargado de la granja. Si tiene dudas, pregunte antes de entrar."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("bio-v1", l("What do you wear once you are on the clean side?", "¿Qué usa una vez que está en el lado limpio?"), [
          ["Your own boots, if you rinse them first", "Sus propias botas, si las enjuaga primero"],
          ["Only the clothing and boots supplied on the clean side", "Solo la ropa y las botas que se entregan en el lado limpio", true],
          ["Street clothes under clean coveralls", "Ropa de calle debajo de un overol limpio"],
          ["Anything that looks clean", "Cualquier prenda que se vea limpia"],
        ], l("Anything from outside can carry disease, even when it looks clean. Personal items stay on the dirty side.", "Todo lo que viene de afuera puede traer enfermedades, aunque se vea limpio. Los objetos personales se quedan en el lado sucio.")),
      },
      {
        afterLine: 4,
        question: tf("bio-v2", l("If you only step out to the parking lot for a minute, you can walk back in without showering.", "Si solo sale un minuto al estacionamiento, puede volver a entrar sin ducharse."), false,
          l("Every time you cross the line you shower in again, no matter how short the trip.", "Cada vez que cruza la línea debe ducharse de nuevo, por más corta que sea la salida.")),
      },
    ],
    test: [
      mc("bio-t1", l("Where do your street clothes and boots stay?", "¿Dónde se quedan su ropa de calle y sus botas?"), [
        ["On the dirty side", "En el lado sucio", true],
        ["In a locker on the clean side", "En un casillero del lado limpio"],
        ["In a bag you carry in with you", "En una bolsa que lleva consigo"],
        ["Anywhere, as long as they are clean", "En cualquier lugar, siempre que estén limpias"],
      ]),
      tf("bio-t2", l("You must shower in again even after a short trip outside.", "Debe ducharse de nuevo incluso después de una salida corta."), true),
      ms("bio-t3", l("Which of these must stay on the dirty side? Select all that apply.", "¿Cuáles de estos deben quedarse en el lado sucio? Seleccione todos los que correspondan."), [
        ["Your personal phone", "Su teléfono personal", true],
        ["Jewelry", "Joyas", true],
        ["Street boots", "Botas de calle", true],
        ["Coveralls supplied by the farm", "Overoles entregados por la granja"],
      ]),
      mc("bio-t4", l("How do tools and supplies enter the barn?", "¿Cómo entran las herramientas y los suministros al galpón?"), [
        ["Carried through the shower", "Se pasan por la ducha"],
        ["Through the load-out door", "Por la puerta de embarque"],
        ["Through the disinfection room", "Por el cuarto de desinfección", true],
        ["Through any door, if they are wiped down", "Por cualquier puerta, si se limpian con un paño"],
      ]),
      mc("bio-t5", l("You were around pigs at another farm yesterday. What do you do before entering?", "Ayer estuvo cerca de cerdos en otra granja. ¿Qué hace antes de entrar?"), [
        ["Shower twice", "Ducharse dos veces"],
        ["Follow the downtime your farm manager gives you, and ask if you are not sure", "Respetar el tiempo de espera que indique el encargado y preguntar si tiene dudas", true],
        ["Wear two pairs of coveralls", "Usar dos overoles"],
        ["Nothing, if you feel healthy", "Nada, si se siente sano"],
      ]),
    ],
  },
  "t-fire": {
    lines: [
      l("Before anything else, sound the alarm and make sure someone is calling for help.", "Antes que nada, dé la alarma y asegúrese de que alguien esté pidiendo ayuda."),
      l("Only fight a fire that is small, with your back to a clear exit. If it is growing, leave.", "Solo combata un fuego pequeño y con una salida libre a su espalda. Si el fuego crece, salga."),
      l("Remember the four steps: pull the pin, aim at the base of the fire, squeeze the handle, sweep side to side.", "Recuerde los cuatro pasos: jale el seguro, apunte a la base del fuego, apriete la manija y barra de lado a lado."),
      l("Stand about eight feet back and move closer only as the fire goes down.", "Colóquese a unos dos metros y medio y acérquese solo cuando el fuego baje."),
      l("After any use, even a short one, report it so the extinguisher is recharged or replaced.", "Después de cualquier uso, aunque sea breve, avise para que el extintor se recargue o se reemplace."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("fire-v1", l("Where do you aim the extinguisher?", "¿Hacia dónde apunta el extintor?"), [
          ["At the top of the flames", "A la parte alta de las llamas"],
          ["At the base of the fire", "A la base del fuego", true],
          ["At the smoke", "Al humo"],
        ], l("The fuel is at the base. Spraying the flames does not put the fire out.", "El combustible está en la base. Rociar las llamas no apaga el fuego.")),
      },
    ],
    test: [
      mc("fire-t1", l("What is the first thing to do when you find a fire?", "¿Qué es lo primero que debe hacer al encontrar un fuego?"), [
        ["Look for the nearest extinguisher", "Buscar el extintor más cercano"],
        ["Sound the alarm and make sure help is called", "Dar la alarma y asegurarse de que se pida ayuda", true],
        ["Open the doors to let the smoke out", "Abrir las puertas para que salga el humo"],
      ]),
      tf("fire-t2", l("You should keep a clear exit behind you while using an extinguisher.", "Debe mantener una salida libre a su espalda mientras usa un extintor."), true),
      ms("fire-t3", l("Which are steps for using an extinguisher? Select all that apply.", "¿Cuáles son pasos para usar un extintor? Seleccione todos los que correspondan."), [
        ["Pull the pin", "Jalar el seguro", true],
        ["Aim at the base of the fire", "Apuntar a la base del fuego", true],
        ["Shake the extinguisher for a minute first", "Agitar primero el extintor durante un minuto"],
        ["Sweep side to side", "Barrer de lado a lado", true],
      ]),
      mc("fire-t4", l("The fire keeps growing while you spray. What do you do?", "El fuego sigue creciendo mientras rocía. ¿Qué hace?"), [
        ["Move closer", "Acercarse más"],
        ["Leave and close the door behind you", "Salir y cerrar la puerta al salir", true],
        ["Go and get a second extinguisher", "Ir a buscar un segundo extintor"],
      ]),
      tf("fire-t5", l("An extinguisher that was used for only a few seconds can go back on the wall.", "Un extintor que se usó solo unos segundos puede volver a colgarse en la pared."), false),
    ],
  },
  "t-hazcom": {
    lines: [
      l("Every chemical on the farm has a label, and every label has a signal word: Danger or Warning.", "Todo producto químico de la granja tiene una etiqueta, y toda etiqueta tiene una palabra de advertencia: Peligro o Atención."),
      l("The pictograms show the kind of hazard: flame, corrosion, skull and crossbones, and others.", "Los pictogramas muestran el tipo de riesgo: llama, corrosión, calavera y otros."),
      l("The safety data sheet, or SDS, tells you the protective equipment to wear and the first aid to give.", "La hoja de datos de seguridad, o SDS, le indica el equipo de protección que debe usar y los primeros auxilios."),
      l("Never pour a chemical into an unmarked container. If a label is missing or unreadable, stop and tell your manager.", "Nunca vierta un producto químico en un envase sin marcar. Si falta la etiqueta o no se puede leer, deténgase y avise a su gerente."),
      l("Know where the SDS binder or screen is at your site before you need it.", "Sepa dónde está la carpeta o la pantalla de las SDS en su sitio antes de necesitarla."),
    ],
    pauses: [
      {
        afterLine: 0,
        question: mc("haz-v1", l("Which signal word marks the more serious hazard?", "¿Qué palabra de advertencia indica el riesgo más grave?"), [
          ["Warning", "Atención"],
          ["Danger", "Peligro", true],
          ["Caution", "Cuidado"],
        ], l("\"Danger\" is used for the more severe hazards; \"Warning\" for the less severe ones.", "«Peligro» se usa para los riesgos más graves; «Atención», para los menos graves.")),
      },
      {
        afterLine: 3,
        question: tf("haz-v2", l("It is fine to keep disinfectant in an empty water bottle if you remember what is in it.", "Está bien guardar desinfectante en una botella de agua vacía si usted recuerda lo que contiene."), false,
          l("The next person cannot know what is inside. Chemicals stay in labeled containers.", "La siguiente persona no puede saber qué hay adentro. Los productos químicos se guardan en envases etiquetados.")),
      },
    ],
    test: [
      mc("haz-t1", l("Where do you find the first aid steps for a product?", "¿Dónde encuentra los primeros auxilios para un producto?"), [
        ["On the safety data sheet (SDS)", "En la hoja de datos de seguridad (SDS)", true],
        ["On the purchase order", "En la orden de compra"],
        ["In the break room", "En el comedor"],
      ]),
      tf("haz-t2", l("\"Danger\" marks a more serious hazard than \"Warning\".", "«Peligro» indica un riesgo más grave que «Atención»."), true),
      ms("haz-t3", l("What does a label tell you? Select all that apply.", "¿Qué le indica una etiqueta? Seleccione todos los que correspondan."), [
        ["The signal word", "La palabra de advertencia", true],
        ["The hazard pictograms", "Los pictogramas de riesgo", true],
        ["The price of the product", "El precio del producto"],
        ["The name of the product", "El nombre del producto", true],
      ]),
      mc("haz-t4", l("You find a spray bottle with no label. What do you do?", "Encuentra un atomizador sin etiqueta. ¿Qué hace?"), [
        ["Smell it to find out what it is", "Olerlo para saber qué es"],
        ["Use it if it looks like water", "Usarlo si parece agua"],
        ["Stop and tell your manager", "Detenerse y avisar a su gerente", true],
      ]),
      tf("haz-t5", l("You should find out where the SDS are kept only when there is an emergency.", "Debe averiguar dónde se guardan las SDS solo cuando haya una emergencia."), false),
    ],
  },
  "t-slips": {
    lines: [
      l("Most injuries on the farm are slips, trips and falls, and most can be prevented.", "La mayoría de las lesiones en la granja son resbalones, tropiezos y caídas, y casi todas se pueden prevenir."),
      l("Wet alleys are slippery. Walk, do not run, and wear boots with good tread.", "Los pasillos mojados son resbalosos. Camine, no corra, y use botas con buena suela."),
      l("Coil hoses and cords out of the walkway as soon as you finish with them.", "Enrolle las mangueras y los cables fuera del paso en cuanto termine de usarlos."),
      l("Use the handrail on steps and loading chutes, and keep one hand free.", "Use el pasamanos en escalones y rampas de carga, y mantenga una mano libre."),
      l("If you see a spill or a hazard, fix it or report it. Do not walk past it.", "Si ve un derrame o un riesgo, corríjalo o repórtelo. No pase de largo."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("slip-v1", l("You finish washing a room. What do you do with the hose?", "Termina de lavar una sala. ¿Qué hace con la manguera?"), [
          ["Leave it where it is for the next person", "Dejarla donde está para la siguiente persona"],
          ["Coil it out of the walkway", "Enrollarla fuera del paso", true],
          ["Lay it across the alley so it dries", "Tenderla a lo ancho del pasillo para que se seque"],
        ], l("A hose left in the alley is one of the most common causes of a trip.", "Una manguera dejada en el pasillo es una de las causas más comunes de tropiezos.")),
      },
    ],
    test: [],
  },

  // ---- The rest of the library: shorter content -------------------------------
  "t-loto": {
    lines: [
      l("Before you service a machine, shut it down and isolate every source of energy.", "Antes de dar servicio a una máquina, apáguela y aísle todas las fuentes de energía."),
      l("Put your own lock and tag on the disconnect. One person, one lock, one key.", "Coloque su propio candado y su etiqueta en el interruptor. Una persona, un candado, una llave."),
      l("Release stored energy, then try to start the machine to prove it is dead.", "Libere la energía acumulada y luego intente arrancar la máquina para comprobar que no tiene energía."),
      l("Only the person who put a lock on may take it off.", "Solo la persona que puso un candado puede quitarlo."),
    ],
    pauses: [
      {
        afterLine: 1,
        question: tf("loto-v1", l("A coworker's lock on the disconnect protects you too.", "El candado de un compañero en el interruptor también lo protege a usted."), false,
          l("Each person working on the machine puts on their own lock.", "Cada persona que trabaja en la máquina coloca su propio candado.")),
      },
    ],
    test: [
      mc("loto-t1", l("How do you prove the machine has no power?", "¿Cómo comprueba que la máquina no tiene energía?"), [
        ["Ask the operator", "Preguntarle al operador"],
        ["Try to start it after locking out", "Intentar arrancarla después de bloquearla", true],
        ["Listen for the motor", "Escuchar si suena el motor"],
      ]),
      tf("loto-t2", l("Only the person who put a lock on may remove it.", "Solo la persona que puso un candado puede quitarlo."), true),
      ms("loto-t3", l("What goes on the disconnect? Select all that apply.", "¿Qué se coloca en el interruptor? Seleccione todos los que correspondan."), [
        ["Your own lock", "Su propio candado", true],
        ["Your tag", "Su etiqueta", true],
        ["A piece of tape", "Un trozo de cinta"],
      ]),
    ],
  },
  "t-phishing": {
    lines: [
      l("A phishing message pretends to be someone you trust so that you click a link or give up your password.", "Un mensaje de phishing se hace pasar por alguien de confianza para que usted haga clic en un enlace o entregue su contraseña."),
      l("Watch for urgency, odd sender addresses, and links that do not match the company's name.", "Desconfíe de la urgencia, de remitentes extraños y de enlaces que no coinciden con el nombre de la empresa."),
      l("Nobody from IT will ever ask for your password.", "Nadie de Informática le pedirá nunca su contraseña."),
      l("If a message looks wrong, do not click. Report it to IT.", "Si un mensaje le parece sospechoso, no haga clic. Repórtelo a Informática."),
    ],
    pauses: [
      {
        afterLine: 1,
        question: mc("phish-v1", l("A text says your account closes today unless you tap a link. What is the warning sign?", "Un mensaje dice que su cuenta se cerrará hoy si no toca un enlace. ¿Cuál es la señal de alerta?"), [
          ["It arrived in the morning", "Llegó por la mañana"],
          ["It pushes you to act right now", "Lo presiona para actuar de inmediato", true],
          ["It is written in English", "Está escrito en inglés"],
        ], l("Pressure to act immediately is the most common sign of a fake message.", "La presión para actuar de inmediato es la señal más común de un mensaje falso.")),
      },
    ],
    test: [
      tf("phish-t1", l("IT may ask for your password by email when there is a problem.", "Informática puede pedirle su contraseña por correo cuando hay un problema."), false),
      mc("phish-t2", l("What do you do with a message that looks wrong?", "¿Qué hace con un mensaje que le parece sospechoso?"), [
        ["Click the link to check it", "Hacer clic en el enlace para revisarlo"],
        ["Forward it to coworkers", "Reenviarlo a sus compañeros"],
        ["Do not click, and report it to IT", "No hacer clic y reportarlo a Informática", true],
      ]),
      ms("phish-t3", l("Which are warning signs? Select all that apply.", "¿Cuáles son señales de alerta? Seleccione todos los que correspondan."), [
        ["An urgent deadline", "Un plazo urgente", true],
        ["A sender address you do not recognize", "Un remitente que no reconoce", true],
        ["A link that does not match the company name", "Un enlace que no coincide con el nombre de la empresa", true],
        ["Your manager's usual greeting", "El saludo habitual de su gerente"],
      ]),
    ],
  },
  "t-mfa": {
    lines: [
      l("A second sign-in step protects your account even if someone learns your password.", "Un segundo paso de inicio de sesión protege su cuenta aunque alguien conozca su contraseña."),
      l("Install the authenticator app on your phone and scan the code shown on the screen.", "Instale la aplicación de autenticación en su teléfono y escanee el código que aparece en la pantalla."),
      l("When you sign in, approve the request on your phone only if you started it.", "Al iniciar sesión, apruebe la solicitud en su teléfono solo si usted la inició."),
      l("If you get a request you did not start, deny it and tell IT.", "Si recibe una solicitud que usted no inició, rechácela y avise a Informática."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: tf("mfa-v1", l("You should approve every sign-in request so that you are not locked out.", "Debe aprobar todas las solicitudes de inicio de sesión para no quedarse sin acceso."), false,
          l("Approve only the requests you started yourself. Anything else may be someone using your password.", "Apruebe solo las solicitudes que usted inició. Cualquier otra puede ser alguien usando su contraseña.")),
      },
    ],
    test: [],
  },
  "t-bin": {
    lines: [
      l("A grain bin is a confined space. Nobody enters without a permit and never alone.", "Un silo es un espacio confinado. Nadie entra sin permiso y nunca solo."),
      l("Lock out the unloading equipment and test the air before entry.", "Bloquee el equipo de descarga y haga la prueba de aire antes de entrar."),
      l("Wear a harness with a lifeline, and keep an attendant outside who can see or hear you.", "Use un arnés con línea de vida y mantenga afuera a un vigilante que pueda verlo u oírlo."),
      l("Never walk on crusted or flowing grain. It can bury a person in seconds.", "Nunca camine sobre grano con costra o en movimiento. Puede sepultar a una persona en segundos."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("bin-v1", l("What is the attendant's job?", "¿Cuál es el trabajo del vigilante?"), [
          ["To help shovel from inside", "Ayudar a palear desde adentro"],
          ["To stay outside, keep contact, and call for help", "Quedarse afuera, mantener contacto y pedir ayuda", true],
          ["To run the unloading auger", "Operar el sinfín de descarga"],
        ], l("The attendant never enters. They keep contact with you and call for rescue if something goes wrong.", "El vigilante nunca entra. Mantiene contacto con usted y pide el rescate si algo sale mal.")),
      },
    ],
    test: [
      tf("bin-t1", l("You may enter a bin alone if the job takes less than five minutes.", "Puede entrar solo a un silo si el trabajo dura menos de cinco minutos."), false),
      ms("bin-t2", l("What must happen before entry? Select all that apply.", "¿Qué debe hacerse antes de entrar? Seleccione todos los que correspondan."), [
        ["A permit is filled out", "Se llena un permiso", true],
        ["The unloading equipment is locked out", "Se bloquea el equipo de descarga", true],
        ["The air is tested", "Se hace la prueba de aire", true],
        ["The grain is walked down first", "Primero se camina sobre el grano"],
      ]),
      mc("bin-t3", l("Why is crusted grain dangerous?", "¿Por qué es peligroso el grano con costra?"), [
        ["It is dusty", "Tiene polvo"],
        ["It can collapse and bury you", "Puede ceder y sepultarlo", true],
        ["It is heavy to shovel", "Es pesado para palear"],
      ]),
    ],
  },
  "t-dust": {
    lines: [
      l("Grain dust burns. In the air, in an enclosed space, with a spark, it can explode.", "El polvo de grano arde. En el aire, en un espacio cerrado y con una chispa, puede explotar."),
      l("Clean up dust every shift. A layer you can write your name in is too much.", "Limpie el polvo en cada turno. Si puede escribir su nombre en la capa, ya es demasiado."),
      l("Use a vacuum or a broom. Blowing dust with compressed air puts it back in the air.", "Use aspiradora o escoba. Soplar el polvo con aire comprimido lo devuelve al aire."),
      l("Report hot bearings, slipping belts and damaged wiring right away.", "Reporte de inmediato los rodamientos calientes, las bandas que patinan y el cableado dañado."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("dust-v1", l("Which is the right way to clean up dust?", "¿Cuál es la forma correcta de limpiar el polvo?"), [
          ["Blow it off with compressed air", "Soplarlo con aire comprimido"],
          ["Vacuum or sweep it", "Aspirarlo o barrerlo", true],
          ["Leave it until the weekend", "Dejarlo hasta el fin de semana"],
        ], l("Compressed air lifts dust into a cloud, which is exactly the condition that can ignite.", "El aire comprimido levanta el polvo en una nube, que es justamente la condición que puede encenderse.")),
      },
    ],
    test: [
      tf("dust-t1", l("Grain dust in the air can explode.", "El polvo de grano en el aire puede explotar."), true),
      mc("dust-t2", l("How often is dust cleaned up?", "¿Cada cuánto se limpia el polvo?"), [
        ["Every shift", "En cada turno", true],
        ["Once a month", "Una vez al mes"],
        ["Only before an audit", "Solo antes de una auditoría"],
      ]),
      ms("dust-t3", l("Which should you report right away? Select all that apply.", "¿Qué debe reportar de inmediato? Seleccione todos los que correspondan."), [
        ["A hot bearing", "Un rodamiento caliente", true],
        ["A slipping belt", "Una banda que patina", true],
        ["Damaged wiring", "Cableado dañado", true],
        ["A full trash can", "Un bote de basura lleno"],
      ]),
    ],
  },
  "t-observe": {
    lines: [
      l("Walk every pen, every day, and look at every animal.", "Recorra todos los corrales, todos los días, y observe a cada animal."),
      l("Look for animals that are off feed, lame, coughing, or lying apart from the group.", "Busque animales que no comen, que cojean, que tosen o que están echados lejos del grupo."),
      l("Check water, feed, air and temperature in every room as you go.", "Revise el agua, el alimento, el aire y la temperatura de cada sala durante el recorrido."),
      l("Mark and record what you find, and call the farm manager for anything you cannot treat.", "Marque y registre lo que encuentre, y avise al encargado de la granja de todo lo que usted no pueda tratar."),
    ],
    pauses: [
      {
        afterLine: 1,
        question: mc("obs-v1", l("A pig is lying apart from the group and did not get up to eat. What does that tell you?", "Un cerdo está echado lejos del grupo y no se levantó a comer. ¿Qué le indica eso?"), [
          ["It is resting and needs nothing", "Está descansando y no necesita nada"],
          ["It may be sick and needs a closer look", "Puede estar enfermo y hay que revisarlo de cerca", true],
          ["It should be moved to another barn", "Hay que moverlo a otro galpón"],
        ], l("An animal that leaves the group or stops eating is often the first sign of illness.", "Un animal que se aparta del grupo o deja de comer suele ser la primera señal de enfermedad.")),
      },
    ],
    test: [
      tf("obs-t1", l("Every animal is looked at every day.", "Todos los animales se observan todos los días."), true),
      ms("obs-t2", l("Which are signs that an animal needs attention? Select all that apply.", "¿Cuáles son señales de que un animal necesita atención? Seleccione todos los que correspondan."), [
        ["Off feed", "No come", true],
        ["Lame", "Cojea", true],
        ["Coughing", "Tose", true],
        ["Drinking water", "Toma agua"],
      ]),
      mc("obs-t3", l("You find a problem you cannot treat. What do you do?", "Encuentra un problema que no puede tratar. ¿Qué hace?"), [
        ["Wait and look again tomorrow", "Esperar y volver a mirar mañana"],
        ["Record it and call the farm manager", "Registrarlo y avisar al encargado de la granja", true],
        ["Tell the next shift", "Decírselo al siguiente turno"],
      ]),
    ],
  },
  "t-handling": {
    lines: [
      l("Calm animals move better. Keep your voice low and your movements slow.", "Los animales tranquilos se mueven mejor. Hable en voz baja y muévase despacio."),
      l("Move small groups, and give them time to see where they are going.", "Mueva grupos pequeños y deles tiempo para ver hacia dónde van."),
      l("Use a sorting board or a rattle paddle. Never hit or kick an animal.", "Use una tabla de manejo o una paleta sonora. Nunca golpee ni patee a un animal."),
      l("If an animal goes down or cannot walk, stop and get help. Never drag it.", "Si un animal se cae o no puede caminar, deténgase y pida ayuda. Nunca lo arrastre."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: mc("hand-v1", l("Which tool do you use to guide pigs?", "¿Qué herramienta usa para guiar a los cerdos?"), [
          ["A sorting board", "Una tabla de manejo", true],
          ["A piece of pipe", "Un trozo de tubo"],
          ["Your boot", "Su bota"],
        ], l("Boards and paddles guide without hurting. Hitting or kicking an animal is never acceptable.", "Las tablas y las paletas guían sin lastimar. Golpear o patear a un animal nunca es aceptable.")),
      },
    ],
    test: [
      tf("hand-t1", l("Moving animals in small groups works better than moving many at once.", "Mover a los animales en grupos pequeños funciona mejor que mover muchos a la vez."), true),
      mc("hand-t2", l("An animal goes down in the alley and cannot walk. What do you do?", "Un animal se cae en el pasillo y no puede caminar. ¿Qué hace?"), [
        ["Drag it out of the way", "Arrastrarlo para despejar el paso"],
        ["Stop and get help", "Detenerse y pedir ayuda", true],
        ["Keep the rest of the group moving over it", "Seguir moviendo al resto del grupo por encima"],
      ]),
      ms("hand-t3", l("Which help keep animals calm? Select all that apply.", "¿Qué ayuda a mantener tranquilos a los animales? Seleccione todos los que correspondan."), [
        ["A low voice", "Hablar en voz baja", true],
        ["Slow movements", "Moverse despacio", true],
        ["Shouting", "Gritar"],
        ["Small groups", "Grupos pequeños", true],
      ]),
    ],
  },
  "t-trailer": {
    lines: [
      l("A dirty trailer can carry disease from one farm to the next.", "Un remolque sucio puede llevar enfermedades de una granja a otra."),
      l("Scrape out all bedding and manure before you wash.", "Retire toda la cama y el estiércol antes de lavar."),
      l("Wash from the top down, then apply disinfectant and give it the full contact time.", "Lave de arriba hacia abajo, luego aplique el desinfectante y respete todo el tiempo de contacto."),
      l("Let the trailer dry completely, then inspect it before it goes back out.", "Deje que el remolque se seque por completo y luego inspecciónelo antes de que vuelva a salir."),
    ],
    pauses: [
      {
        afterLine: 2,
        question: tf("trl-v1", l("Disinfectant works as soon as it touches the surface, so you can rinse it right away.", "El desinfectante actúa en cuanto toca la superficie, así que se puede enjuagar de inmediato."), false,
          l("Disinfectant needs its full contact time, as written on the label, to do its work.", "El desinfectante necesita todo su tiempo de contacto, como indica la etiqueta, para hacer efecto.")),
      },
    ],
    test: [
      mc("trl-t1", l("What comes first?", "¿Qué se hace primero?"), [
        ["Apply disinfectant", "Aplicar el desinfectante"],
        ["Scrape out bedding and manure", "Retirar la cama y el estiércol", true],
        ["Dry the trailer", "Secar el remolque"],
      ]),
      tf("trl-t2", l("A trailer should be completely dry before it goes back out.", "Un remolque debe estar completamente seco antes de volver a salir."), true),
      mc("trl-t3", l("In which direction do you wash?", "¿En qué dirección se lava?"), [
        ["From the bottom up", "De abajo hacia arriba"],
        ["From the top down", "De arriba hacia abajo", true],
        ["It does not matter", "No importa"],
      ]),
    ],
  },
};

/** The authored content for a seeded training (empty when there is none yet). */
export const contentFor = (trainingId: string, durationSeconds: number): TrainingContent => {
  const def = DEFS[trainingId];
  return def ? buildContent(def, durationSeconds) : { transcripts: { en: [], es: [] }, breakpoints: [], testQuestions: [] };
};
