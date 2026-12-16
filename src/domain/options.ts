/**
 * Option lists used by the seed and by forms.
 *
 * Real vocabulary where the request or the current app names it. Lists that
 * live in Passel's database (and so are not visible in the code) are
 * placeholders, each marked `// TBC: real option list` and tracked in the
 * project doc `context/real-options.md`. Swap them when Passel confirms.
 */

/** Real: the Site Dashboard's own column names. Which one means "completed" is plan Question 19. */
// TBC: real option list (work order statuses live in the database)
export const WORK_ORDER_STATUSES = ["Pending", "Open", "Completed"] as const;
/** The status that archives a work order (D14, plan Question 19). */
export const COMPLETED_STATUS = "Completed";

/** Real: the Add work order form offers exactly these two priorities. */
export const WORK_ORDER_PRIORITIES = ["Emergency", "Deadline"] as const;

/** Real: read from the live Site Dashboard's "Work Order $ Totals" panel (call recording, 2026-12-11). */
export const WO_TYPES = ["Maintenance", "Part Orders", "Human Resource", "Corrective Action", "Administration"] as const;

// TBC: real option list
export const REPAIR_TYPES = [
  "Electrical",
  "Plumbing",
  "Ventilation",
  "Feed System",
  "Structural",
  "Equipment",
] as const;

/** IT, Safety and Mill are named in the request; the rest are placeholders. */
// TBC: real option list (training categories)
export const TRAINING_CATEGORIES = ["Safety", "IT", "Mill", "Animal Care", "Biosecurity"] as const;

// TBC: real option list (document categories)
export const SOP_CATEGORIES = ["Biosecurity", "Animal Care", "Feed Mill", "Safety", "Chemical Safety"] as const;

/** The four grouping fields are real (request: Department, Location, Manager, Job Title). The values are invented. */
// TBC: real option list (departments come from the Paylocity file)
export const DEPARTMENTS = [
  "Production",
  "Feed Mill",
  "Transportation",
  "Maintenance",
  "Administration",
] as const;

// TBC: real option list
export const DIVISIONS = ["North", "Central", "South"] as const;

// TBC: real option list
export const SITE_TYPES = [
  "Sow Farm",
  "Nursery",
  "Finisher",
  "Gilt Developer",
  "Feed Mill",
  "Truck Wash",
  "Shop",
  "Office",
] as const;

/**
 * Today-side role names. Real: the four names seen on the live Take Test page
 * (call recording, 2026-12-11). Whether more exist is still to confirm.
 */
export const TODAY_ROLE_NAMES = ["Supervisor", "Support", "Manager", "Employee"] as const;

/** Which of today's roles each prototype role is shown as (the mapping is the prototype's own). */
// TBC: real option list (which real role an HR / training administrator holds)
export const TODAY_USER_ROLES = {
  employee: "Employee",
  manager: "Manager",
  admin: "Supervisor",
} as const;

/**
 * Today-side "Activity Function": the job-function grouping. The first three
 * are real (seen on the live Take Test page, 2026-12-11); Passel has others,
 * and the last two are placeholders until the list is confirmed.
 */
// TBC: real option list (the rest of the Activity Functions)
export const ACTIVITY_FUNCTIONS = [
  "Corp Admin",
  "Mill General",
  "Livestock Driver",
  "Animal Care",
  "Maintenance",
] as const;

/** Which Activity Function a department's people carry on the Today side (the mapping is the prototype's own). */
export const ACTIVITY_FUNCTION_BY_DEPARTMENT: Record<string, string> = {
  Production: "Animal Care",
  "Feed Mill": "Mill General",
  Transportation: "Livestock Driver",
  Maintenance: "Maintenance",
  Administration: "Corp Admin",
};

/** Training / document sub-categories (Today's "Sub-Category" dropdowns). */
// TBC: real option list (sub-categories live in the database)
export const TRAINING_SUB_CATEGORIES = [
  "General",
  "Equipment",
  "Chemicals",
  "Emergency",
  "Security",
  "Confined Space",
  "Housekeeping",
  "Daily Care",
  "Handling",
  "Barn Entry",
  "Transport",
] as const;

/** Today-side asset types for "Current Site Readings". */
// TBC: real option list
export const ASSET_TYPES = ["Water Meter", "Propane Tank", "Feed Bin", "Generator"] as const;

/**
 * Spanish labels for job titles, for the Modernized view in Spanish. The data
 * keeps the English title (it is what the Paylocity file would carry).
 */
// TBC: real option list (job titles come from the Paylocity file)
export const JOB_TITLE_ES: Record<string, string> = {
  "Director of Operations": "Director(a) de Operaciones",
  "HR and Training Coordinator": "Coordinador(a) de RR. HH. y Capacitación",
  "Safety and Compliance Lead": "Líder de seguridad y cumplimiento",
  "Animal Welfare Coordinator": "Coordinador(a) de bienestar animal",
  "Production Manager": "Gerente de producción",
  "Farm Manager": "Encargado(a) de granja",
  "Feed Mill Manager": "Gerente de la planta de alimento",
  "Transportation Manager": "Gerente de transporte",
  "Maintenance Manager": "Gerente de mantenimiento",
  "Animal Caretaker": "Cuidador(a) de animales",
  "Farrowing Technician": "Técnico(a) de maternidad",
  "Herd Technician": "Técnico(a) de hato",
  "Mill Operator": "Operador(a) de planta",
  "Feed Truck Driver": "Conductor(a) de camión de alimento",
  "Wash Technician": "Técnico(a) de lavado",
  "Livestock Driver": "Conductor(a) de transporte de animales",
  "Maintenance Technician": "Técnico(a) de mantenimiento",
  "Accounting Specialist": "Especialista en contabilidad",
  "Payroll Specialist": "Especialista en nómina",
  "IT Support Specialist": "Especialista en soporte informático",
  "Office Assistant": "Asistente de oficina",
  "Relief Driver": "Conductor(a) suplente",
  "Contract Bookkeeper": "Contador(a) por contrato",
};

/** Audits. "Monthly" was seen on the live Audit list (2026-12-11); the rest are placeholders. */
// TBC: real option list (audit frequencies live in the database)
export const AUDIT_FREQUENCIES = ["Weekly", "Monthly", "Quarterly", "Annual"] as const;
/** Days between target dates for each frequency (the prototype's own reading). */
export const AUDIT_FREQUENCY_DAYS: Record<string, number> = { Weekly: 7, Monthly: 30, Quarterly: 91, Annual: 365 };

/** Real: the three values of today's Int/Ext Filter. */
export const AUDIT_INT_EXT = ["Internal", "External", "Internal/External"] as const;

/** Chris named protocol, safety and biosecurity audits on the 12/11 call; the stored category names are not known. */
// TBC: real option list (audit categories)
export const AUDIT_CATEGORIES = ["Protocol", "Safety", "Biosecurity"] as const;
