import type {
  Alert,
  Assignment,
  AuditSummary,
  DemoState,
  GroupRule,
  ImportRun,
  InPersonSession,
  IsoDate,
  L10n,
  Lang,
  Person,
  PersonEvent,
  PersonaKey,
  Role,
  SignOff,
  Site,
  SiteLocation,
  Sop,
  Training,
  WorkOrder,
} from "./types";
import {
  ACTIVITY_FUNCTION_BY_DEPARTMENT,
  ASSET_TYPES,
  COMPLETED_STATUS,
  JOB_TITLE_ES,
  REPAIR_TYPES,
  TODAY_USER_ROLES,
  WO_TYPES,
} from "./options";
import { matchesAnyRule } from "./groups";
import { contentFor } from "./trainingContent";
import { applySpread } from "./schedule";

/**
 * Bump when the shape of the state or the seed changes: browsers holding an
 * older saved state are reseeded on load (D4).
 */
export const DEMO_STATE_VERSION = 7;

/** The four demo personas (D11). All invented. */
export const PERSONA_IDS: Record<PersonaKey, string> = {
  employee: "p-employee",
  manager: "p-manager",
  admin: "p-admin",
  sopPublisher: "p-sop",
};

/** The site with weak compliance, and the site with no maintenance backup (seeded trouble). */
export const WEAK_SITE_ID = "s17";
export const NO_BACKUP_SITE_ID = "s09";
/** The Today view's "Current Site" when the demo starts. */
export const DEFAULT_TODAY_SITE_ID = "s02";

const DAY = 86_400_000;

/** Small deterministic generator, so every reset produces the same demo. */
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

// ---------------------------------------------------------------------------
// Invented source lists
// ---------------------------------------------------------------------------

const FIRST_NAMES = [
  "Aiden", "Bianca", "Caleb", "Delia", "Emmett", "Farah", "Gideon", "Hattie", "Ignacio", "Jolene",
  "Kofi", "Lucinda", "Mateo", "Nadia", "Otis", "Priya", "Quentin", "Rosalind", "Silas", "Tamsin",
  "Ulises", "Valentina", "Wyatt", "Ximena", "Yusuf", "Zelda", "Abel", "Brisa", "Cedric", "Dolores",
  "Esteban", "Fiona", "Gustavo", "Helena", "Ivan", "Josefina", "Kendrick", "Leticia", "Marcus", "Noemi",
  "Orlando", "Paloma", "Rafael", "Selene", "Tobias", "Unity", "Vicente", "Winona",
];

const LAST_NAMES = [
  "Abernathy", "Bellweather", "Castellanos", "Dunmore", "Escobedo", "Fairbanks", "Galindo", "Hawthorne",
  "Ibarra", "Jessup", "Kowalczyk", "Lindqvist", "Montenegro", "Nakamura", "Oyelaran", "Pemberton",
  "Quintanilla", "Rosenthal", "Sandoval", "Thackeray", "Umana", "Villanueva", "Whitlock", "Yarborough",
  "Zamora", "Ashworth", "Barrientos", "Calloway", "Delacroix", "Elizondo", "Figueroa", "Greenleaf",
  "Holloway", "Iglesias", "Jaramillo", "Kirkland", "Lozano", "Marchetti", "Navarrete", "Okonkwo",
  "Paredes", "Redfern", "Salcedo", "Tillman", "Urquhart", "Valdivia", "Westbrook", "Zepeda",
];

/** Plainly generic site names (fiction rule): a type and a number. */
const SITE_DEFS: [name: string, siteType: string, division: string][] = [
  ["Sow Farm 1", "Sow Farm", "North"],
  ["Sow Farm 2", "Sow Farm", "North"],
  ["Sow Farm 3", "Sow Farm", "Central"],
  ["Sow Farm 4", "Sow Farm", "Central"],
  ["Sow Farm 5", "Sow Farm", "South"],
  ["Sow Farm 6", "Sow Farm", "South"],
  ["Nursery 1", "Nursery", "North"],
  ["Nursery 2", "Nursery", "North"],
  ["Nursery 3", "Nursery", "Central"],
  ["Nursery 4", "Nursery", "South"],
  ["Nursery 5", "Nursery", "South"],
  ["Finisher 1", "Finisher", "North"],
  ["Finisher 2", "Finisher", "North"],
  ["Finisher 3", "Finisher", "North"],
  ["Finisher 4", "Finisher", "Central"],
  ["Finisher 5", "Finisher", "Central"],
  ["Finisher 6", "Finisher", "Central"],
  ["Finisher 7", "Finisher", "South"],
  ["Finisher 8", "Finisher", "South"],
  ["Gilt Developer 1", "Gilt Developer", "Central"],
  ["Gilt Developer 2", "Gilt Developer", "South"],
  ["Feed Mill", "Feed Mill", "Central"],
  ["Truck Wash", "Truck Wash", "Central"],
  ["Maintenance Shop", "Shop", "Central"],
  ["Main Office", "Office", "Central"],
];

const LOCATIONS_BY_TYPE: Record<string, [location: string, areas: string[]][]> = {
  "Sow Farm": [
    ["Breeding Barn", ["Breeding Row", "Gestation Pens"]],
    ["Farrowing Barn", ["Farrowing Room 1", "Farrowing Room 2"]],
    ["Office and Shower", ["Shower", "Break Room"]],
  ],
  Nursery: [
    ["Nursery Barn", ["Room 1", "Room 2", "Room 3"]],
    ["Office and Shower", ["Shower", "Load Out"]],
  ],
  Finisher: [
    ["Barn A", ["North Pens", "South Pens"]],
    ["Barn B", ["North Pens", "South Pens"]],
    ["Load Out", ["Chute"]],
  ],
  "Gilt Developer": [
    ["Barn A", ["North Pens", "South Pens"]],
    ["Isolation Barn", ["Pens"]],
  ],
  "Feed Mill": [
    ["Receiving", ["Pit", "Scale"]],
    ["Mill Tower", ["Grinder", "Mixer"]],
    ["Load Out", ["Bay 1", "Bay 2"]],
  ],
  "Truck Wash": [
    ["Wash Bay", ["Bay 1", "Bay 2"]],
    ["Dry Bay", ["Dryer"]],
  ],
  Shop: [["Shop Floor", ["Service Bay", "Parts Room"]]],
  Office: [["Main Building", ["Front Office", "Server Room", "Training Room"]]],
};

const DEPARTMENT_BY_TYPE: Record<string, string> = {
  "Sow Farm": "Production",
  Nursery: "Production",
  Finisher: "Production",
  "Gilt Developer": "Production",
  "Feed Mill": "Feed Mill",
  "Truck Wash": "Transportation",
  Shop: "Maintenance",
  Office: "Administration",
};

