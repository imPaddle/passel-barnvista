import type { AuditAnswer, AuditForm, AuditResult, AuditResultAnswer, AuditTarget, L10n, Person, RewardSettings, Site } from "./types";
import { AUDIT_FREQUENCY_DAYS } from "./options";

/**
 * Seed for the Audits area and the rewards setup (Chat J). Real field names
 * and option values (Frequency, Sub Category, Int/Ext, Auto Fail); invented
 * audits, items, results and scores. It has its own random sequence, so
 * adding it changes nothing else in the seed.
 */

const DAY = 86_400_000;
const l = (en: string, es: string): L10n => ({ en, es });

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type ItemDef = [en: string, es: string, flag?: "autoFail" | "repeat"];

interface FormDef {
  id: string;
  title: L10n;
  description: L10n;
  category: string;
  subCategory: string;
  frequency: string;
  intExt: string;
  siteTypes: string[];
  items: ItemDef[];
}

// Audit names and items are invented, generic farm practice (fiction rule).
const FORMS: FormDef[] = [
  {
    id: "af-facility",
    title: l("Monthly Facility Audit", "Auditoría mensual de instalaciones"),
    description: l("Barn condition, entry and daily records.", "Estado de la nave, entrada y registros diarios."),
    category: "Protocol",
    subCategory: "Facility",
    frequency: "Monthly",
    intExt: "Internal",
    siteTypes: ["Sow Farm", "Nursery", "Finisher", "Gilt Developer"],
    items: [
      ["Entry door closed and locked", "Puerta de entrada cerrada y con llave"],
      ["Visitor log current and signed", "Registro de visitas al día y firmado"],
      ["Foot bath filled and changed today", "Pediluvio lleno y cambiado hoy", "repeat"],
      ["Feed bins closed, no spills", "Tolvas cerradas, sin derrames"],
      ["Water lines free of leaks", "Líneas de agua sin fugas", "repeat"],
      ["Fans and inlets working", "Ventiladores y entradas de aire funcionando"],
      ["Alarm system tested this month", "Sistema de alarma probado este mes", "autoFail"],
      ["Mortality removed and recorded daily", "Mortalidad retirada y registrada a diario"],
      ["Rodent bait stations checked", "Estaciones de cebo para roedores revisadas", "repeat"],
      ["Walkways clear and dry", "Pasillos despejados y secos"],
    ],
  },
  {
    id: "af-biosecurity",
    title: l("Biosecurity Audit", "Auditoría de bioseguridad"),
    description: l("Entry, downtime and movement between sites.", "Entrada, tiempo de espera y movimiento entre sitios."),
    category: "Biosecurity",
    subCategory: "Barn Entry",
    frequency: "Quarterly",
    intExt: "Internal/External",
    siteTypes: ["Sow Farm", "Gilt Developer"],
    items: [
      ["Shower-in and shower-out followed", "Se cumple la ducha de entrada y de salida", "autoFail"],
      ["Clean and dirty lines marked", "Líneas limpia y sucia marcadas"],
      ["Downtime recorded for every visitor", "Tiempo de espera registrado para cada visitante", "repeat"],
      ["Farm-only boots and coveralls in use", "Botas y overoles exclusivos de la granja en uso"],
      ["Supplies disinfected before entry", "Suministros desinfectados antes de entrar"],
      ["Trucks washed and dry before loading", "Camiones lavados y secos antes de cargar", "repeat"],
      ["Perimeter fence and gate intact", "Cerca perimetral y portón en buen estado"],
      ["Dead stock held away from barns", "Animales muertos lejos de las naves"],
    ],
  },
  {
    id: "af-safety",
    title: l("Safety Walkthrough", "Recorrido de seguridad"),
    description: l("Exits, equipment guards and protective gear.", "Salidas, guardas de equipo y equipo de protección."),
    category: "Safety",
    subCategory: "General",
    frequency: "Monthly",
    intExt: "Internal",
    siteTypes: ["Finisher", "Feed Mill", "Truck Wash", "Shop"],
    items: [
      ["Fire extinguishers charged and tagged", "Extintores cargados y etiquetados", "autoFail"],
      ["Emergency exits clear", "Salidas de emergencia despejadas"],
      ["Eyewash station flushed", "Estación lavaojos purgada", "repeat"],
      ["SDS binder current", "Carpeta de hojas de seguridad al día"],
      ["Machine guards in place", "Guardas de máquinas en su lugar"],
      ["Lockout tags available and used", "Etiquetas de bloqueo disponibles y en uso", "repeat"],
      ["Protective gear available and worn", "Equipo de protección disponible y en uso"],
      ["First aid kit stocked", "Botiquín surtido"],
    ],
  },
  {
    id: "af-welfare",
    title: l("Animal Welfare Audit", "Auditoría de bienestar animal"),
    description: l("Daily care, handling and caretaker training.", "Cuidado diario, manejo y capacitación de cuidadores."),
    category: "Protocol",
    subCategory: "Daily Care",
    frequency: "Annual",
    intExt: "External",
    siteTypes: ["Sow Farm"],
    items: [
      ["Animals observed daily, records kept", "Animales observados a diario, con registros"],
      ["Feed and water reach every pen", "Alimento y agua en todos los corrales"],
      ["Sick animals identified and treated", "Animales enfermos identificados y tratados"],
      ["Animals handled calmly", "Manejo tranquilo de los animales", "autoFail"],
      ["Euthanasia plan posted and followed", "Plan de eutanasia publicado y cumplido"],
      ["Caretaker training current", "Capacitación de cuidadores al día", "repeat"],
      ["Stocking density within the standard", "Densidad de animales dentro del estándar"],
      ["Air quality acceptable at animal level", "Calidad del aire aceptable a la altura de los animales"],
    ],
  },
];

