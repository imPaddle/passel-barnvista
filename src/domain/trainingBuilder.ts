import type { Assignment, Breakpoint, DemoState, GroupRule, L10n, Lang, Person, Question, QuestionType, Training } from "./types";
import { membersOf } from "./groups";
import { buildContent, type ContentDef } from "./trainingContent";

/**
 * Create a training (plan/build-spec.md, 4.2): pure functions behind the
 * one-screen builder. A training being built is an ordinary `Training` with
 * `status: "draft"`; publishing flips the status and creates one assignment
 * for every member of the chosen groups.
 *
 * Nothing here transcribes, translates or reads a video. The transcript, the
 * suggested question points and the suggested test questions are one staged
 * sample, used for whatever file is chosen, and labelled Simulated on screen
 * (D9). The sample is generic safety content written for the prototype.
 */

const DAY = 86_400_000;
const l = (en: string, es: string): L10n => ({ en, es });

// ---- Options ---------------------------------------------------------------------

/** Certification expiration periods offered by the builder, in days (the request names 90 days and 1 year). */
export const EXPIRATION_OPTIONS = [90, 180, 365, 730] as const;
/** "Due within" choices for the first assignment, in days. */
export const DUE_IN_OPTIONS = [7, 14, 30, 60, 90] as const;
export const PASSING_OPTIONS = [60, 70, 80, 90, 100] as const;
export const DEFAULT_DUE_IN_DAYS = 30;
export const MAX_CHOICES = 6;

/** The stand-in for a video recorded on a phone. */
export const SAMPLE_VIDEO = { fileName: "IMG_4127.MOV", durationSeconds: 68 } as const;

// ---- Questions -------------------------------------------------------------------

const choiceId = (questionId: string, i: number) => `${questionId}-${String.fromCharCode(97 + i)}`;

const trueFalseChoices = (questionId: string) => [
  { id: choiceId(questionId, 0), text: l("True", "Verdadero") },
  { id: choiceId(questionId, 1), text: l("False", "Falso") },
];

/** An empty question of a type, ready for the editor. */
export const blankQuestion = (id: string, type: QuestionType = "multipleChoice"): Question => ({
  id,
  type,
  prompt: l("", ""),
  choices: type === "trueFalse" ? trueFalseChoices(id) : [0, 1, 2, 3].map((i) => ({ id: choiceId(id, i), text: l("", "") })),
  correctChoiceIds: [],
});

/** Change a question's type, keeping what still fits. */
export const withQuestionType = (q: Question, type: QuestionType): Question => {
  if (type === q.type) return q;
  if (type === "trueFalse") return { ...q, type, choices: trueFalseChoices(q.id), correctChoiceIds: [] };
  if (q.type === "trueFalse") return { ...blankQuestion(q.id, type), prompt: q.prompt, explanation: q.explanation };
  return { ...q, type, correctChoiceIds: type === "multipleChoice" ? q.correctChoiceIds.slice(0, 1) : q.correctChoiceIds };
};

export const addChoice = (q: Question): Question => {
  if (q.type === "trueFalse" || q.choices.length >= MAX_CHOICES) return q;
  const taken = new Set(q.choices.map((c) => c.id));
  let i = q.choices.length;
  while (taken.has(choiceId(q.id, i))) i++;
  return { ...q, choices: [...q.choices, { id: choiceId(q.id, i), text: l("", "") }] };
};

export type QuestionProblem = "prompt" | "choices" | "correct";

/** What stops a question from being saved. Text counts when it is filled in either language. */
export const questionProblems = (q: Question): QuestionProblem[] => {
  const filled = (t: L10n) => Boolean(t.en.trim() || t.es.trim());
  const problems: QuestionProblem[] = [];
  if (!filled(q.prompt)) problems.push("prompt");
  const usable = q.choices.filter((c) => filled(c.text));
  if (usable.length < 2) problems.push("choices");
  if (!q.correctChoiceIds.some((id) => usable.some((c) => c.id === id))) problems.push("correct");
  return problems;
};

/**
 * Tidy a question for saving: drop empty choices, and where text exists in
 * only one language, show it in the other too until someone translates it.
 */
export const finishQuestion = (q: Question): Question => {
  const both = (t: L10n): L10n => ({ en: t.en.trim() || t.es.trim(), es: t.es.trim() || t.en.trim() });
  const choices = q.choices.filter((c) => c.text.en.trim() || c.text.es.trim()).map((c) => ({ ...c, text: both(c.text) }));
  const explanation = q.explanation && (q.explanation.en.trim() || q.explanation.es.trim()) ? both(q.explanation) : undefined;
  const { explanation: _dropped, ...rest } = q;
  return {
    ...rest,
    prompt: both(q.prompt),
    choices,
    correctChoiceIds: q.correctChoiceIds.filter((id) => choices.some((c) => c.id === id)),
    ...(explanation ? { explanation } : {}),
  };
};

