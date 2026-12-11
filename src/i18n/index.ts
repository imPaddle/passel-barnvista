import { useCallback } from "react";
import { JOB_TITLE_ES, useSession, type Lang } from "@/domain";
import { useViewState } from "@/demo/viewState";

/**
 * English / Spanish copy for the Modernized view (D10, widened 2026-12-11):
 * **every Modernized screen is translated, for every role.** A screen ships
 * with all of its text in `STRINGS` in both languages; no English is left
 * baked into a component. Names stay as they are (people, sites, SOP document
 * titles), and so does the demo bar, which is the presenter's own tool.
 *
 * The Today view is always English, as the current application is.
 *
 * Spanish copy is written for the prototype and is flagged for a native
 * speaker's review before the demo (plan doc > Open decisions).
 */
type Entry = { en: string; es: string };

const STRINGS = {
  // Navigation
  "nav.home": { en: "Home", es: "Inicio" },
  "nav.myTraining": { en: "My training", es: "Mi capacitación" },
  "nav.sops": { en: "SOPs", es: "Procedimientos" },
  "nav.publishSop": { en: "Publish an SOP", es: "Publicar un procedimiento" },
  "nav.myTeam": { en: "My team", es: "Mi equipo" },
  "nav.inPerson": { en: "In-person training", es: "Capacitación presencial" },
  "nav.workOrders": { en: "Work orders", es: "Órdenes de trabajo" },
  "nav.people": { en: "People", es: "Personal" },
  "nav.schedule": { en: "Schedule", es: "Calendario" },
  "nav.createTraining": { en: "Create a training", es: "Crear una capacitación" },
  "nav.alerts": { en: "Alerts", es: "Alertas" },
  "nav.dashboards": { en: "Dashboards", es: "Tableros" },
  "nav.more": { en: "More", es: "Más" },
  "screen.takeTraining": { en: "Take a training", es: "Tomar una capacitación" },

  // Shell
  "shell.for": { en: "for Passel Farms", es: "para Passel Farms" },
  "shell.signOut": { en: "Sign out", es: "Cerrar sesión" },
  "shell.language": { en: "Language", es: "Idioma" },
  "shell.account": { en: "Account", es: "Cuenta" },
  "shell.mainNav": { en: "Main navigation", es: "Navegación principal" },
  "shell.moreTitle": { en: "More", es: "Más" },
  "lang.en": { en: "English", es: "Inglés" },
  "lang.es": { en: "Spanish", es: "Español" },

  // Roles and personas
  "role.employee": { en: "Employee", es: "Empleado" },
  "role.manager": { en: "Manager", es: "Gerente" },
  "role.admin": { en: "Admin", es: "Administrador" },
  "role.sopPublisher": { en: "SOP publisher", es: "Publicador de procedimientos" },
  "persona.employee": { en: "Employee", es: "Empleado" },
  "persona.employee.note": { en: "Takes trainings and signs SOPs. Spanish preference.", es: "Toma capacitaciones y firma procedimientos. Prefiere español." },
  "persona.manager": { en: "Manager", es: "Gerente" },
  "persona.manager.note": { en: "Sees direct and indirect reports.", es: "Ve a sus subordinados directos e indirectos." },
  "persona.admin": { en: "Admin", es: "Administrador" },
  "persona.admin.note": { en: "Sees everything; manages people, schedules and alerts.", es: "Ve todo; administra personal, calendarios y alertas." },
  "persona.sopPublisher": { en: "SOP publisher", es: "Publicador de procedimientos" },
  "persona.sopPublisher.note": { en: "An employee designated to publish SOP updates.", es: "Un empleado designado para publicar procedimientos." },

  // Sign-in (Modernized)
  "signin.title": { en: "Sign in to BarnVista", es: "Inicie sesión en BarnVista" },
  "signin.subtitle": { en: "Training, SOP sign-off and work orders for Passel Farms.", es: "Capacitación, firma de procedimientos y órdenes de trabajo para Passel Farms." },
  "signin.demo": { en: "Demo sign-in", es: "Inicio de sesión de demostración" },
  "signin.demoNote": { en: "Pick an account. No password is needed in the prototype; the real application would use Passel's sign-in.", es: "Elija una cuenta. El prototipo no pide contraseña; la aplicación real usaría el inicio de sesión de Passel." },
  "signin.fiction": { en: "All people, sites, records and numbers shown are invented.", es: "Todas las personas, sitios, registros y cifras son inventados." },
  "signin.signInAs": { en: "Sign in as", es: "Entrar como" },

  // Home (employee): fully translated
  "home.greeting.morning": { en: "Good morning", es: "Buenos días" },
  "home.greeting.afternoon": { en: "Good afternoon", es: "Buenas tardes" },
  "home.greeting.evening": { en: "Good evening", es: "Buenas noches" },
  "home.tab.mine": { en: "My training", es: "Mi capacitación" },
  "home.tab.team": { en: "My team", es: "Mi equipo" },
  "home.tab.company": { en: "Company", es: "Empresa" },
  "home.dueNext": { en: "Due next", es: "Próxima a vencer" },
  "home.nothingDue.title": { en: "You are all caught up", es: "Está al día" },
  "home.nothingDue": { en: "Nothing is due right now. New trainings will show here when they are assigned.", es: "No tiene nada pendiente. Las nuevas capacitaciones aparecerán aquí cuando se le asignen." },
  "home.start": { en: "Start", es: "Comenzar" },
  "home.resume": { en: "Resume", es: "Continuar" },
  "home.retake": { en: "Retake the test", es: "Repetir el examen" },
  "home.lastAttempt": { en: "Last attempt: {score}%. Passing is {passing}%.", es: "Último intento: {score} %. Se aprueba con {passing} %." },
  "home.progress": { en: "My progress", es: "Mi progreso" },
  "home.progress.count": { en: "{done} of {total} completed", es: "{done} de {total} completadas" },
  "home.progress.none": { en: "No trainings are assigned to you yet.", es: "Todavía no tiene capacitaciones asignadas." },
  "home.pastDue": { en: "Past due", es: "Vencidas" },
  "home.pastDue.none": { en: "Nothing is past due.", es: "No tiene nada vencido." },
  "home.upNext": { en: "Coming up", es: "Próximamente" },
  "home.upNext.none": { en: "Nothing else is scheduled.", es: "No hay nada más programado." },
  "home.sops": { en: "SOPs to sign", es: "Procedimientos por firmar" },
  "home.sops.none": { en: "No SOPs are waiting for your sign-off.", es: "No tiene procedimientos pendientes de firma." },
  "home.sops.version": { en: "Version {n} · updated {date}", es: "Versión {n} · actualizada el {date}" },
  "home.review": { en: "Review and sign", es: "Revisar y firmar" },
  "home.seeAll": { en: "See all my training", es: "Ver toda mi capacitación" },
  "home.certifiedUntil": { en: "Certified until {date}", es: "Certificación vigente hasta el {date}" },
  "home.publish.title": { en: "Publish an SOP update", es: "Publicar una actualización" },
  "home.publish.body": { en: "You are a designated SOP publisher. Publishing a new version sends a sign-off task to the affected employees.", es: "Usted es un publicador designado. Al publicar una versión nueva se envía una tarea de firma a los empleados afectados." },

  // Common
  "common.simulated": { en: "Simulated", es: "Simulado" },
  "common.prototype": { en: "Prototype", es: "Prototipo" },
  "common.openDashboards": { en: "Open dashboards", es: "Abrir tableros" },
  "common.none": { en: "None", es: "Ninguna" },
  "common.days.one": { en: "1 day", es: "1 día" },
  "common.days.many": { en: "{n} days", es: "{n} días" },
  "home.viewSwitch": { en: "Home view", es: "Vista de inicio" },

  // Home, My team (manager)
  "team.compliance": { en: "Team compliance", es: "Cumplimiento del equipo" },
  "team.compliance.helper": { en: "{current} of {total} assigned trainings are current", es: "{current} de {total} capacitaciones asignadas están al día" },
  "team.people": { en: "People", es: "Personas" },
  "team.people.helper": { en: "{direct} direct · {indirect} indirect reports", es: "{direct} directos · {indirect} indirectos" },
  "team.pastDue": { en: "Past due", es: "Vencidas" },
  "team.pastDue.helper.one": { en: "1 person with a training past due", es: "1 persona con una capacitación vencida" },
  "team.pastDue.helper.many": { en: "{n} people with a training past due", es: "{n} personas con una capacitación vencida" },
  "team.expiring": { en: "Expiring this week", es: "Vencen esta semana" },
  "team.expiring.helper": { en: "Certifications that end in the next 7 days", es: "Certificaciones que terminan en los próximos 7 días" },
  "team.byTeam": { en: "Compliance by direct report's team", es: "Cumplimiento por equipo de cada subordinado directo" },
  "team.peopleCount": { en: "{n} people", es: "{n} personas" },
  "team.meter": { en: "{name}'s team compliance", es: "Cumplimiento del equipo de {name}" },
  "team.whoLate": { en: "Who is past due", es: "Quién tiene capacitaciones vencidas" },
  "team.noneLate": { en: "Nobody on your team is past due.", es: "Nadie de su equipo tiene capacitaciones vencidas." },
  "team.more": { en: "And {n} more, most overdue first.", es: "Y {n} más, de mayor a menor atraso." },
  "team.empty.title": { en: "No reports yet", es: "Aún no tiene subordinados" },
  "team.empty.body": { en: "Nobody reports to you in the latest import. Your team appears here when the roster changes.", es: "Nadie depende de usted en la última importación. Su equipo aparecerá aquí cuando cambie la plantilla." },

  // Home, Company (admin)
  "company.compliance": { en: "Training compliance", es: "Cumplimiento de capacitación" },
  "company.compliance.helper": { en: "{pastDue} of {total} assigned trainings are past due", es: "{pastDue} de {total} capacitaciones asignadas están vencidas" },
  "company.openWo": { en: "Open work orders", es: "Órdenes de trabajo abiertas" },
  "company.openWo.helper": { en: "{pastDue} past due · {emergency} emergency", es: "{pastDue} vencidas · {emergency} de emergencia" },
  "company.lastImport": { en: "Last import", es: "Última importación" },
  "company.lastImport.helper": { en: "{added} added · {transferred} transferred · {warnings}", es: "Altas: {added} · Traslados: {transferred} · {warnings}" },
  "company.warnings.one": { en: "1 warning", es: "1 advertencia" },
  "company.warnings.many": { en: "{n} warnings", es: "{n} advertencias" },
  "company.noImport": { en: "No import has run yet.", es: "Todavía no se ha ejecutado ninguna importación." },
  "company.audit": { en: "Audit results", es: "Resultados de auditorías" },
  "company.audit.helper": { en: "Average score this month, all sites", es: "Puntaje promedio de este mes, todos los sitios" },
  "company.attention": { en: "Locations that need attention", es: "Sitios que requieren atención" },
  "company.siteLine": { en: "{people} people · {pastDue} past due", es: "{people} personas · {pastDue} vencidas" },
  "company.siteMeter": { en: "{site} training compliance", es: "Cumplimiento de capacitación de {site}" },
  "company.lowest": { en: "Lowest training compliance in the company.", es: "El cumplimiento de capacitación más bajo de la empresa." },
  "company.importTitle": { en: "Last Paylocity import", es: "Última importación de Paylocity" },
  "company.importLine": { en: "{date} · weekly file · {added} added, {changed} changed, {terminated} terminated, {rehired} rehired, {transferred} transferred", es: "{date} · archivo semanal · altas: {added}, cambios: {changed}, bajas: {terminated}, reingresos: {rehired}, traslados: {transferred}" },
  "company.unknownPerson": { en: "Unknown person", es: "Persona desconocida" },
  "company.openPeople": { en: "Open People", es: "Abrir Personal" },
  "import.added": { en: "Added", es: "Alta" },
  "import.changed": { en: "Changed", es: "Cambio" },
  "import.terminated": { en: "Terminated", es: "Baja" },
  "import.rehired": { en: "Rehired", es: "Reingreso" },
  "import.transferred": { en: "Transferred", es: "Traslado" },

  // Due dates and statuses
  "due.today": { en: "Due today", es: "Vence hoy" },
  "due.tomorrow": { en: "Due tomorrow", es: "Vence mañana" },
  "due.inDays": { en: "Due in {n} days", es: "Vence en {n} días" },
  "due.on": { en: "Due {date}", es: "Vence el {date}" },
  "due.pastOne": { en: "1 day past due", es: "1 día de atraso" },
  "due.pastDays": { en: "{n} days past due", es: "{n} días de atraso" },
  "status.notStarted": { en: "Not started", es: "Sin comenzar" },
  "status.inProgress": { en: "In progress", es: "En curso" },
  "status.completed": { en: "Completed", es: "Completada" },
  "status.pastDue": { en: "Past due", es: "Vencida" },
  "length.minSec": { en: "{m} min {s} s", es: "{m} min {s} s" },
  "length.min": { en: "{m} min", es: "{m} min" },

  // Placeholders and gates
  "placeholder.badge": { en: "Being built", es: "En construcción" },
  "placeholder.body": { en: "This screen is part of the prototype and is being built. The navigation, roles and both switches already work here.", es: "Esta pantalla forma parte del prototipo y está en construcción. La navegación, los roles y los dos selectores ya funcionan aquí." },
  "placeholder.replaces": { en: "Replaces today's", es: "Reemplaza las pantallas actuales" },
  "placeholder.backHome": { en: "Back to Home", es: "Volver al inicio" },
  "gate.title": { en: "Not available for this role", es: "No disponible para este rol" },
  "gate.body": { en: "{name} is signed in as {role}, and this screen is not part of that role. Switch persona in the Demo menu, or go back to Home.", es: "{name} inició sesión como {role}, y esta pantalla no corresponde a ese rol. Cambie de persona en el menú Demo o vuelva al inicio." },
  "notInPrototype.title": { en: "Not part of this prototype", es: "No forma parte de este prototipo" },
  "notInPrototype.body": { en: "{item} exists in BarnVista today and is outside the modernization request, so it is not rebuilt here.", es: "{item} existe hoy en BarnVista y está fuera de la solicitud de modernización, por lo que no se reconstruye aquí." },
} satisfies Record<string, Entry>;