/** How many past results each frequency gets in the seed. */
const HISTORY: Record<string, number> = { Weekly: 8, Monthly: 6, Quarterly: 2, Annual: 1 };

/** The audit the demo completes: the Monthly Facility Audit at Sow Farm 2, due today. */
export const DEMO_AUDIT_TARGET_ID = "at-af-facility-s02";

export const buildAudits = (
  sites: Site[],
  people: Person[],
  weakSiteId: string,
  now: number,
): { auditForms: AuditForm[]; auditTargets: AuditTarget[]; auditResults: AuditResult[] } => {
  const rand = mulberry32(90417);
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const today = midnight.getTime() + 12 * 3_600_000;
  const at = (days: number) => new Date(today + days * DAY).toISOString();

  // Who keys audits in: the compliance and welfare leads when the roster has them, else an admin.
  const auditors = people.filter((p) => p.status === "active" && ["Safety and Compliance Lead", "Animal Welfare Coordinator"].includes(p.jobTitle));
  const fallback = people.find((p) => p.role === "admin" && p.status === "active") ?? people[0];
  const auditorIds = (auditors.length ? auditors : [fallback]).map((p) => p.id);

  const auditForms: AuditForm[] = FORMS.map((f) => ({
    id: f.id,
    title: f.title,
    description: f.description,
    category: f.category,
    subCategory: f.subCategory,
    frequency: f.frequency,
    intExt: f.intExt,
    active: true,
    items: f.items.map(([en, es, flag], i) => ({ id: `${f.id}-i${i + 1}`, text: l(en, es), autoFail: flag === "autoFail" })),
  }));

  const auditTargets: AuditTarget[] = [];
  const auditResults: AuditResult[] = [];

  for (const def of FORMS) {
    const form = auditForms.find((f) => f.id === def.id)!;
    const cycle = AUDIT_FREQUENCY_DAYS[def.frequency] ?? 30;
    for (const site of sites.filter((s) => def.siteTypes.includes(s.siteType))) {
      const id = `at-${def.id}-${site.id}`;
      // When the next audit is due: mostly in the coming weeks, a few this week, a few already past.
      const roll = rand();
      let dueIn = roll < 0.1 ? -Math.ceil(rand() * 11) - 1 : roll < 0.24 ? Math.floor(rand() * 7) : 8 + Math.floor(rand() * Math.min(21, cycle - 9));
      if (id === DEMO_AUDIT_TARGET_ID) dueIn = 0;
      auditTargets.push({ id, formId: def.id, siteId: site.id, nextTargetDate: at(dueIn), lastTargetDate: at(dueIn - cycle) });

      const weak = site.id === weakSiteId;
      for (let n = HISTORY[def.frequency] ?? 1; n >= 1; n--) {
        const taken = dueIn - n * cycle + Math.floor(rand() * 3);
        const answers: Record<string, AuditResultAnswer> = {};
        let points = 0;
        let possible = 0;
        let autoFailed = false;
        def.items.forEach(([, , flag], i) => {
          const chance = (flag === "repeat" ? 0.24 : flag === "autoFail" ? 0.015 : 0.05) * (weak ? 2.4 : 1);
          const r = rand();
          const answer: AuditAnswer = r < chance ? "fail" : r > 0.985 ? "notEvaluated" : "pass";
          answers[form.items[i].id] = { answer };
          if (answer === "notEvaluated") return;
          possible++;
          if (answer === "pass") points++;
          else if (flag === "autoFail") autoFailed = true;
        });
        auditResults.push({
          id: `ar-${id}-${n}`,
          formId: def.id,
          siteId: site.id,
          takenDate: at(taken),
          // Keyed in a day later when it came from paper, as the auditors do today.
          enteredAt: at(taken + 1),
          enteredById: auditorIds[Math.floor(rand() * auditorIds.length)],
          fromPaper: rand() < 0.7,
          answers,
          points,
          possible,
          autoFailed,
        });
      }
    }
  }
  return { auditForms, auditTargets, auditResults };
};

/** The rewards setup the demo opens on. Every figure and reward is invented; the rules are Passel's to set. */
export const DEFAULT_REWARDS: RewardSettings = {
  pointsPerTraining: 10,
  firstTimeBonus: 5,
  earlyBonus: 5,
  earlyDays: 7,
  levels: [
    { id: "rw-1", name: l("BarnVista cap", "Gorra BarnVista"), points: 40 },
    { id: "rw-2", name: l("$25 gift card", "Tarjeta de regalo de $25"), points: 75 },
    { id: "rw-3", name: l("Crew lunch", "Almuerzo para la cuadrilla"), points: 120 },
    { id: "rw-4", name: l("$50 gift card", "Tarjeta de regalo de $50"), points: 160 },
    { id: "rw-5", name: l("Bonus vacation day", "Día de vacaciones extra"), points: 220 },
  ],
};