/** True when some text of the question is the same in both languages, so one side still needs translating. */
export const needsTranslation = (q: Question): boolean =>
  q.type !== "trueFalse" ? q.prompt.en === q.prompt.es || q.choices.some((c) => c.text.en === c.text.es) : q.prompt.en === q.prompt.es;

// ---- The staged sample content ------------------------------------------------------

type ChoiceDef = [en: string, es: string, correct?: boolean];

const sampleQuestion = (id: string, type: QuestionType, prompt: L10n, choices: ChoiceDef[], explanation?: L10n): Question => ({
  id,
  type,
  prompt,
  choices: choices.map(([en, es], i) => ({ id: choiceId(id, i), text: l(en, es) })),
  correctChoiceIds: choices.flatMap(([, , correct], i) => (correct ? [choiceId(id, i)] : [])),
  ...(explanation ? { explanation } : {}),
});

const TRUE_FALSE = (answer: boolean): ChoiceDef[] => [["True", "Verdadero", answer], ["False", "Falso", !answer]];

const sampleDef = (prefix: string): ContentDef => ({
  lines: [
    l("Before you start, check the hose, the wand and the fittings. A damaged hose can burst under pressure.", "Antes de empezar, revise la manguera, la lanza y las conexiones. Una manguera dañada puede reventar con la presión."),
    l("Wear eye protection, waterproof gloves and non-slip boots every time, even for a quick rinse.", "Use protección para los ojos, guantes impermeables y botas antideslizantes siempre, incluso para un enjuague rápido."),
    l("Never point the wand at yourself or anyone else. The spray can cut skin and push water and bacteria into the wound.", "Nunca apunte la lanza hacia usted ni hacia otra persona. El chorro puede cortar la piel e introducir agua y bacterias en la herida."),
    l("Keep the spray away from electrical panels, outlets, heaters and fan motors. Water and electricity do not mix.", "Mantenga el chorro lejos de tableros eléctricos, tomacorrientes, calentadores y motores de ventiladores. El agua y la electricidad no se mezclan."),
    l("Hold the wand with both hands and brace yourself before you pull the trigger. The kickback is stronger than it looks.", "Sujete la lanza con las dos manos y afírmese antes de apretar el gatillo. El retroceso es más fuerte de lo que parece."),
    l("When you finish, turn the machine off, squeeze the trigger to release the pressure, and then disconnect the hose.", "Al terminar, apague la máquina, apriete el gatillo para liberar la presión y luego desconecte la manguera."),
    l("If the spray breaks your skin, tell your manager and get medical care right away, even if the cut looks small.", "Si el chorro le rompe la piel, avise a su gerente y busque atención médica de inmediato, aunque la herida parezca pequeña."),
  ],
  pauses: [
    {
      afterLine: 1,
      question: sampleQuestion(`${prefix}-v1`, "multiSelect",
        l("Which protective equipment do you wear when pressure washing? Select all that apply.", "¿Qué equipo de protección usa al lavar a presión? Seleccione todos los que correspondan."),
        [
          ["Eye protection", "Protección para los ojos", true],
          ["Waterproof gloves", "Guantes impermeables", true],
          ["Non-slip boots", "Botas antideslizantes", true],
          ["Open-toed shoes", "Calzado abierto"],
        ],
        l("Eye protection, waterproof gloves and non-slip boots are needed every time, even for a quick rinse.", "La protección para los ojos, los guantes impermeables y las botas antideslizantes se usan siempre, incluso para un enjuague rápido.")),
    },
    {
      afterLine: 3,
      question: sampleQuestion(`${prefix}-v2`, "trueFalse",
        l("It is fine to rinse an electrical panel if you keep the wand moving.", "Se puede enjuagar un tablero eléctrico si mantiene la lanza en movimiento."),
        TRUE_FALSE(false),
        l("Keep the spray away from panels, outlets, heaters and fan motors at all times.", "Mantenga el chorro lejos de tableros, tomacorrientes, calentadores y motores de ventiladores en todo momento.")),
    },
    {
      afterLine: 5,
      question: sampleQuestion(`${prefix}-v3`, "multipleChoice",
        l("What do you do right after turning the machine off?", "¿Qué hace justo después de apagar la máquina?"),
        [
          ["Disconnect the hose immediately", "Desconectar la manguera de inmediato"],
          ["Squeeze the trigger to release the pressure", "Apretar el gatillo para liberar la presión", true],
          ["Coil the hose and leave", "Enrollar la manguera e irse"],
          ["Remove the nozzle", "Quitar la boquilla"],
        ],
        l("The hose stays under pressure after the machine is off. Release it at the trigger before you disconnect anything.", "La manguera sigue con presión después de apagar la máquina. Libérela con el gatillo antes de desconectar cualquier cosa.")),
    },
  ],
  test: [
    sampleQuestion(`${prefix}-t1`, "multipleChoice",
      l("Why should you never point the wand at a person?", "¿Por qué nunca debe apuntar la lanza hacia una persona?"),
      [
        ["It wastes water", "Se desperdicia agua"],
        ["The spray can cut skin and push bacteria into the wound", "El chorro puede cortar la piel e introducir bacterias en la herida", true],
        ["It makes the floor slippery", "Deja el piso resbaloso"],
        ["The wand could get dirty", "La lanza se podría ensuciar"],
      ]),
    sampleQuestion(`${prefix}-t2`, "trueFalse",
      l("A quick rinse does not need eye protection.", "Un enjuague rápido no requiere protección para los ojos."),
      TRUE_FALSE(false)),
    sampleQuestion(`${prefix}-t3`, "multiSelect",
      l("Which of these must be kept away from the spray? Select all that apply.", "¿Cuáles de estos deben mantenerse lejos del chorro? Seleccione todos los que correspondan."),
      [
        ["Electrical panels", "Tableros eléctricos", true],
        ["Fan motors", "Motores de ventiladores", true],
        ["Heaters", "Calentadores", true],
        ["Concrete floors", "Pisos de concreto"],
      ]),
  ],
});