export type StringKey = keyof typeof STRINGS;

const fill = (template: string, vars?: Record<string, string | number>) =>
  vars ? template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? "")) : template;

export const translate = (lang: Lang, key: StringKey, vars?: Record<string, string | number>): string =>
  fill(STRINGS[key][lang], vars);

/**
 * `t(key, vars)` for the current language. The Today view is always English.
 */
export const useT = () => {
  const { lang: sessionLang } = useSession();
  const { view } = useViewState();
  const lang: Lang = view === "today" ? "en" : sessionLang;
  const t = useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang],
  );
  return { t, lang };
};

/**
 * Spanish names for the training categories (option-list values stay English in
 * the data; see src/domain/options.ts).
 */
// TBC: real option list (training categories)
const CATEGORY_ES: Record<string, string> = {
  Safety: "Seguridad",
  IT: "Informática",
  Mill: "Planta de alimento",
  "Animal Care": "Cuidado animal",
  Biosecurity: "Bioseguridad",
};

/** A job title in the current language (the data keeps the English title). */
export const jobTitleLabel = (jobTitle: string, lang: Lang): string =>
  lang === "es" ? JOB_TITLE_ES[jobTitle] ?? jobTitle : jobTitle;

export const categoryLabel = (category: string, lang: Lang): string =>
  lang === "es" ? CATEGORY_ES[category] ?? category : category;

const LOCALE: Record<Lang, string> = { en: "en-US", es: "es-US" };

/** "Dec 16" / "16 dic". */
export const formatDate = (date: string | number | Date, lang: Lang = "en", withYear = false): string =>
  new Intl.DateTimeFormat(LOCALE[lang], { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) }).format(new Date(date));

/** "Dec 16, 2:05 PM". */
export const formatDateTime = (date: string | number | Date, lang: Lang = "en"): string =>
  new Intl.DateTimeFormat(LOCALE[lang], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(date));

/** Today's app writes dates as M/D/YYYY. */
export const formatDateToday = (date: string | number | Date): string =>
  new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", year: "numeric" }).format(new Date(date));