const STAFF_BY_TYPE: Record<string, { count: [min: number, max: number]; titles: string[]; managerTitle: string }> = {
  "Sow Farm": { count: [5, 7], titles: ["Animal Caretaker", "Animal Caretaker", "Farrowing Technician", "Herd Technician"], managerTitle: "Farm Manager" },
  Nursery: { count: [3, 5], titles: ["Animal Caretaker", "Animal Caretaker", "Herd Technician"], managerTitle: "Farm Manager" },
  Finisher: { count: [3, 4], titles: ["Animal Caretaker"], managerTitle: "Farm Manager" },
  "Gilt Developer": { count: [3, 4], titles: ["Animal Caretaker", "Herd Technician"], managerTitle: "Farm Manager" },
  "Feed Mill": { count: [8, 8], titles: ["Mill Operator", "Mill Operator", "Feed Truck Driver"], managerTitle: "Feed Mill Manager" },
  "Truck Wash": { count: [4, 4], titles: ["Wash Technician", "Livestock Driver"], managerTitle: "Transportation Manager" },
  Shop: { count: [6, 6], titles: ["Maintenance Technician"], managerTitle: "Maintenance Manager" },
  Office: { count: [8, 8], titles: ["Accounting Specialist", "Payroll Specialist", "IT Support Specialist", "Office Assistant"], managerTitle: "" },
};

const l = (en: string, es: string): L10n => ({ en, es });

interface TrainingDef {
  id: string;
  title: L10n;
  description: L10n;
  category: string;
  subCategory: string;
  seconds: number;
  expirationDays: number;
  assignTo: GroupRule[];
  hasEndTest: boolean;
  publishedDaysAgo: number;
}

const dept = (...values: string[]): GroupRule => ({ field: "department", values });

const TRAINING_DEFS: TrainingDef[] = [
  {
    id: "t-loto", category: "Safety", subCategory: "Equipment", seconds: 85, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 380,
    title: l("Lockout / Tagout Basics", "Fundamentos de bloqueo y etiquetado"),
    description: l("Shutting equipment down and locking it out before service.", "Cómo apagar y bloquear un equipo antes de darle servicio."),
    assignTo: [dept("Maintenance", "Feed Mill")],
  },
  {
    id: "t-hazcom", category: "Safety", subCategory: "Chemicals", seconds: 75, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 360,
    title: l("Hazard Communication and SDS", "Comunicación de riesgos y hojas SDS"),
    description: l("Reading labels and finding the safety data sheet for a product.", "Cómo leer las etiquetas y encontrar la hoja de datos de seguridad de un producto."),
    assignTo: [dept("Production", "Feed Mill", "Transportation", "Maintenance", "Administration")],
  },
  {
    id: "t-slips", category: "Safety", subCategory: "General", seconds: 62, expirationDays: 365, hasEndTest: false, publishedDaysAgo: 340,
    title: l("Slips, Trips and Falls", "Resbalones, tropiezos y caídas"),
    description: l("Wet alleys, hoses and steps: the common causes and how to avoid them.", "Pasillos mojados, mangueras y escalones: las causas comunes y cómo evitarlas."),
    assignTo: [dept("Production", "Feed Mill", "Transportation", "Maintenance", "Administration")],
  },
  {
    id: "t-fire", category: "Safety", subCategory: "Emergency", seconds: 70, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 300,
    title: l("Fire Extinguisher Use", "Uso del extintor"),
    description: l("When to fight a small fire, when to leave, and how to use an extinguisher.", "Cuándo apagar un fuego pequeño, cuándo salir y cómo usar un extintor."),
    assignTo: [dept("Production", "Feed Mill", "Transportation", "Maintenance", "Administration")],
  },
  {
    id: "t-phishing", category: "IT", subCategory: "Security", seconds: 66, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 280,
    title: l("Phishing and Password Safety", "Phishing y seguridad de contraseñas"),
    description: l("Spotting a fake email or text and keeping your password to yourself.", "Cómo reconocer un correo o mensaje falso y proteger su contraseña."),
    assignTo: [dept("Production", "Feed Mill", "Transportation", "Maintenance", "Administration")],
  },
  {
    id: "t-mfa", category: "IT", subCategory: "Security", seconds: 60, expirationDays: 365, hasEndTest: false, publishedDaysAgo: 150,
    title: l("Signing In with a Second Step", "Inicio de sesión con un segundo paso"),
    description: l("Setting up and using the second sign-in step on your phone.", "Cómo configurar y usar el segundo paso de inicio de sesión en su teléfono."),
    assignTo: [dept("Administration"), { field: "jobTitle", values: ["Farm Manager", "Production Manager", "Feed Mill Manager", "Transportation Manager", "Maintenance Manager"] }],
  },
  {
    id: "t-bin", category: "Mill", subCategory: "Confined Space", seconds: 92, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 330,
    title: l("Grain Bin and Confined Space Entry", "Entrada a silos y espacios confinados"),
    description: l("Permits, the attendant, air testing and why nobody enters alone.", "Permisos, el vigilante, la prueba de aire y por qué nadie entra solo."),
    assignTo: [dept("Feed Mill")],
  },
  {
    id: "t-dust", category: "Mill", subCategory: "Housekeeping", seconds: 68, expirationDays: 180, hasEndTest: true, publishedDaysAgo: 200,
    title: l("Feed Mill Dust Control", "Control de polvo en la planta de alimento"),
    description: l("Why dust is a fire and explosion hazard, and the daily clean-up routine.", "Por qué el polvo es un riesgo de incendio y explosión, y la rutina diaria de limpieza."),
    assignTo: [dept("Feed Mill")],
  },
  {
    id: "t-observe", category: "Animal Care", subCategory: "Daily Care", seconds: 88, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 370,
    title: l("Daily Animal Observation", "Observación diaria de los animales"),
    description: l("Walking the pens: what to look for and when to call the farm manager.", "Recorrido de los corrales: qué observar y cuándo avisar al encargado de la granja."),
    assignTo: [dept("Production")],
  },
  {
    id: "t-handling", category: "Animal Care", subCategory: "Handling", seconds: 80, expirationDays: 365, hasEndTest: true, publishedDaysAgo: 350,
    title: l("Humane Handling and Movement", "Manejo y movimiento humanitario"),
    description: l("Moving animals calmly and safely, in the barn and at load out.", "Cómo mover a los animales con calma y seguridad, en el galpón y en el embarque."),
    assignTo: [dept("Production", "Transportation")],
  },
  {
    id: "t-biosecurity", category: "Biosecurity", subCategory: "Barn Entry", seconds: 78, expirationDays: 90, hasEndTest: true, publishedDaysAgo: 260,
    title: l("Barn Entry Biosecurity", "Bioseguridad al entrar al galpón"),
    description: l("Shower in, shower out, and what may and may not cross the line.", "Ducha al entrar, ducha al salir, y qué puede y qué no puede cruzar la línea."),
    assignTo: [dept("Production")],
  },
  {
    id: "t-trailer", category: "Biosecurity", subCategory: "Transport", seconds: 72, expirationDays: 180, hasEndTest: true, publishedDaysAgo: 220,
    title: l("Trailer Wash and Disinfection", "Lavado y desinfección de remolques"),
    description: l("Wash, disinfect, dry and inspect before a trailer goes back out.", "Lavar, desinfectar, secar e inspeccionar antes de que un remolque vuelva a salir."),
    assignTo: [dept("Transportation")],
  },
];