export const SAMPLE_DETAILS = {
  title: l("Pressure Washer Safety", "Seguridad con la hidrolavadora"),
  description: l("Checks before you start, protective equipment, and shutting down safely.", "Revisiones antes de empezar, equipo de protección y cómo apagar el equipo de forma segura."),
  category: "Safety",
  subCategory: "Equipment",
} as const;

// ---- Drafts ----------------------------------------------------------------------

export const newDraftId = (now: number = Date.now()): string => `t-new-${now.toString(36)}`;

/** A training with nothing in it yet. Not saved until something is added. */
export const blankDraft = (id: string, createdById: string): Training => ({
  id,
  title: l("", ""),
  description: l("", ""),
  category: "Safety",
  subCategory: "General",
  video: { durationSeconds: 0, sourceLanguage: "en", fileName: "" },
  transcripts: { en: [], es: [] },
  breakpoints: [],
  endTest: null,
  expirationDays: 365,
  assignTo: [],
  status: "draft",
  createdById,
  publishedAt: null,
  dueInDays: DEFAULT_DUE_IN_DAYS,
});

export const hasVideo = (t: Training): boolean => Boolean(t.video.fileName) && t.video.durationSeconds > 0;

/**
 * What "uploading" a video adds to a draft: both transcripts, the suggested
 * question points, suggested test questions and, when the details are still
 * empty, a suggested title, description and category. All staged.
 */
export const withUploadedVideo = (t: Training, fileName: string, durationSeconds: number = SAMPLE_VIDEO.durationSeconds): Training => {
  const content = buildContent(sampleDef(t.id), durationSeconds);
  const untitled = !t.title.en.trim() && !t.title.es.trim();
  return {
    ...t,
    video: { ...t.video, fileName, durationSeconds },
    transcripts: content.transcripts,
    breakpoints: [],
    ...(untitled
      ? { title: SAMPLE_DETAILS.title, description: SAMPLE_DETAILS.description, category: SAMPLE_DETAILS.category, subCategory: SAMPLE_DETAILS.subCategory }
      : {}),
    builder: { suggestions: content.breakpoints, testSuggestions: content.testQuestions, detailsSuggested: untitled },
  };
};

const sortByTime = (list: Breakpoint[]) => [...list].sort((a, b) => a.time - b.time);

/** Times a question can sit at: the end of each caption line except the last (the player pauses between lines). */
export const breakpointSlots = (t: Training): number[] => t.transcripts.en.slice(0, -1).map((s) => s.end);

const takenTimes = (t: Training, exceptId?: string): Set<number> =>
  new Set([...t.breakpoints, ...(t.builder?.suggestions ?? [])].filter((b) => b.id !== exceptId).map((b) => b.time));

/** The first slot with no question on it, or null when every slot is in use. */
export const freeSlot = (t: Training): number | null => {
  const taken = takenTimes(t);
  return breakpointSlots(t).find((time) => !taken.has(time)) ?? null;
};

/** The slot a question would move to, one step earlier (-1) or later (+1), skipping slots in use. */
export const slotToMoveTo = (t: Training, breakpointId: string, direction: -1 | 1): number | null => {
  const bp = [...t.breakpoints, ...(t.builder?.suggestions ?? [])].find((b) => b.id === breakpointId);
  if (!bp) return null;
  const taken = takenTimes(t, breakpointId);
  const slots = breakpointSlots(t).filter((time) => !taken.has(time) && (direction < 0 ? time < bp.time : time > bp.time));
  return slots.length ? (direction < 0 ? slots[slots.length - 1] : slots[0]) : null;
};

const mapBuilder = (t: Training, fn: (b: NonNullable<Training["builder"]>) => NonNullable<Training["builder"]>): Training =>
  t.builder ? { ...t, builder: fn(t.builder) } : t;

export const acceptSuggestion = (t: Training, breakpointId: string): Training => {
  const bp = t.builder?.suggestions.find((b) => b.id === breakpointId);
  if (!bp) return t;
  return mapBuilder({ ...t, breakpoints: sortByTime([...t.breakpoints, bp]) }, (b) => ({ ...b, suggestions: b.suggestions.filter((s) => s.id !== breakpointId) }));
};

/** Remove a question point, whether it was still a suggestion or already accepted. */
export const removeBreakpoint = (t: Training, breakpointId: string): Training =>
  mapBuilder({ ...t, breakpoints: t.breakpoints.filter((b) => b.id !== breakpointId) }, (b) => ({ ...b, suggestions: b.suggestions.filter((s) => s.id !== breakpointId) }));

const mapBreakpoint = (t: Training, breakpointId: string, fn: (b: Breakpoint) => Breakpoint): Training =>
  mapBuilder({ ...t, breakpoints: sortByTime(t.breakpoints.map((b) => (b.id === breakpointId ? fn(b) : b))) }, (b) => ({
    ...b,
    suggestions: sortByTime(b.suggestions.map((s) => (s.id === breakpointId ? fn(s) : s))),
  }));

export const moveBreakpoint = (t: Training, breakpointId: string, direction: -1 | 1): Training => {
  const time = slotToMoveTo(t, breakpointId, direction);
  return time === null ? t : mapBreakpoint(t, breakpointId, (b) => ({ ...b, time }));
};

export const setBreakpointQuestion = (t: Training, breakpointId: string, question: Question): Training =>
  mapBreakpoint(t, breakpointId, (b) => ({ ...b, question }));

/** Add a question the uploader wrote, at a free slot. */
export const addBreakpoint = (t: Training, question: Question): Training => {
  const time = freeSlot(t);
  return time === null ? t : { ...t, breakpoints: sortByTime([...t.breakpoints, { id: `bp-${question.id}`, time, question }]) };
};

/** A fresh question id that is unique inside the training. */
export const nextQuestionId = (t: Training, kind: "v" | "t"): string => {
  const used = new Set([
    ...t.breakpoints.map((b) => b.question.id),
    ...(t.builder?.suggestions ?? []).map((b) => b.question.id),
    ...(t.endTest?.questions ?? []).map((q) => q.id),
    ...(t.builder?.testSuggestions ?? []).map((q) => q.id),
  ]);
  let n = used.size + 1;
  while (used.has(`${t.id}-${kind}${n}`)) n++;
  return `${t.id}-${kind}${n}`;
};

/** Replace one caption line. Both languages share one timeline, so only the text changes. */
export const setTranscriptLine = (t: Training, lang: Lang, index: number, text: string): Training => ({
  ...t,
  transcripts: { ...t.transcripts, [lang]: t.transcripts[lang].map((s, i) => (i === index ? { ...s, text } : s)) },
});

/** The caption line that ends at a time (what the viewer has just heard when the video pauses there). */
export const lineBefore = (t: Training, time: number, lang: Lang): string => t.transcripts[lang].find((s) => s.end === time)?.text ?? "";

export const setEndTest = (t: Training, on: boolean): Training =>
  on ? (t.endTest ? t : { ...t, endTest: { passingPercent: 80, questions: [] } }) : { ...t, endTest: null };

/** Add the suggested test questions that are not in the test yet. */
export const addSuggestedTestQuestions = (t: Training): Training => {
  const suggestions = t.builder?.testSuggestions ?? [];
  if (!suggestions.length) return t;
  const test = t.endTest ?? { passingPercent: 80, questions: [] };
  const have = new Set(test.questions.map((q) => q.id));
  return mapBuilder({ ...t, endTest: { ...test, questions: [...test.questions, ...suggestions.filter((q) => !have.has(q.id))] } }, (b) => ({ ...b, testSuggestions: [] }));
};