const ISSUES: [issue: string, repairType: string, asset: string][] = [
  ["Ventilation fan not running", "Ventilation", "Fan 3"],
  ["Curtain will not raise", "Ventilation", "Curtain machine"],
  ["Feed line motor tripping the breaker", "Feed System", "Feed line motor"],
  ["Feeder leaking at the drop tube", "Feed System", "Feeder 12"],
  ["Water line leaking at the nipple bar", "Plumbing", "Water line"],
  ["Pressure washer will not start", "Equipment", "Pressure washer"],
  ["Heater not igniting", "Equipment", "Heater 2"],
  ["Light fixture out", "Electrical", "Light fixture"],
  ["Gate latch broken", "Structural", "Gate"],
  ["Slat cracked", "Structural", "Flooring"],
  ["Shower water heater not heating", "Plumbing", "Water heater"],
  ["Alarm panel showing a sensor fault", "Electrical", "Alarm panel"],
  ["Generator weekly test failed", "Equipment", "Standby generator"],
  ["Door seal torn", "Structural", "Entry door"],
  ["Pit pump not pumping", "Plumbing", "Pit pump"],
  ["Auger making noise", "Feed System", "Bin auger"],
  ["Controller reading the wrong temperature", "Electrical", "Room controller"],
  ["Cool cell pad dry", "Ventilation", "Cool cell"],
  ["Scale out of calibration", "Equipment", "Scale"],
  ["Outlet not working", "Electrical", "Outlet"],
];

// ---------------------------------------------------------------------------
// The seed
// ---------------------------------------------------------------------------

/**
 * Builds the whole demo state. Deterministic, and every date is relative to
 * `resetAt`, so "due in 6 days" and "2 days ago" always line up with the real
 * clock after a reset (D4). Reset on the morning of the demo.
 */