export const upsertTestQuestion = (t: Training, question: Question): Training => {
  const test = t.endTest ?? { passingPercent: 80, questions: [] };
  const exists = test.questions.some((q) => q.id === question.id);
  return { ...t, endTest: { ...test, questions: exists ? test.questions.map((q) => (q.id === question.id ? question : q)) : [...test.questions, question] } };
};

export const removeTestQuestion = (t: Training, questionId: string): Training =>
  t.endTest ? { ...t, endTest: { ...t.endTest, questions: t.endTest.questions.filter((q) => q.id !== questionId) } } : t;

// ---- Assignment rules ----------------------------------------------------------------

/** Set the values picked for one grouping field; an empty list removes the rule. */
export const withRuleValues = (rules: GroupRule[], field: GroupRule["field"], values: string[]): GroupRule[] => {
  const others = rules.filter((r) => r.field !== field);
  return values.length ? [...others, { field, values }] : others;
};

export const ruleValues = (rules: GroupRule[], field: GroupRule["field"]): string[] => rules.find((r) => r.field === field)?.values ?? [];

/** Who a set of rules reaches right now: active people matching any rule. */
export const peopleAffected = (state: DemoState, rules: GroupRule[]): Person[] => membersOf(state.people, rules);

// ---- Publishing --------------------------------------------------------------------

export type PublishBlocker = "video" | "title" | "assign" | "testEmpty";

/** What still has to be done before Publish. In-video questions and the end test are optional. */
export const publishBlockers = (state: DemoState, t: Training): PublishBlocker[] => {
  const blockers: PublishBlocker[] = [];
  if (!hasVideo(t)) blockers.push("video");
  if (!t.title.en.trim() && !t.title.es.trim()) blockers.push("title");
  if (peopleAffected(state, t.assignTo).length === 0) blockers.push("assign");
  if (t.endTest && t.endTest.questions.length === 0) blockers.push("testEmpty");
  return blockers;
};

/** The due date a training published now would carry. */
export const dueDateFor = (t: Training, now: number = Date.now()): string =>
  new Date(now + (t.dueInDays ?? DEFAULT_DUE_IN_DAYS) * DAY).toISOString();

/** Put a draft (or an edited training) into the state, replacing the record with the same id. */
export const saveTraining = (state: DemoState, t: Training): DemoState => ({
  ...state,
  trainings: state.trainings.some((x) => x.id === t.id) ? state.trainings.map((x) => (x.id === t.id ? t : x)) : [...state.trainings, t],
});

export const discardDraft = (state: DemoState, trainingId: string): DemoState => ({
  ...state,
  trainings: state.trainings.filter((t) => !(t.id === trainingId && t.status === "draft")),
});

/**
 * Publish a training: save it as published (unreviewed suggestions are left
 * out) and assign it to every member of its groups who does not already have
 * it. Text written in one language shows in both until it is translated.
 * Publishing an already published training again only adds the people its
 * groups have gained.
 */
export const publishTraining = (state: DemoState, draft: Training, now: number = Date.now()): DemoState => {
  const both = (t: L10n): L10n => ({ en: t.en.trim() || t.es.trim(), es: t.es.trim() || t.en.trim() });
  const { builder: _review, ...rest } = draft;
  const published: Training = {
    ...rest,
    title: both(draft.title),
    description: both(draft.description),
    status: "published",
    publishedAt: draft.publishedAt ?? new Date(now).toISOString(),
  };
  const next = saveTraining(state, published);
  const have = new Set(next.assignments.filter((a) => a.trainingId === published.id && !a.superseded).map((a) => a.personId));
  const assignedAt = new Date(now).toISOString();
  const dueDate = dueDateFor(published, now);
  const added: Assignment[] = peopleAffected(next, published.assignTo)
    .filter((p) => !have.has(p.id))
    .map((p) => ({
      id: `a-${published.id}-${p.id}`,
      personId: p.id,
      trainingId: published.id,
      assignedAt,
      dueDate,
      reason: "manual",
      progress: "notStarted",
      superseded: false,
      furthestSecond: 0,
      readAt: null,
      inVideoAnswers: {},
      attempts: [],
      completedAt: null,
      certifiedUntil: null,
    }));
  return { ...next, assignments: [...next.assignments, ...added] };
};

/** The draft a person has open, if any (the builder resumes it). */
export const openDraftFor = (state: DemoState, personId: string): Training | undefined =>
  [...state.trainings].reverse().find((t) => t.status === "draft" && t.createdById === personId);