export const buildSeed = (resetAt: Date = new Date()): DemoState => {
  const rand = mulberry32(20261216);
  const now = resetAt.getTime();
  const at = (days: number): IsoDate => new Date(now + days * DAY).toISOString();
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];

  // ---- Sites --------------------------------------------------------------
  const sites: Site[] = SITE_DEFS.map(([name, siteType, division], i) => {
    const locations: SiteLocation[] = LOCATIONS_BY_TYPE[siteType].map(([locName, areas]) => ({
      name: locName,
      areas: areas.map((a) => ({
        name: a,
        auditsDueToday: rand() < 0.12 ? 1 : 0,
        auditsPastDue: rand() < 0.08 ? 1 : 0,
      })),
    }));
    const readingFor = (assetType: string, n: number) => {
      const value =
        assetType === "Water Meter" ? `${int(120, 980).toLocaleString("en-US")} gal`
        : assetType === "Propane Tank" ? `${int(22, 86)} %`
        : assetType === "Feed Bin" ? `${int(2, 14)} tons`
        : `${int(310, 1480)} hrs`;
      return { assetType, asset: `${assetType} ${n}`, reading: value, readAt: at(-int(0, 9)) };
    };
    const readings = ASSET_TYPES.flatMap((type) =>
      siteType === "Office" && type !== "Generator" ? [] : Array.from({ length: type === "Feed Bin" ? 2 : 1 }, (_, n) => readingFor(type, n + 1)),
    );
    return {
      id: `s${String(i + 1).padStart(2, "0")}`,
      name,
      division,
      siteType,
      maintenancePrimaryId: null,
      maintenanceBackupId: null,
      locations,
      readings,
    };
  });
  const siteByName = (name: string) => sites.find((s) => s.name === name)!;
  const office = siteByName("Main Office");

  // ---- People -------------------------------------------------------------
  const people: Person[] = [];
  const usedNames = new Set<string>();
  const usedUsernames = new Set<string>();

  const addPerson = (p: {
    id?: string; firstName: string; lastName: string; department: string; siteId: string; managerId: string | null;
    jobTitle: string; language?: Lang; role?: Role; sopPublisher?: boolean; hiredDaysAgo: number; source?: Person["source"];
  }): Person => {
    const role = p.role ?? "employee";
    let username = `${p.firstName[0]}${p.lastName}`.toLowerCase().replace(/[^a-z]/g, "");
    while (usedUsernames.has(username)) username += "2";
    usedUsernames.add(username);
    usedNames.add(`${p.firstName} ${p.lastName}`);
    const person: Person = {
      id: p.id ?? `p${String(people.length + 1).padStart(3, "0")}`,
      firstName: p.firstName,
      lastName: p.lastName,
      // `.example` is reserved and can never be a real address.
      email: `${p.firstName}.${p.lastName}`.toLowerCase().replace(/[^a-z.]/g, "") + "@passel.example",
      department: p.department,
      siteId: p.siteId,
      managerId: p.managerId,
      jobTitle: p.jobTitle,
      language: p.language ?? "en",
      role,
      sopPublisher: p.sopPublisher ?? false,
      status: "active",
      source: p.source ?? "paylocity",
      hireDate: at(-p.hiredDaysAgo - 3),
      startDate: at(-p.hiredDaysAgo),
      username,
      userRole: TODAY_USER_ROLES[role],
      activityFunction: ACTIVITY_FUNCTION_BY_DEPARTMENT[p.department],
      billingEntity: `${sites.find((s) => s.id === p.siteId)!.division} Division`,
    };
    people.push(person);
    return person;
  };

  const randomName = (): [string, string] => {
    for (;;) {
      const first = pick(FIRST_NAMES);
      const last = pick(LAST_NAMES);
      if (!usedNames.has(`${first} ${last}`)) return [first, last];
    }
  };

  // Leadership and the four personas, written by hand.
  const director = addPerson({ id: "p-director", firstName: "Lorraine", lastName: "Petrosky", department: "Administration", siteId: office.id, managerId: null, jobTitle: "Director of Operations", role: "manager", hiredDaysAgo: 2900 });
  addPerson({ id: PERSONA_IDS.admin, firstName: "Dana", lastName: "Whitfield", department: "Administration", siteId: office.id, managerId: director.id, jobTitle: "HR and Training Coordinator", role: "admin", hiredDaysAgo: 1650 });
  addPerson({ id: PERSONA_IDS.sopPublisher, firstName: "Owen", lastName: "Brandt", department: "Administration", siteId: office.id, managerId: director.id, jobTitle: "Safety and Compliance Lead", sopPublisher: true, hiredDaysAgo: 1220 });
  addPerson({ firstName: "Imogen", lastName: "Strand", department: "Administration", siteId: office.id, managerId: director.id, jobTitle: "Animal Welfare Coordinator", sopPublisher: true, hiredDaysAgo: 980 });
  const productionManagers: Record<string, Person> = {
    North: addPerson({ id: PERSONA_IDS.manager, firstName: "Curtis", lastName: "Hale", department: "Production", siteId: office.id, managerId: director.id, jobTitle: "Production Manager", role: "manager", hiredDaysAgo: 2100 }),
    Central: addPerson({ firstName: "Anita", lastName: "Broussard", department: "Production", siteId: office.id, managerId: director.id, jobTitle: "Production Manager", role: "manager", hiredDaysAgo: 1900 }),
    South: addPerson({ firstName: "Wendell", lastName: "Tran", department: "Production", siteId: office.id, managerId: director.id, jobTitle: "Production Manager", role: "manager", hiredDaysAgo: 1400 }),
  };

  // Each site: a manager and its staff.
  for (const site of sites) {
    const staffing = STAFF_BY_TYPE[site.siteType];
    const department = DEPARTMENT_BY_TYPE[site.siteType];
    let managerId = director.id;
    if (staffing.managerTitle) {
      const [first, last] = randomName();
      const siteManager = addPerson({
        firstName: first, lastName: last, department, siteId: site.id,
        managerId: department === "Production" ? productionManagers[site.division].id : director.id,
        jobTitle: staffing.managerTitle, role: "manager", hiredDaysAgo: int(500, 2600),
      });
      managerId = siteManager.id;
    }
    const count = int(staffing.count[0], staffing.count[1]);
    for (let n = 0; n < count; n++) {
      const [first, last] = randomName();
      const spanish = department === "Production" || department === "Feed Mill" || department === "Transportation" ? rand() < 0.34 : rand() < 0.05;
      addPerson({
        firstName: first, lastName: last, department, siteId: site.id, managerId,
        jobTitle: staffing.titles[n % staffing.titles.length],
        language: spanish ? "es" : "en",
        hiredDaysAgo: rand() < 0.07 ? int(8, 70) : int(120, 2800),
      });
    }
  }

  // The Employee persona: Spanish preference, at Sow Farm 2, inside the Manager persona's team.
  const sowFarm2 = siteByName("Sow Farm 2");
  const sowFarm2Manager = people.find((p) => p.siteId === sowFarm2.id && p.role === "manager")!;
  addPerson({ id: PERSONA_IDS.employee, firstName: "Marisol", lastName: "Vega", department: "Production", siteId: sowFarm2.id, managerId: sowFarm2Manager.id, jobTitle: "Animal Caretaker", language: "es", hiredDaysAgo: 410 });

  // Two people added by hand rather than through the import.
  const truckWash = siteByName("Truck Wash");
  const truckWashManager = people.find((p) => p.siteId === truckWash.id && p.role === "manager")!;
  addPerson({ firstName: "Bertrand", lastName: "Ostrowski", department: "Transportation", siteId: truckWash.id, managerId: truckWashManager.id, jobTitle: "Relief Driver", hiredDaysAgo: 95, source: "manual" });
  addPerson({ firstName: "Marguerite", lastName: "Solis", department: "Administration", siteId: office.id, managerId: director.id, jobTitle: "Contract Bookkeeper", hiredDaysAgo: 210, source: "manual" });

  const staffOf = (siteName: string) =>
    people.filter((p) => p.siteId === siteByName(siteName).id && p.role === "employee" && !Object.values(PERSONA_IDS).includes(p.id));

  // Seeded trouble: a transfer, a rehire, a new hire with no manager in the file, and terminations.
  const transfer = staffOf("Finisher 2")[0];
  const feedMill = siteByName("Feed Mill");
  const feedMillManager = people.find((p) => p.siteId === feedMill.id && p.role === "manager")!;
  const transferBefore = { siteId: transfer.siteId, department: transfer.department, jobTitle: transfer.jobTitle };
  Object.assign(transfer, {
    siteId: feedMill.id, department: "Feed Mill", jobTitle: "Mill Operator", managerId: feedMillManager.id,
    activityFunction: ACTIVITY_FUNCTION_BY_DEPARTMENT["Feed Mill"],
  });

  const rehire = staffOf("Nursery 2")[0];
  rehire.hireDate = at(-760);
  rehire.startDate = at(-2);
  rehire.rehiredDate = at(-2);

  const noManager = staffOf("Finisher 7")[0];
  noManager.managerId = null;
  noManager.hireDate = at(-5);
  noManager.startDate = at(-2);

  const terminated = [staffOf("Sow Farm 4")[0], staffOf("Finisher 5")[0], staffOf("Feed Mill")[1], staffOf("Nursery 4")[0]];
  terminated.forEach((p, i) => {
    p.status = "terminated";
    p.terminatedDate = at(i === 0 ? -2 : -int(20, 200));
  });

  // Notification directory: a maintenance primary and backup per site.
  const maintenance = people.filter((p) => p.department === "Maintenance" && p.status === "active");
  sites.forEach((site, i) => {
    site.maintenancePrimaryId = maintenance[i % maintenance.length].id;
    site.maintenanceBackupId = site.id === NO_BACKUP_SITE_ID ? null : maintenance[(i + 3) % maintenance.length].id;
  });

  // ---- Trainings ----------------------------------------------------------
  // Transcripts, in-video questions and end-test questions come from
  // trainingContent.ts (authored in Chat B for every seeded training).
  const trainings: Training[] = TRAINING_DEFS.map((d, i) => {
    const content = contentFor(d.id, d.seconds);
    return {
    id: d.id,
    title: d.title,
    description: d.description,
    category: d.category,
    subCategory: d.subCategory,
    video: { durationSeconds: d.seconds, sourceLanguage: "en", fileName: `${d.id.slice(2)}.mp4` },
    transcripts: content.transcripts,
    breakpoints: content.breakpoints,
    endTest: d.hasEndTest ? { passingPercent: 80, questions: content.testQuestions } : null,
    expirationDays: d.expirationDays,
    assignTo: d.assignTo,
    status: "published",
    createdById: i % 3 === 0 ? PERSONA_IDS.sopPublisher : PERSONA_IDS.admin,
    publishedAt: at(-d.publishedDaysAgo),
    };
  });
  const trainingById = new Map(trainings.map((t) => [t.id, t]));

  // ---- Assignments --------------------------------------------------------
  const assignments: Assignment[] = [];
  const addAssignment = (a: Partial<Assignment> & Pick<Assignment, "personId" | "trainingId" | "dueDate">): Assignment => {
    const full: Assignment = {
      id: `a${String(assignments.length + 1).padStart(4, "0")}`,
      assignedAt: at(-30),
      reason: "autoSpread",
      progress: "notStarted",
      superseded: false,
      furthestSecond: 0,
      readAt: null,
      inVideoAnswers: {},
      attempts: [],
      completedAt: null,
      certifiedUntil: null,
      ...a,
    };
    assignments.push(full);
    return full;
  };

  /** A completed record: optional failed first attempt, then a pass. */
  const completed = (personId: string, trainingId: string, completedDaysAgo: number, reason: Assignment["reason"] = "autoSpread") => {
    const t = trainingById.get(trainingId)!;
    // Scores are whole questions out of the test's own question count, so a
    // score on record always matches a results table (5 questions: 40 / 60,
    // then 80 / 100; 3 questions: 33 / 67, then 100).
    const n = t.endTest?.questions.length ?? 0;
    const failScore = (p: number) => Math.round((Math.max(0, Math.min(n - 1, Math.round((p / 100) * n))) / n) * 100);
    const passScore = (p: number) => Math.round(((p === 100 ? n : Math.max(Math.ceil(0.8 * n), n - 1)) / n) * 100);
    const attempts = t.endTest
      ? [
          ...(rand() < 0.15 ? [{ date: at(-completedDaysAgo - 1), score: failScore(pick([40, 60, 60])), passed: false }] : []),
          { date: at(-completedDaysAgo), score: passScore(pick([80, 80, 100, 100, 100])), passed: true },
        ]
      : [];
    return addAssignment({
      personId, trainingId, reason, progress: "completed",
      assignedAt: at(-completedDaysAgo - int(10, 40)),
      dueDate: at(-completedDaysAgo + int(3, 30)),
      furthestSecond: t.video.durationSeconds,
      readAt: at(-completedDaysAgo),
      attempts,
      completedAt: at(-completedDaysAgo),
      certifiedUntil: at(-completedDaysAgo + t.expirationDays),
    });
  };

  const personaIds = new Set(Object.values(PERSONA_IDS));
  const special = new Set([...personaIds, transfer.id, rehire.id, noManager.id]);

  for (const person of people) {
    if (special.has(person.id)) continue;
    const hiredDaysAgo = Math.round((now - new Date(person.startDate).getTime()) / DAY);
    const isNewHire = hiredDaysAgo < 90;
    for (const t of trainings) {
      if (!matchesAnyRule(person, t.assignTo)) continue;
      if (person.status === "terminated") {
        // History is kept for a terminated person; nothing stays open.
        if (rand() < 0.8) completed(person.id, t.id, int(40, Math.min(300, t.expirationDays - 5)));
        continue;
      }
      if (isNewHire) {
        // Onboarding: everything assigned is due within 90 days of the start date.
        const due = 90 - hiredDaysAgo;
        if (rand() < hiredDaysAgo / 110) completed(person.id, t.id, int(1, Math.max(1, hiredDaysAgo - 2)), "onboarding");
        else addAssignment({ personId: person.id, trainingId: t.id, reason: "onboarding", assignedAt: person.startDate, dueDate: at(due), progress: rand() < 0.25 ? "inProgress" : "notStarted", furthestSecond: 0 });
        continue;
      }
      const reason: Assignment["reason"] = hiredDaysAgo < 400 ? "onboarding" : rand() < 0.5 ? "expiration" : "autoSpread";
      const pastDueChance = person.siteId === WEAK_SITE_ID ? 0.46 : 0.135;
      const roll = rand();
      if (roll < pastDueChance) {
        addAssignment({ personId: person.id, trainingId: t.id, reason, assignedAt: at(-int(45, 90)), dueDate: at(-int(2, 38)), progress: rand() < 0.3 ? "inProgress" : "notStarted", furthestSecond: 0 });
      } else if (roll < pastDueChance + 0.62) {
        completed(person.id, t.id, int(3, Math.min(320, t.expirationDays - 12)), reason);
      } else {
        const inProgress = rand() < 0.35;
        addAssignment({
          personId: person.id, trainingId: t.id, reason, assignedAt: at(-int(5, 40)), dueDate: at(int(3, 75)),
          progress: inProgress ? "inProgress" : "notStarted",
          furthestSecond: inProgress ? int(10, t.video.durationSeconds - 15) : 0,
        });
      }
    }
  }

  // The Employee persona: one failed attempt on record, one past due, one waiting, three completed.
  const emp = PERSONA_IDS.employee;
  addAssignment({ personId: emp, trainingId: "t-biosecurity", reason: "expiration", assignedAt: at(-24), dueDate: at(6), progress: "inProgress", furthestSecond: trainingById.get("t-biosecurity")!.video.durationSeconds, readAt: at(-3), attempts: [{ date: at(-3), score: 60, passed: false }] });
  addAssignment({ personId: emp, trainingId: "t-fire", reason: "autoSpread", assignedAt: at(-34), dueDate: at(-4), progress: "notStarted" });
  addAssignment({ personId: emp, trainingId: "t-hazcom", reason: "autoSpread", assignedAt: at(-11), dueDate: at(19), progress: "notStarted" });
  addAssignment({ personId: emp, trainingId: "t-slips", reason: "autoSpread", assignedAt: at(-6), dueDate: at(47), progress: "notStarted" });
  completed(emp, "t-observe", 120, "onboarding");
  completed(emp, "t-handling", 96, "onboarding");
  completed(emp, "t-phishing", 41, "autoSpread");

  // The other three personas: mostly current, one thing coming up each.
  for (const id of [PERSONA_IDS.manager, PERSONA_IDS.admin, PERSONA_IDS.sopPublisher]) {
    const person = people.find((p) => p.id === id)!;
    const mine = trainings.filter((t) => matchesAnyRule(person, t.assignTo));
    mine.forEach((t, i) => {
      if (i === 0) addAssignment({ personId: id, trainingId: t.id, reason: "expiration", assignedAt: at(-12), dueDate: at(16 + i), progress: "notStarted" });
      else completed(id, t.id, Math.min(30 + i * 37, t.expirationDays - 20));
    });
  }

  // Transfer: production history stays on record; the new group's trainings arrive.
  for (const t of trainings) {
    const before = matchesAnyRule({ ...transfer, ...transferBefore, managerId: null }, t.assignTo);
    const after = matchesAnyRule(transfer, t.assignTo);
    if (before) completed(transfer.id, t.id, int(40, Math.min(200, t.expirationDays - 12)));
    else if (after) addAssignment({ personId: transfer.id, trainingId: t.id, reason: "transfer", assignedAt: at(-2), dueDate: at(28), progress: "notStarted" });
  }

  // Rehire: the old history is kept (superseded) and training starts over.
  for (const t of trainings) {
    if (!matchesAnyRule(rehire, t.assignTo)) continue;
    const old = completed(rehire.id, t.id, int(420, 700), "onboarding");
    old.superseded = true;
    old.closedReason = "rehired";
    addAssignment({ personId: rehire.id, trainingId: t.id, reason: "onboarding", assignedAt: at(-2), dueDate: at(88), progress: "notStarted" });
  }

  // New hire with no manager in the file: onboarding assignments, nobody to notify.
  for (const t of trainings) {
    if (matchesAnyRule(noManager, t.assignTo)) addAssignment({ personId: noManager.id, trainingId: t.id, reason: "onboarding", assignedAt: at(-2), dueDate: at(88), progress: "notStarted" });
  }

  // Seeded trouble inside the Manager persona's team: a past due safety training
  // and a certification that expires this week.
  const sowFarm1Staff = staffOf("Sow Farm 1");
  const lateSafety = assignments.find((a) => a.personId === sowFarm1Staff[0].id && a.trainingId === "t-hazcom" && !a.superseded);
  if (lateSafety) Object.assign(lateSafety, { progress: "notStarted", dueDate: at(-9), assignedAt: at(-50), completedAt: null, certifiedUntil: null, attempts: [], furthestSecond: 0, readAt: null });
  const expiring = assignments.find((a) => a.personId === sowFarm2Manager.id && a.trainingId === "t-biosecurity" && !a.superseded);
  if (expiring) Object.assign(expiring, { progress: "completed", completedAt: at(-86), certifiedUntil: at(4), dueDate: at(-80), attempts: [{ date: at(-86), score: 100, passed: true }], furthestSecond: 78, readAt: at(-86) });

  // Today's "Mark As Read" with a Trainer: the three most recent reads of a
  // no-test safety item in the Manager persona's reporting line named them as
  // Trainer and still wait for an Approve or Deny (Chat D).
  const managersDirect = new Set(people.filter((p) => p.managerId === PERSONA_IDS.manager && p.status === "active").map((p) => p.id));
  const inManagersLine = new Set(people.filter((p) => p.status === "active" && (managersDirect.has(p.id) || (p.managerId !== null && managersDirect.has(p.managerId)))).map((p) => p.id));
  assignments
    .filter((a) => inManagersLine.has(a.personId) && a.trainingId === "t-slips" && !a.superseded && a.progress === "completed" && a.readAt)
    .sort((x, y) => (y.readAt ?? "").localeCompare(x.readAt ?? "") || x.id.localeCompare(y.id))
    .slice(0, 3)
    .forEach((a) => {
      a.readTrainerId = PERSONA_IDS.manager;
    });

  // ---- In-person sessions -------------------------------------------------
  const inPersonSessions: InPersonSession[] = [
    { id: "ips-1", title: "Spring Barn Safety Walk-Through", category: "Safety", date: at(-36), materials: ["barn-safety-walk-through.pptx"], recordedById: sowFarm2Manager.id, attendeeIds: staffOf("Sow Farm 2").slice(0, 4).map((p) => p.id) },
    { id: "ips-2", title: "Loading Crew Refresher", category: "Animal Care", date: at(-12), materials: ["loading-crew-refresher.pdf", "sign-in-sheet.pdf"], recordedById: PERSONA_IDS.manager, attendeeIds: staffOf("Finisher 1").slice(0, 3).map((p) => p.id) },
  ];

  // ---- SOPs and sign-offs -------------------------------------------------
  const sop = PERSONA_IDS.sopPublisher;
  const loc = (...names: string[]): GroupRule => ({ field: "location", values: names.map((n) => siteByName(n).id) });
  const sops: Sop[] = [
    {
      id: "sop-barn-entry", title: "Barn Entry and Exit Procedure", kind: "SOP", category: "Biosecurity", audience: [loc("Sow Farm 1", "Sow Farm 2")],
      versions: [
        { number: 1, publishedAt: at(-410), publisherId: sop, fileType: "docx", changeSummary: { en: "First published version.", es: "Primera versión publicada." } },
        { number: 2, publishedAt: at(-150), publisherId: sop, fileType: "docx", changeSummary: { en: "Added the boot wash step at the supply room door.", es: "Se agregó el lavado de botas en la puerta del cuarto de suministros." } },
        { number: 3, publishedAt: at(-2), publisherId: sop, fileType: "docx", changeSummary: { en: "Phones and personal items now go through the pass-through box before the shower.", es: "Los teléfonos y artículos personales ahora pasan por la caja de transferencia antes de la ducha." } },
      ],
    },
    {
      id: "sop-mortality", title: "Mortality Handling and Disposal", kind: "SOP", category: "Animal Care", audience: [dept("Production")],
      versions: [
        { number: 1, publishedAt: at(-520), publisherId: sop, fileType: "docx", changeSummary: { en: "First published version.", es: "Primera versión publicada." } },
        { number: 2, publishedAt: at(-190), publisherId: sop, fileType: "docx", changeSummary: { en: "Updated the daily record sheet.", es: "Se actualizó la hoja de registro diario." } },
      ],
    },
    {
      id: "sop-feed-receiving", title: "Feed Delivery Receiving", kind: "SOP", category: "Feed Mill", audience: [dept("Feed Mill")],
      versions: [{ number: 1, publishedAt: at(-300), publisherId: sop, fileType: "pptx", changeSummary: { en: "First published version.", es: "Primera versión publicada." } }],
    },
    {
      id: "sop-ventilation", title: "Emergency Ventilation Failure Response", kind: "SOP", category: "Safety", audience: [dept("Production", "Maintenance")],
      versions: [
        { number: 1, publishedAt: at(-460), publisherId: sop, fileType: "docx", changeSummary: { en: "First published version.", es: "Primera versión publicada." } },
        { number: 2, publishedAt: at(-75), publisherId: sop, fileType: "pdf", changeSummary: { en: "New call order: farm manager first, then the maintenance primary for the site.", es: "Nuevo orden de llamadas: primero el gerente de la granja, luego el responsable de mantenimiento del sitio." } },
      ],
    },
    {
      id: "sop-sharps", title: "Needle and Sharps Handling", kind: "SOP", category: "Safety", audience: [dept("Production")],
      versions: [{ number: 1, publishedAt: at(-240), publisherId: sop, fileType: "docx", changeSummary: { en: "First published version.", es: "Primera versión publicada." } }],
    },
    {
      id: "sds-disinfectant", title: "Disinfectant Concentrate", kind: "SDS", category: "Chemical Safety", audience: [],
      versions: [
        { number: 1, publishedAt: at(-600), publisherId: sop, fileType: "pdf", changeSummary: { en: "Supplier sheet.", es: "Hoja del proveedor." } },
        { number: 2, publishedAt: at(-90), publisherId: sop, fileType: "pdf", changeSummary: { en: "Supplier revision.", es: "Revisión del proveedor." } },
      ],
    },
    {
      id: "sds-rodenticide", title: "Rodenticide Bait Blocks", kind: "SDS", category: "Chemical Safety", audience: [],
      versions: [{ number: 1, publishedAt: at(-330), publisherId: sop, fileType: "pdf", changeSummary: { en: "Supplier sheet.", es: "Hoja del proveedor." } }],
    },
    {
      id: "sds-diesel", title: "Diesel Fuel", kind: "SDS", category: "Chemical Safety", audience: [],
      versions: [{ number: 1, publishedAt: at(-700), publisherId: sop, fileType: "pdf", changeSummary: { en: "Supplier sheet.", es: "Hoja del proveedor." } }],
    },
  ];

  const signOffs: SignOff[] = [];
  const active = people.filter((p) => p.status === "active");
  for (const s of sops) {
    const audience = active.filter((p) => matchesAnyRule(p, s.audience));
    const current = s.versions[s.versions.length - 1];
    for (const v of s.versions) {
      const publishedDaysAgo = Math.round((now - new Date(v.publishedAt).getTime()) / DAY);
      for (const p of audience) {
        if (new Date(p.startDate).getTime() > new Date(v.publishedAt).getTime() + 30 * DAY) continue;
        if (s.id === "sop-barn-entry" && v === current) continue; // handled below
        if (v === current && rand() < 0.04) continue;
        signOffs.push({ sopId: s.id, version: v.number, personId: p.id, signedAt: at(-Math.max(0, publishedDaysAgo - int(1, 12))) });
      }
    }
  }
  // Seeded trouble: version 3 went out two days ago and three people have yet to sign.
  {
    const s = sops[0];
    const audience = active.filter((p) => matchesAnyRule(p, s.audience));
    const unsigned = new Set([emp, ...audience.filter((p) => p.id !== emp && p.role === "employee").slice(0, 2).map((p) => p.id)]);
    for (const p of audience) {
      if (!unsigned.has(p.id)) signOffs.push({ sopId: s.id, version: 3, personId: p.id, signedAt: at(-rand() * 1.8) });
    }
  }

  // ---- Work orders --------------------------------------------------------
  const workOrders: WorkOrder[] = [];
  const woSites = [
    ...sites.filter((s) => s.siteType !== "Office"),
    siteByName("Sow Farm 2"), siteByName("Sow Farm 2"), siteByName("Sow Farm 2"), siteByName("Sow Farm 2"), siteByName("Sow Farm 2"),
    siteByName("Sow Farm 1"), siteByName("Feed Mill"), siteByName("Feed Mill"),
  ];
  const WO_COUNT = 60;
  const ages = Array.from({ length: WO_COUNT }, () => 90 * Math.pow(rand(), 1.7)).sort((a, b) => b - a);
  ages.forEach((age, i) => {
    const site = i === 7 ? sites.find((s) => s.id === NO_BACKUP_SITE_ID)! : pick(woSites);
    const location = pick(site.locations);
    const [issue, repairType, asset] = pick(ISSUES);
    const emergency = rand() < 0.1;
    // A third are completed (and so archived); the oldest ones mostly are.
    const done = age > 26 ? rand() < 0.78 : age > 5 && rand() < 0.12;
    const pending = !done && age < 12 && rand() < 0.5;
    const status = done ? COMPLETED_STATUS : pending ? "Pending" : "Open";
    const assignee = pending ? null : rand() < 0.8 ? site.maintenancePrimaryId : site.maintenanceBackupId ?? site.maintenancePrimaryId;
    const created = -age;
    const deadline = created + (emergency ? int(1, 2) : int(10, 30));
    const completedAt = done ? Math.min(-0.2, created + int(1, 12)) : null;
    const history: WorkOrder["statusHistory"] = [{ status: "Pending", at: at(created), byId: null, comments: "Work order created." }];
    if (!pending) history.push({ status: "Open", at: at(created + rand() * 1.5), byId: assignee, comments: "Assigned and scheduled." });
    if (done) history.push({ status: COMPLETED_STATUS, at: at(completedAt!), byId: assignee, comments: "Repaired and tested." });
    workOrders.push({
      id: `wo${String(i + 1).padStart(3, "0")}`,
      number: String(20418 + i),
      siteId: site.id,
      location: location.name,
      area: pick(location.areas).name,
      asset,
      issue,
      woType: rand() < 0.75 ? WO_TYPES[0] : pick(WO_TYPES),
      repairType: REPAIR_TYPES.includes(repairType as (typeof REPAIR_TYPES)[number]) ? repairType : REPAIR_TYPES[0],
      priority: emergency ? "Emergency" : "Deadline",
      status,
      createdAt: at(created),
      deadlineDate: at(deadline),
      estimatedCompletionDate: status === "Open" ? at(Math.max(deadline - 2, 1 + rand() * 6)) : done ? at(completedAt!) : null,
      assignedToId: assignee,
      lastUpdated: history[history.length - 1].at,
      statusHistory: history,
      archivedAt: done ? at(completedAt!) : null,
      fromAudit: rand() < 0.08,
      // Filled in below, without drawing from `rand`, so the counts above stay as they were.
      requestedById: null,
      approval: { state: "approved", byId: null, at: null },
    });
  });
  // Seeded trouble: an aging open work order at the site with no maintenance backup.
  {
    const aging = workOrders.find((w) => w.siteId === NO_BACKUP_SITE_ID)!;
    const site = sites.find((s) => s.id === NO_BACKUP_SITE_ID)!;
    Object.assign(aging, {
      status: "Open", priority: "Deadline", createdAt: at(-16), deadlineDate: at(-3), estimatedCompletionDate: at(2),
      assignedToId: site.maintenancePrimaryId, archivedAt: null, lastUpdated: at(-11),
      issue: "Ventilation fan not running", repairType: "Ventilation", asset: "Fan 3",
      statusHistory: [
        { status: "Pending", at: at(-16), byId: null, comments: "Work order created." },
        { status: "Open", at: at(-15), byId: site.maintenancePrimaryId, comments: "Motor ordered." },
        { status: "Open", at: at(-11), byId: site.maintenancePrimaryId, comments: "Waiting on the part." },
      ],
    });
  }

  // Review / approval (Chat E). Every work order was requested by its site's
  // manager and approved by the site's maintenance primary shortly after; the
  // three newest Pending ones are still awaiting approval, and one was sent back.
  const HOUR = DAY / 24;
  for (const wo of workOrders) {
    const site = sites.find((s) => s.id === wo.siteId)!;
    const siteManager = people.find((p) => p.siteId === site.id && p.role === "manager" && p.status === "active");
    wo.requestedById = siteManager?.id ?? director.id;
    wo.approval = { state: "approved", byId: site.maintenancePrimaryId, at: new Date(new Date(wo.createdAt).getTime() + 3 * HOUR).toISOString() };
  }
  const pendingNewestFirst = workOrders.filter((w) => w.status === "Pending").reverse();
  pendingNewestFirst.slice(0, 3).forEach((wo) => {
    wo.approval = { state: "awaiting", byId: null, at: null };
  });
  if (pendingNewestFirst[3]) {
    const wo = pendingNewestFirst[3];
    const site = sites.find((s) => s.id === wo.siteId)!;
    wo.approval = {
      state: "sentBack", byId: site.maintenancePrimaryId, at: new Date(new Date(wo.createdAt).getTime() + 5 * HOUR).toISOString(),
      note: "Which room and which unit? Please add the asset number before I schedule this.",
    };
  }

  // ---- Alerts -------------------------------------------------------------
  const alerts: Alert[] = [];
  const addAlert = (a: Omit<Alert, "id">) => alerts.push({ id: `al${String(alerts.length + 1).padStart(3, "0")}`, ...a });
  for (const wo of workOrders) {
    const age = (now - new Date(wo.createdAt).getTime()) / DAY;
    const site = sites.find((s) => s.id === wo.siteId)!;
    if (wo.archivedAt || age > 21) continue;
    const awaiting = wo.approval.state === "awaiting";
    if (awaiting && site.maintenancePrimaryId) {
      addAlert({ kind: "workOrderApproval", recipientId: site.maintenancePrimaryId, channels: ["email", "text", "push"], createdAt: wo.createdAt, acknowledgedAt: null, workOrderId: wo.id });
    }
    for (const recipientId of [site.maintenancePrimaryId, site.maintenanceBackupId]) {
      if (!recipientId) continue;
      // Drawn for every work order, awaiting approval or not, so later seeded figures do not move.
      const acknowledgedAt = rand() < 0.5 ? at(-age + 0.5) : null;
      if (!awaiting) addAlert({ kind: "workOrderNew", recipientId, channels: ["email"], createdAt: wo.createdAt, acknowledgedAt, workOrderId: wo.id });
    }
  }
  const openOrders = workOrders.filter((w) => !w.archivedAt && w.approval.state === "approved");
  // The Admin and Manager personas each have a few unacknowledged work order alerts.
  openOrders.slice(-4).forEach((wo) => addAlert({ kind: "workOrderUpdated", recipientId: PERSONA_IDS.admin, channels: ["email"], createdAt: wo.lastUpdated, acknowledgedAt: null, workOrderId: wo.id }));
  openOrders.filter((w) => sites.find((s) => s.id === w.siteId)!.division === "North").slice(-2).forEach((wo) => addAlert({ kind: "workOrderNew", recipientId: PERSONA_IDS.manager, channels: ["email"], createdAt: wo.createdAt, acknowledgedAt: null, workOrderId: wo.id }));
  addAlert({ kind: "workOrderAging", recipientId: sites.find((s) => s.id === NO_BACKUP_SITE_ID)!.maintenancePrimaryId!, channels: ["email"], createdAt: at(-1), acknowledgedAt: null, workOrderId: workOrders.find((w) => w.siteId === NO_BACKUP_SITE_ID)!.id });

  // ---- Weekly import runs -------------------------------------------------
  const importRuns: ImportRun[] = [
    {
      id: "imp-4", date: at(-2),
      counts: { added: 3, changed: 5, terminated: 1, rehired: 1, transferred: 1 },
      changes: [
        {
          personId: transfer.id, type: "transferred",
          detail: l(
            `${sites.find((s) => s.id === transferBefore.siteId)!.name}, ${transferBefore.jobTitle} → Feed Mill, Mill Operator`,
            `${sites.find((s) => s.id === transferBefore.siteId)!.name}, ${JOB_TITLE_ES[transferBefore.jobTitle] ?? transferBefore.jobTitle} → Feed Mill, ${JOB_TITLE_ES["Mill Operator"]}`,
          ),
        },
        { personId: rehire.id, type: "rehired", detail: l("Rehired. Training starts over; earlier history is kept.", "Reingreso. La capacitación comienza de nuevo; se conserva el historial anterior.") },
        { personId: terminated[0].id, type: "terminated", detail: l("Deactivated. Training history is kept.", "Desactivado. Se conserva el historial de capacitación.") },
        { personId: noManager.id, type: "added", detail: l("New hire. Onboarding trainings assigned, due within 90 days.", "Nuevo ingreso. Capacitaciones de incorporación asignadas, con vencimiento en 90 días.") },
      ],
      warnings: [{
        personId: noManager.id,
        message: l(
          "No manager in the file for this person. Manager notices cannot be sent until the next import.",
          "El archivo no indica un gerente para esta persona. Los avisos al gerente no se pueden enviar hasta la próxima importación.",
        ),
      }],
    },
    { id: "imp-3", date: at(-9), counts: { added: 2, changed: 3, terminated: 0, rehired: 0, transferred: 0 }, changes: [], warnings: [] },
    { id: "imp-2", date: at(-16), counts: { added: 1, changed: 6, terminated: 2, rehired: 0, transferred: 1 }, changes: [], warnings: [] },
    { id: "imp-1", date: at(-23), counts: { added: 4, changed: 2, terminated: 0, rehired: 0, transferred: 0 }, changes: [], warnings: [] },
  ];

  // ---- People history (Chat D) ---------------------------------------------
  // The changes already in the data, as the People screen's history shows them.
  const lastRun = importRuns[0];
  const personEvents: PersonEvent[] = [];
  const addEvent = (e: Omit<PersonEvent, "id">) => personEvents.push({ id: `pe${String(personEvents.length + 1).padStart(3, "0")}`, ...e });
  for (const change of lastRun.changes) {
    addEvent({ personId: change.personId, type: change.type === "changed" ? "changed" : change.type, at: lastRun.date, source: "paylocity", byId: null, detail: change.detail });
  }
  terminated.slice(1).forEach((p) =>
    addEvent({ personId: p.id, type: "terminated", at: p.terminatedDate!, source: "paylocity", byId: null, detail: l("Deactivated. Training history is kept.", "Desactivado. Se conserva el historial de capacitación.") }),
  );
  people
    .filter((p) => p.source === "manual")
    .forEach((p) =>
      addEvent({ personId: p.id, type: "added", at: p.startDate, source: "manual", byId: PERSONA_IDS.admin, detail: l("Added by hand: not in the Paylocity file.", "Alta manual: no está en el archivo de Paylocity.") }),
    );

  // ---- Audit summaries (dashboard tile only) -------------------------------
  const auditSummaries: AuditSummary[] = [];
  for (const site of sites) {
    if (site.siteType === "Office") continue;
    for (let m = 5; m >= 0; m--) {
      const d = new Date(resetAt.getFullYear(), resetAt.getMonth() - m, 1);
      const base = site.id === WEAK_SITE_ID ? 74 : 88;
      auditSummaries.push({
        siteId: site.id,
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        score: Math.min(100, base + int(-4, 9)),
      });
    }
  }

  const seeded: DemoState = {
    version: DEMO_STATE_VERSION,
    resetAt: resetAt.toISOString(),
    sites,
    people,
    trainings,
    assignments,
    inPersonSessions,
    personEvents,
    sops,
    signOffs,
    workOrders,
    alerts,
    importRuns,
    auditSummaries,
    settings: { agingDays: 7, downtimeNights: 1, onboardingDays: 90, spreadCadence: "month" },
  };
  // Auto-spread (Chat D): the seeded due dates already follow the monthly
  // cadence, so the Schedule screen opens on a calendar that matches the
  // records. Only open, not-yet-due dates move; nothing changes status.
  return applySpread(seeded, "month", now);
};
