import { useCallback } from "react";
import { JOB_TITLE_ES, daysUntil, useSession, type Lang } from "@/domain";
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

  // My training (Chat B)
  "mt.subtitle": { en: "Everything assigned to you, with what is due first.", es: "Todo lo que tiene asignado, empezando por lo que vence primero." },
  "mt.resume.title": { en: "Pick up where you left off", es: "Continúe donde se quedó" },
  "mt.resume.watched": { en: "{percent}% of the video watched", es: "{percent} % del video visto" },
  "mt.group.pastDue": { en: "Past due", es: "Vencidas" },
  "mt.group.dueSoon": { en: "Due soon", es: "Por vencer" },
  "mt.group.completed": { en: "Completed", es: "Completadas" },
  "mt.group.dueSoon.none": { en: "Nothing else is due. New trainings appear here when they are assigned.", es: "No tiene nada más pendiente. Las capacitaciones nuevas aparecerán aquí cuando se le asignen." },
  "mt.group.completed.none": { en: "Trainings you finish are listed here with their certification dates.", es: "Aquí aparecerán las capacitaciones que termine, con sus fechas de certificación." },
  "mt.empty.title": { en: "No trainings assigned", es: "No tiene capacitaciones asignadas" },
  "mt.empty": { en: "Nothing is assigned to you yet. Trainings appear here as soon as your group is given one.", es: "Todavía no tiene nada asignado. Las capacitaciones aparecerán aquí en cuanto se asigne una a su grupo." },
  "mt.stat.assigned": { en: "Assigned", es: "Asignadas" },
  "mt.stat.completed": { en: "Completed", es: "Completadas" },
  "mt.stat.pastDue": { en: "Past due", es: "Vencidas" },
  "mt.action.start": { en: "Start", es: "Comenzar" },
  "mt.action.resume": { en: "Resume", es: "Continuar" },
  "mt.action.takeTest": { en: "Take the test", es: "Hacer el examen" },
  "mt.action.retake": { en: "Retake the test", es: "Repetir el examen" },
  "mt.action.review": { en: "Review", es: "Repasar" },
  "mt.videoOnly": { en: "Video with questions", es: "Video con preguntas" },
  "mt.videoAndTest": { en: "Video and end test", es: "Video y examen final" },
  "mt.failedNote": { en: "Last attempt {score}%. Passing is {passing}%. Still due.", es: "Último intento: {score} %. Se aprueba con {passing} %. Sigue pendiente." },
  "mt.completedOn": { en: "Completed {date}", es: "Completada el {date}" },
  "mt.certifiedUntil": { en: "Certified until {date}", es: "Certificación vigente hasta el {date}" },
  "mt.score": { en: "Score {score}%", es: "Puntaje: {score} %" },
  "mt.open": { en: "Open {title}", es: "Abrir {title}" },

  // Take a training (Chat B)
  "tt.back": { en: "My training", es: "Mi capacitación" },
  "tt.notFound.title": { en: "Training not found", es: "No se encontró la capacitación" },
  "tt.notFound": { en: "This training does not exist, or it is no longer published.", es: "Esta capacitación no existe o ya no está publicada." },
  "tt.preview": { en: "Preview: this training is not assigned to you, so nothing you do here is recorded.", es: "Vista previa: esta capacitación no está asignada a usted, por lo que nada de lo que haga aquí queda registrado." },
  "tt.step.video": { en: "Watch the video", es: "Ver el video" },
  "tt.step.test": { en: "End test", es: "Examen final" },
  "tt.step.certified": { en: "Certified", es: "Certificación" },
  "tt.steps": { en: "Progress through this training", es: "Avance en esta capacitación" },
  "tt.meta.questions.one": { en: "1 question during the video", es: "1 pregunta durante el video" },
  "tt.meta.questions.many": { en: "{n} questions during the video", es: "{n} preguntas durante el video" },
  "tt.meta.test": { en: "End test: {n} questions, {passing}% to pass", es: "Examen final: {n} preguntas, se aprueba con {passing} %" },
  "tt.meta.noTest": { en: "No end test", es: "Sin examen final" },
  "tt.language": { en: "Video and question language", es: "Idioma del video y de las preguntas" },

  "player.simulated": { en: "Simulated video", es: "Video simulado" },
  "player.simulatedNote": { en: "No real footage in the prototype: the captions stand in for the video.", es: "El prototipo no tiene video real: los subtítulos representan el video." },
  "player.play": { en: "Play", es: "Reproducir" },
  "player.pause": { en: "Pause", es: "Pausar" },
  "player.replay": { en: "Start over", es: "Volver al inicio" },
  "player.back10": { en: "Back 10 seconds", es: "Retroceder 10 segundos" },
  "player.position": { en: "Video position", es: "Posición del video" },
  "player.positionValue": { en: "{time} of {total}", es: "{time} de {total}" },
  "player.part": { en: "Part {n} of {total}", es: "Parte {n} de {total}" },
  "player.speed": { en: "Demo speed", es: "Velocidad de demostración" },
  "player.speedNote": { en: "A presenter control. Employees would watch at normal speed.", es: "Control del presentador. Los empleados verían el video a velocidad normal." },
  "player.blocked": { en: "You can replay what you have already watched, but you cannot skip ahead.", es: "Puede volver a ver lo que ya vio, pero no puede adelantar el video." },
  "player.watchedTo": { en: "Watched up to {time}", es: "Visto hasta {time}" },
  "player.paused.question": { en: "Paused for a question", es: "En pausa para una pregunta" },
  "player.ended": { en: "Video complete", es: "Video terminado" },
  "player.captions": { en: "Captions", es: "Subtítulos" },

  "q.practice": { en: "Practice question · not scored", es: "Pregunta de práctica · no cuenta para la nota" },
  "q.type.multipleChoice": { en: "Choose one answer", es: "Elija una respuesta" },
  "q.type.trueFalse": { en: "True or false", es: "Verdadero o falso" },
  "q.type.multiSelect": { en: "Select all that apply", es: "Seleccione todas las que correspondan" },
  "q.number": { en: "Question {n} of {total}", es: "Pregunta {n} de {total}" },
  "q.check": { en: "Check answer", es: "Comprobar respuesta" },
  "q.wrong": { en: "Not quite.", es: "No es correcto." },
  "q.wrong.retry": { en: "Choose the correct answer to continue.", es: "Elija la respuesta correcta para continuar." },
  "q.correct": { en: "Correct.", es: "Correcto." },
  "q.continue": { en: "Continue the video", es: "Continuar el video" },
  "q.mark.correct": { en: "Correct answer", es: "Respuesta correcta" },
  "q.mark.wrong": { en: "Wrong answer", es: "Respuesta incorrecta" },

  "test.ready.title": { en: "You have watched the whole video", es: "Ya vio todo el video" },
  "test.ready.body": { en: "The end test has {n} questions. You need {passing}% to pass and be certified.", es: "El examen final tiene {n} preguntas. Necesita {passing} % para aprobar y obtener la certificación." },
  "test.ready.failed": { en: "Your last attempt was {score}%. It is on record, and this training stays due until you pass.", es: "Su último intento fue de {score} %. Quedó registrado, y esta capacitación sigue pendiente hasta que apruebe." },
  "test.start": { en: "Start the test", es: "Comenzar el examen" },
  "test.retake": { en: "Retake the test", es: "Repetir el examen" },
  "test.watchAgain": { en: "Watch the video again", es: "Ver el video otra vez" },
  "test.title": { en: "End test", es: "Examen final" },
  "test.intro": { en: "{n} questions · {passing}% to pass", es: "{n} preguntas · se aprueba con {passing} %" },
  "test.answered": { en: "{done} of {total} answered", es: "{done} de {total} respondidas" },
  "test.submit": { en: "Submit test", es: "Enviar examen" },
  "test.cancel": { en: "Not now", es: "Ahora no" },
  "test.pass.title": { en: "Passed. You are certified.", es: "Aprobó. Ya tiene la certificación." },
  "test.pass.body": { en: "You scored {score}% ({correct} of {total}). Certified until {date}.", es: "Obtuvo {score} % ({correct} de {total}). Certificación vigente hasta el {date}." },
  "test.fail.title": { en: "Not passed this time", es: "Esta vez no aprobó" },
  "test.fail.body": { en: "You scored {score}% ({correct} of {total}); passing is {passing}%. This attempt is recorded and the training stays due. You can retake the test now.", es: "Obtuvo {score} % ({correct} de {total}); se aprueba con {passing} %. Este intento quedó registrado y la capacitación sigue pendiente. Puede repetir el examen ahora." },
  "test.review": { en: "Your answers", es: "Sus respuestas" },
  "test.review.right": { en: "Correct", es: "Correcta" },
  "test.review.wrong": { en: "Incorrect", es: "Incorrecta" },
  "test.backToList": { en: "Back to My training", es: "Volver a Mi capacitación" },
  "test.attempts": { en: "Attempts on record", es: "Intentos registrados" },
  "test.attempt.pass": { en: "Passed", es: "Aprobado" },
  "test.attempt.fail": { en: "Not passed", es: "No aprobado" },
  "test.attempt.line": { en: "{date} · {score}%", es: "{date} · {score} %" },

  "done.title": { en: "Completed", es: "Completada" },
  "done.certified": { en: "You are certified until {date}.", es: "Su certificación está vigente hasta el {date}." },
  "done.noTest": { en: "You watched the whole video and answered the questions. This training has no end test.", es: "Vio todo el video y respondió las preguntas. Esta capacitación no tiene examen final." },
  "done.completedOn": { en: "Completed {date}", es: "Completada el {date}" },

  // Question editor (Chat C)
  "qe.type": { en: "Question type", es: "Tipo de pregunta" },
  "qe.type.multipleChoice": { en: "Multiple choice", es: "Opción múltiple" },
  "qe.type.trueFalse": { en: "True / false", es: "Verdadero / falso" },
  "qe.type.multiSelect": { en: "Multi-select", es: "Selección múltiple" },
  "qe.lang": { en: "Language being edited", es: "Idioma que se está editando" },
  "qe.prompt": { en: "Question", es: "Pregunta" },
  "qe.choices": { en: "Answers", es: "Respuestas" },
  "qe.choices.helpOne": { en: "Mark the one correct answer.", es: "Marque la única respuesta correcta." },
  "qe.choices.helpMulti": { en: "Mark every correct answer.", es: "Marque todas las respuestas correctas." },
  "qe.correctFor": { en: "Answer {n} is correct", es: "La respuesta {n} es correcta" },
  "qe.choice.placeholder": { en: "Answer {n}", es: "Respuesta {n}" },
  "qe.choice.label": { en: "Answer {n} text", es: "Texto de la respuesta {n}" },
  "qe.choice.remove": { en: "Remove answer {n}", es: "Quitar la respuesta {n}" },
  "qe.choice.add": { en: "Add an answer", es: "Agregar una respuesta" },
  "qe.explanation": { en: "Explanation after a wrong answer (optional)", es: "Explicación después de una respuesta incorrecta (opcional)" },
  "qe.explanation.help": { en: "Shown when someone picks a wrong answer, before they try again.", es: "Se muestra cuando alguien elige una respuesta incorrecta, antes de que vuelva a intentarlo." },
  "qe.oneLanguageNote": { en: "Text written in only one language is shown in both until it is translated.", es: "El texto escrito en un solo idioma se muestra en ambos hasta que se traduzca." },
  "qe.error.prompt": { en: "Write the question.", es: "Escriba la pregunta." },
  "qe.error.choices": { en: "Give at least two answers.", es: "Escriba al menos dos respuestas." },
  "qe.error.correct": { en: "Mark the correct answer.", es: "Marque la respuesta correcta." },
  "qe.save": { en: "Save question", es: "Guardar pregunta" },
  "qe.cancel": { en: "Cancel", es: "Cancelar" },

  // Create a training (Chat C)
  "ct.subtitle": { en: "Video, transcripts, questions, test and assignment on one screen.", es: "Video, transcripciones, preguntas, examen y asignación en una sola pantalla." },
  "ct.title.edit": { en: "Edit a training", es: "Editar una capacitación" },
  "ct.saved": { en: "Draft saved", es: "Borrador guardado" },
  "ct.notSavedYet": { en: "Saved as you go", es: "Se guarda a medida que avanza" },
  "ct.status.published": { en: "Published", es: "Publicada" },
  "ct.notFound": { en: "This training does not exist. It may have been discarded.", es: "Esta capacitación no existe. Es posible que se haya descartado." },
  "ct.untitled": { en: "Untitled training", es: "Capacitación sin título" },
  "ct.edit": { en: "Edit", es: "Editar" },
  "ct.remove": { en: "Remove", es: "Quitar" },
  "ct.optional": { en: "optional", es: "opcional" },
  "ct.waiting.video": { en: "Appears once a video is added.", es: "Aparece cuando se agrega un video." },
  "ct.waiting.working": { en: "Working on it…", es: "En proceso…" },

  "ct.s1.title": { en: "Video", es: "Video" },
  "ct.s1.hint": { en: "Record on your phone, then add the file here.", es: "Grabe con su teléfono y agregue el archivo aquí." },
  "ct.s1.drop": { en: "Drop a video here", es: "Suelte un video aquí" },
  "ct.s1.dropHelp": { en: "Or pick one from your phone or computer.", es: "O elija uno desde su teléfono o computadora." },
  "ct.s1.sample": { en: "Use sample phone video", es: "Usar video de muestra" },
  "ct.s1.choose": { en: "Choose a video", es: "Elegir un video" },
  "ct.s1.uploading": { en: "Upload progress", es: "Avance de la carga" },
  "ct.s1.step.uploading": { en: "Uploading the video", es: "Cargando el video" },
  "ct.s1.step.transcribing": { en: "Writing the English transcript", es: "Generando la transcripción en inglés" },
  "ct.s1.step.translating": { en: "Translating to Spanish", es: "Traduciendo al español" },
  "ct.s1.step.suggesting": { en: "Suggesting question points", es: "Sugiriendo puntos para preguntas" },
  "ct.s1.ready": { en: "{length} · uploaded", es: "{length} · cargado" },
  "ct.s1.replace": { en: "Replace video", es: "Reemplazar el video" },
  "ct.s1.simulatedNote": { en: "Simulated in the prototype: no file leaves your device, and the same sample transcript and suggestions are shown for any video.", es: "Simulado en el prototipo: ningún archivo sale de su dispositivo, y se muestran la misma transcripción y las mismas sugerencias de muestra para cualquier video." },

  "ct.s2.title": { en: "Transcripts", es: "Transcripciones" },
  "ct.s2.hint": { en: "English and Spanish, generated from the video. Fix anything that reads wrong.", es: "En inglés y en español, generadas a partir del video. Corrija lo que no se lea bien." },
  "ct.s2.show": { en: "Transcript language", es: "Idioma de la transcripción" },
  "ct.s2.translated": { en: "translated", es: "traducción" },
  "ct.s2.lineLabel": { en: "{language} transcript at {time}", es: "Transcripción en {language} en {time}" },

  "ct.s3.title": { en: "Questions during the video", es: "Preguntas durante el video" },
  "ct.s3.hint": { en: "The video pauses for each one. They are for learning and are not scored.", es: "El video se detiene en cada una. Son para aprender y no cuentan para la nota." },
  "ct.iv.legend.accepted": { en: "In the video", es: "En el video" },
  "ct.iv.legend.suggested": { en: "Suggested", es: "Sugerida" },
  "ct.iv.none": { en: "No questions yet. The video will play straight through.", es: "Todavía no hay preguntas. El video se reproducirá sin pausas." },
  "ct.iv.pauseAt": { en: "Pauses at {time}", es: "Pausa en {time}" },
  "ct.iv.suggested": { en: "Suggested", es: "Sugerida" },
  "ct.iv.accepted": { en: "In the video", es: "En el video" },
  "ct.iv.after": { en: "Right after:", es: "Justo después de:" },
  "ct.iv.accept": { en: "Accept", es: "Aceptar" },
  "ct.iv.earlier": { en: "Earlier", es: "Antes" },
  "ct.iv.later": { en: "Later", es: "Después" },
  "ct.iv.earlier.label": { en: "Move the question at {time} earlier", es: "Mover antes la pregunta de {time}" },
  "ct.iv.later.label": { en: "Move the question at {time} later", es: "Mover después la pregunta de {time}" },
  "ct.iv.dismiss": { en: "Dismiss", es: "Descartar" },
  "ct.iv.add": { en: "Add a question", es: "Agregar una pregunta" },
  "ct.iv.full": { en: "Every pause point in this video already has a question.", es: "Todos los puntos de pausa de este video ya tienen una pregunta." },
  "ct.q.ifWrong": { en: "After a wrong answer:", es: "Tras una respuesta incorrecta:" },
  "ct.q.oneLanguage": { en: "Written in one language only: the same text shows in both until it is translated.", es: "Escrita en un solo idioma: se muestra el mismo texto en ambos hasta que se traduzca." },

  "ct.s4.title": { en: "End test", es: "Examen final" },
  "ct.s4.hint": { en: "Optional. A passing score certifies; a fail is recorded and the training stays due.", es: "Opcional. Al aprobar se obtiene la certificación; si no se aprueba, queda registrado y la capacitación sigue pendiente." },
  "ct.test.toggle": { en: "This training has an end test", es: "Esta capacitación tiene examen final" },
  "ct.test.off": { en: "Without a test, watching the whole video and answering its questions completes the training.", es: "Sin examen, la capacitación se completa al ver todo el video y responder sus preguntas." },
  "ct.test.passing": { en: "Passing score", es: "Puntaje para aprobar" },
  "ct.test.passingHelp": { en: "of the questions answered correctly", es: "de las preguntas respondidas correctamente" },
  "ct.test.none": { en: "No test questions yet.", es: "Todavía no hay preguntas de examen." },
  "ct.test.add": { en: "Add a question", es: "Agregar una pregunta" },
  "ct.test.addSuggested": { en: "Add {n} suggested questions", es: "Agregar {n} preguntas sugeridas" },
  "ct.test.suggestedNote": { en: "Suggested questions are simulated in the prototype. Review each one after adding it.", es: "Las preguntas sugeridas son simuladas en el prototipo. Revise cada una después de agregarla." },

  "ct.s5.title": { en: "Details", es: "Detalles" },
  "ct.s5.hint": { en: "What employees see in their list, and how long the certification lasts.", es: "Lo que los empleados ven en su lista y cuánto dura la certificación." },
  "ct.s5.suggested": { en: "Title, description and category were suggested from the transcript. Change anything.", es: "El título, la descripción y la categoría se sugirieron a partir de la transcripción. Puede cambiar lo que quiera." },
  "ct.s5.titleEn": { en: "Title (English)", es: "Título (inglés)" },
  "ct.s5.titleEs": { en: "Title (Spanish)", es: "Título (español)" },
  "ct.s5.descEn": { en: "Description (English)", es: "Descripción (inglés)" },
  "ct.s5.descEs": { en: "Description (Spanish)", es: "Descripción (español)" },
  "ct.s5.category": { en: "Category", es: "Categoría" },
  "ct.s5.expiration": { en: "Certification lasts", es: "La certificación dura" },
  "ct.s5.expiration.help": { en: "The training is assigned again when this period ends.", es: "La capacitación se vuelve a asignar cuando termina este período." },
  "ct.expiration.90": { en: "90 days", es: "90 días" },
  "ct.expiration.180": { en: "6 months", es: "6 meses" },
  "ct.expiration.365": { en: "1 year", es: "1 año" },
  "ct.expiration.730": { en: "2 years", es: "2 años" },

  "ct.s6.title": { en: "Assign", es: "Asignar" },
  "ct.s6.hint": { en: "Pick the groups that need it. Anyone who joins a group later gets it too.", es: "Elija los grupos que la necesitan. Quien se sume a un grupo más adelante también la recibirá." },
  "ct.s6.groupBy": { en: "Group by", es: "Agrupar por" },
  "ct.group.department": { en: "Department", es: "Departamento" },
  "ct.group.location": { en: "Location", es: "Ubicación" },
  "ct.group.manager": { en: "Manager", es: "Gerente" },
  "ct.group.jobTitle": { en: "Job Title", es: "Puesto" },
  "ct.s6.search": { en: "Search", es: "Buscar" },
  "ct.s6.selected": { en: "{n} of {total} selected", es: "{n} de {total} seleccionados" },
  "ct.s6.selectAll": { en: "Select all", es: "Seleccionar todo" },
  "ct.s6.clearAll": { en: "Clear all", es: "Quitar todo" },
  "ct.s6.empty": { en: "Nothing to choose from.", es: "No hay opciones." },
  "ct.s6.count.one": { en: "person will get this training", es: "persona recibirá esta capacitación" },
  "ct.s6.count.many": { en: "people will get this training", es: "personas recibirán esta capacitación" },
  "ct.s6.spanish.one": { en: "1 of them prefers Spanish and will see the Spanish version.", es: "1 de ellas prefiere español y verá la versión en español." },
  "ct.s6.spanish.many": { en: "{n} of them prefer Spanish and will see the Spanish version.", es: "{n} de ellas prefieren español y verán la versión en español." },
  "ct.s6.dueWithin": { en: "Due within", es: "Vence en" },
  "ct.s6.rule": { en: "A person in any selected group is assigned. The count updates as you pick.", es: "Se asigna a toda persona que esté en cualquiera de los grupos seleccionados. El total se actualiza a medida que elige." },

  "ct.s7.title": { en: "Preview and publish", es: "Vista previa y publicación" },
  "ct.check.video": { en: "Video added ({length})", es: "Video agregado ({length})" },
  "ct.check.video.missing": { en: "Add a video", es: "Agregue un video" },
  "ct.check.transcripts": { en: "English and Spanish transcripts", es: "Transcripciones en inglés y en español" },
  "ct.check.transcripts.missing": { en: "Transcripts appear after the video", es: "Las transcripciones aparecen después del video" },
  "ct.check.questions.none": { en: "No questions during the video", es: "Sin preguntas durante el video" },
  "ct.check.questions.one": { en: "1 question during the video", es: "1 pregunta durante el video" },
  "ct.check.questions.many": { en: "{n} questions during the video", es: "{n} preguntas durante el video" },
  "ct.check.test": { en: "End test: {n} questions, {passing}% to pass", es: "Examen final: {n} preguntas, se aprueba con {passing} %" },
  "ct.check.test.none": { en: "No end test", es: "Sin examen final" },
  "ct.check.title": { en: "Title and category", es: "Título y categoría" },
  "ct.check.title.missing": { en: "Give it a title", es: "Póngale un título" },
  "ct.check.assign.missing": { en: "Pick who gets it", es: "Elija quién la recibe" },
  "ct.check.assign.one": { en: "Assigned to 1 person", es: "Asignada a 1 persona" },
  "ct.check.assign.many": { en: "Assigned to {n} people", es: "Asignada a {n} personas" },
  "ct.blocker.video": { en: "Add a video before publishing.", es: "Agregue un video antes de publicar." },
  "ct.blocker.title": { en: "Give the training a title.", es: "Póngale un título a la capacitación." },
  "ct.blocker.assign": { en: "Pick at least one group with people in it.", es: "Elija al menos un grupo que tenga personas." },
  "ct.blocker.testEmpty": { en: "Add a question to the end test, or switch the test off.", es: "Agregue una pregunta al examen final o desactive el examen." },
  "ct.s7.due": { en: "Due {date} for everyone assigned now", es: "Vence el {date} para quienes se asignen ahora" },
  "ct.s7.pending.one": { en: "1 suggested question has not been reviewed. It will be left out.", es: "1 pregunta sugerida no se ha revisado. No se incluirá." },
  "ct.s7.pending.many": { en: "{n} suggested questions have not been reviewed. They will be left out.", es: "{n} preguntas sugeridas no se han revisado. No se incluirán." },
  "ct.s7.preview": { en: "Preview as an employee", es: "Ver como empleado" },
  "ct.s7.publish": { en: "Publish", es: "Publicar" },
  "ct.s7.saveChanges": { en: "Save changes", es: "Guardar cambios" },
  "ct.s7.discard": { en: "Discard draft", es: "Descartar borrador" },
  "ct.s7.reviewer": { en: "You are the only required reviewer. Nothing reaches employees until you publish.", es: "Usted es la única persona que debe revisarla. Nada llega a los empleados hasta que publique." },
  "ct.discard.title": { en: "Discard this draft?", es: "¿Descartar este borrador?" },
  "ct.discard.body": { en: "The video, transcripts, questions and settings in this draft will be removed. Published trainings are not affected.", es: "Se eliminarán el video, las transcripciones, las preguntas y la configuración de este borrador. Las capacitaciones publicadas no se ven afectadas." },

  "ct.preview.eyebrow": { en: "Preview as an employee", es: "Vista previa como empleado" },
  "ct.preview.back": { en: "Back to editing", es: "Volver a editar" },
  "ct.preview.note": { en: "This is what an employee gets: no skipping ahead, and the video pauses for each accepted question. Nothing here is recorded.", es: "Esto es lo que recibe un empleado: no se puede adelantar el video, y este se detiene en cada pregunta aceptada. Aquí no se registra nada." },

  "ct.done.title": { en: "“{title}” is published", es: "«{title}» está publicada" },
  "ct.done.titleUpdated": { en: "“{title}” is updated", es: "«{title}» está actualizada" },
  "ct.done.assigned.one": { en: "Assigned to 1 person, due {date}.", es: "Asignada a 1 persona, con vencimiento el {date}." },
  "ct.done.assigned.many": { en: "Assigned to {n} people, due {date}.", es: "Asignada a {n} personas, con vencimiento el {date}." },
  "ct.done.added.one": { en: "Your changes are live. 1 more person was assigned, due {date}.", es: "Sus cambios ya están publicados. Se asignó a 1 persona más, con vencimiento el {date}." },
  "ct.done.added.many": { en: "Your changes are live. {n} more people were assigned, due {date}.", es: "Sus cambios ya están publicados. Se asignó a {n} personas más, con vencimiento el {date}." },
  "ct.done.updated": { en: "Your changes are live for everyone assigned.", es: "Sus cambios ya están publicados para todas las personas asignadas." },
  "ct.done.spanish.one": { en: "1 person will see it in Spanish.", es: "1 persona la verá en español." },
  "ct.done.spanish.many": { en: "{n} people will see it in Spanish.", es: "{n} personas la verán en español." },
  "ct.done.where": { en: "It is in each person's My training list now.", es: "Ya aparece en la lista Mi capacitación de cada persona." },
  "ct.done.open": { en: "Open it as an employee would", es: "Abrirla como la vería un empleado" },
  "ct.done.edit": { en: "Edit this training", es: "Editar esta capacitación" },
  "ct.done.another": { en: "Create another", es: "Crear otra" },

  "ct.managed.title": { en: "Published trainings", es: "Capacitaciones publicadas" },
  "ct.managed.admin": { en: "{n} trainings. Open one to change its questions, test or groups.", es: "{n} capacitaciones. Abra una para cambiar sus preguntas, su examen o sus grupos." },
  "ct.managed.mine": { en: "{n} published by you. Open one to change its questions, test or groups.", es: "{n} publicadas por usted. Abra una para cambiar sus preguntas, su examen o sus grupos." },
  "ct.managed.published": { en: "published {date}", es: "publicada el {date}" },
  "ct.managed.editLabel": { en: "Edit {title}", es: "Editar {title}" },

  // Placeholders and gates
  "placeholder.badge": { en: "Being built", es: "En construcción" },
  "placeholder.body": { en: "This screen is part of the prototype and is being built. The navigation, roles and both switches already work here.", es: "Esta pantalla forma parte del prototipo y está en construcción. La navegación, los roles y los dos selectores ya funcionan aquí." },
  "placeholder.replaces": { en: "Replaces today's", es: "Reemplaza las pantallas actuales" },
  "placeholder.backHome": { en: "Back to Home", es: "Volver al inicio" },
  "gate.title": { en: "Not available for this role", es: "No disponible para este rol" },
  "gate.body": { en: "{name} is signed in as {role}, and this screen is not part of that role. Switch persona in the Demo menu, or go back to Home.", es: "{name} inició sesión como {role}, y esta pantalla no corresponde a ese rol. Cambie de persona en el menú Demo o vuelva al inicio." },
  "notInPrototype.title": { en: "Not part of this prototype", es: "No forma parte de este prototipo" },
  "notInPrototype.body": { en: "{item} exists in BarnVista today and is outside the modernization request, so it is not rebuilt here.", es: "{item} existe hoy en BarnVista y está fuera de la solicitud de modernización, por lo que no se reconstruye aquí." },
  // Dashboards and reports (Chat G)
  "db.scope.admin": { en: "Everyone at Passel Farms: {n} people. Admins see everything.", es: "Todo Passel Farms: {n} personas. Los administradores ven todo." },
  "db.scope.manager": { en: "Your people: {n} ({direct} direct and {indirect} indirect reports).", es: "Su personal: {n} ({direct} subordinados directos y {indirect} indirectos)." },
  "db.filters": { en: "Filters", es: "Filtros" },
  "db.filters.clear": { en: "Clear filters", es: "Quitar filtros" },
  "db.filters.people": { en: "Showing {n} of {total} people", es: "Mostrando {n} de {total} personas" },
  "db.filter.department": { en: "Department", es: "Departamento" },
  "db.filter.location": { en: "Location", es: "Sitio" },
  "db.filter.manager": { en: "Manager", es: "Gerente" },
  "db.filter.jobTitle": { en: "Job title", es: "Puesto" },
  "db.filter.trainingIds": { en: "Training", es: "Capacitación" },
  "db.filter.categories": { en: "Category", es: "Categoría" },
  "db.filter.search": { en: "Search…", es: "Buscar…" },
  "db.filter.selected": { en: "{n} of {total} selected", es: "{n} de {total} seleccionados" },
  "db.filter.selectAll": { en: "Select all", es: "Seleccionar todo" },
  "db.filter.clearAll": { en: "Clear all", es: "Quitar todo" },
  "db.filter.empty": { en: "Nothing to choose from.", es: "No hay opciones." },
  "db.fig.assigned": { en: "Assigned", es: "Asignadas" },
  "db.fig.assigned.helper": { en: "Trainings assigned to {n} people", es: "Capacitaciones asignadas a {n} personas" },
  "db.fig.complete": { en: "Complete", es: "Completas" },
  "db.fig.complete.helper": { en: "{percent}% of what is assigned", es: "{percent}% de lo asignado" },
  "db.fig.notComplete": { en: "Not complete", es: "Sin completar" },
  "db.fig.notComplete.helper": { en: "Across {n} people, listed below", es: "De {n} personas, en la lista de abajo" },
  "db.fig.notComplete.helper.one": { en: "1 person, listed below", es: "1 persona, en la lista de abajo" },
  "db.split.aria": { en: "{complete} complete, {notYetDue} not yet due, {pastDue} past due", es: "{complete} completas, {notYetDue} aún no vencen, {pastDue} vencidas" },
  "db.split.complete": { en: "{n} complete", es: "{n} completas" },
  "db.split.notYetDue": { en: "{n} not complete, not yet due", es: "{n} sin completar, aún no vencen" },
  "db.split.pastDue": { en: "{n} not complete, past due", es: "{n} sin completar, vencidas" },
  "db.bonus.title": { en: "This is the view a bonus rule would rely on.", es: "Esta es la vista en la que se basaría una regla de bonos." },
  "db.bonus.body": { en: "\"Complete\" here means finished: the video watched and, where there is a test, the test passed. What counts for the 2027 bonus, and by when, is a question for Passel.", es: "Aquí \"completa\" significa terminada: el video visto y, cuando hay examen, el examen aprobado. Qué cuenta para el bono de 2027, y para cuándo, es una pregunta para Passel." },
  "db.bonus.measure": { en: "Home shows a different measure, compliance: the share of assigned trainings that are not past due.", es: "Inicio muestra otra medida, el cumplimiento: la proporción de capacitaciones asignadas que no están vencidas." },
  "db.list.notComplete": { en: "Not complete", es: "Sin completar" },
  "db.list.complete": { en: "Complete", es: "Completas" },
  "db.list.assigned": { en: "Assigned", es: "Asignadas" },
  "db.list.notComplete.hint": { en: "Who each open training is assigned to. Past due first, most overdue at the top.", es: "A quién está asignada cada capacitación pendiente. Primero las vencidas, de mayor a menor atraso." },
  "db.list.complete.hint": { en: "Finished trainings, most recent first.", es: "Capacitaciones terminadas, de la más reciente a la más antigua." },
  "db.list.assigned.hint": { en: "Every assigned training: not complete first, then complete.", es: "Todas las capacitaciones asignadas: primero las pendientes, luego las completas." },
  "db.list.empty": { en: "Nothing matches these filters.", es: "Nada coincide con estos filtros." },
  "db.list.empty.allDone": { en: "Everything assigned is complete.", es: "Todo lo asignado está completo." },
  "db.list.showing": { en: "Showing {shown} of {total}", es: "Mostrando {shown} de {total}" },
  "db.list.showAll": { en: "Show all {n}", es: "Mostrar las {n}" },
  "db.list.showFewer": { en: "Show fewer", es: "Mostrar menos" },
  "db.search": { en: "Search a person, training or site", es: "Buscar persona, capacitación o sitio" },
  "db.col.person": { en: "Person", es: "Persona" },
  "db.col.jobTitle": { en: "Job title", es: "Puesto" },
  "db.col.training": { en: "Training", es: "Capacitación" },
  "db.col.category": { en: "Category", es: "Categoría" },
  "db.col.due": { en: "Due date", es: "Fecha límite" },
  "db.col.status": { en: "Status", es: "Estado" },
  "db.col.daysPastDue": { en: "Days past due", es: "Días de atraso" },
  "db.col.manager": { en: "Manager", es: "Gerente" },
  "db.col.site": { en: "Site", es: "Sitio" },
  "db.col.department": { en: "Department", es: "Departamento" },
  "db.pastDue.one": { en: "1 day past due", es: "1 día de atraso" },
  "db.pastDue.many": { en: "{n} days past due", es: "{n} días de atraso" },
  "db.completedOn": { en: "Completed {date}", es: "Completada el {date}" },
  "db.noManager": { en: "None", es: "Ninguno" },
  "db.export": { en: "Export", es: "Exportar" },
  "db.export.csv": { en: "CSV", es: "CSV" },
  "db.export.excel": { en: "Excel", es: "Excel" },
  "db.export.pdf": { en: "PDF", es: "PDF" },
  "db.export.note": { en: "Exports the list as filtered: {n} rows ({list}).", es: "Exporta la lista tal como está filtrada: {n} filas ({list})." },
  "db.export.done": { en: "CSV downloaded: {n} rows, the list as filtered.", es: "CSV descargado: {n} filas, la lista tal como está filtrada." },
  "db.export.simulated": { en: "Simulated: the real build downloads these {n} rows as {kind}. CSV is a real download here.", es: "Simulado: la versión real descarga estas {n} filas en {kind}. Aquí el CSV sí se descarga." },
  "db.more.title": { en: "More measures", es: "Más medidas" },
  "db.groupBy": { en: "Group by", es: "Agrupar por" },
  "db.byGroup.title": { en: "Training completion by {field}", es: "Capacitación completa por {field}" },
  "db.byGroup.hint": { en: "Share of assigned trainings that are complete. Least complete first.", es: "Proporción de capacitaciones asignadas que están completas. De menor a mayor." },
  "db.byGroup.detail": { en: "{complete} of {assigned} · {pastDue} past due", es: "{complete} de {assigned} · {pastDue} vencidas" },
  "db.byGroup.aria": { en: "{group}: {percent}% complete, {complete} of {assigned}", es: "{group}: {percent}% completas, {complete} de {assigned}" },
  "db.showAllGroups": { en: "Show all {n} groups", es: "Mostrar los {n} grupos" },
  "db.chart.empty": { en: "No assigned trainings match these filters.", es: "Ninguna capacitación asignada coincide con estos filtros." },
  "db.scores.title": { en: "Test scores", es: "Calificaciones de exámenes" },
  "db.scores.by": { en: "Show test scores by", es: "Mostrar calificaciones por" },
  "db.scores.byPerson": { en: "Individual", es: "Persona" },
  "db.scores.byGroup": { en: "Group", es: "Grupo" },
  "db.scores.byTraining": { en: "Training", es: "Capacitación" },
  "db.scores.hint": { en: "Average of each person's latest score per test. Lowest first.", es: "Promedio de la última calificación de cada persona por examen. De menor a mayor." },
  "db.scores.hint.avg": { en: "Average of each person's latest score per test. Lowest first. Overall: {avg}%.", es: "Promedio de la última calificación de cada persona por examen. De menor a mayor. General: {avg}%." },
  "db.scores.tests": { en: "{n} tests", es: "{n} exámenes" },
  "db.scores.tests.one": { en: "1 test", es: "1 examen" },
  "db.scores.failed": { en: "{n} failed attempts", es: "{n} intentos reprobados" },
  "db.scores.failed.one": { en: "1 failed attempt", es: "1 intento reprobado" },
  "db.scores.aria": { en: "{name}: average score {score}%", es: "{name}: calificación promedio {score}%" },
  "db.scores.showAll": { en: "Show all {n}", es: "Mostrar los {n}" },
  "db.scores.empty": { en: "No tests have been taken that match these filters.", es: "No se ha presentado ningún examen que coincida con estos filtros." },
  "db.wo.title": { en: "Work orders", es: "Órdenes de trabajo" },
  "db.wo.open": { en: "Open work orders", es: "Abrir órdenes de trabajo" },
  "db.wo.hint": { en: "Outstanding and completion across the {n} sites in this view.", es: "Pendientes y terminadas en los {n} sitios de esta vista." },
  "db.wo.hint.one": { en: "Outstanding and completion at the one site in this view.", es: "Pendientes y terminadas en el único sitio de esta vista." },
  "db.wo.outstanding": { en: "Outstanding", es: "Pendientes" },
  "db.wo.pastDue": { en: "Past due", es: "Vencidas" },
  "db.wo.emergency": { en: "Emergency", es: "Emergencia" },
  "db.wo.completed30": { en: "Completed, 30 days", es: "Terminadas, 30 días" },
  "db.wo.completion": { en: "Completion", es: "Terminación" },
  "db.wo.statusLine": { en: "{pending} Pending · {open} Open · {completed} Completed, of {total} on record", es: "{pending} Pending · {open} Open · {completed} Completed, de {total} registradas" },
  "db.wo.bySite": { en: "Most outstanding, by site", es: "Sitios con más pendientes" },
  "db.wo.sitePastDue": { en: "{n} past due", es: "{n} vencidas" },
  "db.wo.siteAria": { en: "{site}: {n} outstanding work orders", es: "{site}: {n} órdenes de trabajo pendientes" },
  "db.wo.empty": { en: "No work orders at the sites in this view.", es: "No hay órdenes de trabajo en los sitios de esta vista." },
  "db.audit.title": { en: "Audit results", es: "Resultados de auditorías" },
  "db.audit.hint": { en: "Average audit score at the sites in this view, last six months.", es: "Puntaje promedio de auditorías en los sitios de esta vista, últimos seis meses." },
  "db.audit.latest": { en: "Average score, {month}", es: "Puntaje promedio, {month}" },
  "db.audit.trend": { en: "Average audit score by month", es: "Puntaje promedio de auditorías por mes" },
  "db.audit.empty": { en: "No audit results for the sites in this view.", es: "No hay resultados de auditorías para los sitios de esta vista." },
  "db.audit.note": { en: "Audits themselves are not part of this prototype; this tile shows where their results would sit.", es: "Las auditorías no forman parte de este prototipo; este recuadro muestra dónde aparecerían sus resultados." },
  "db.notice.open": { en: "Monthly notice", es: "Aviso mensual" },
  "db.notice.title": { en: "Monthly manager notice", es: "Aviso mensual para gerentes" },
  "db.notice.description": { en: "On the first of each month every manager gets one message listing upcoming and past due trainings for their people. This is a preview; nothing is sent from the prototype.", es: "El primer día de cada mes, cada gerente recibe un mensaje con las capacitaciones próximas y vencidas de su personal. Esta es una vista previa; el prototipo no envía nada." },
  "db.notice.for": { en: "Preview the notice for", es: "Ver el aviso de" },
  "db.notice.to": { en: "To:", es: "Para:" },
  "db.notice.subject": { en: "Subject:", es: "Asunto:" },
  "db.notice.subjectLine": { en: "Training for your team, {month}: {pastDue} past due, {upcoming} coming up", es: "Capacitación de su equipo, {month}: {pastDue} vencidas, {upcoming} próximas" },
  "db.notice.intro": { en: "{name}, here is where your {people} people stand this month: {pastDue} trainings are past due and {upcoming} are due in the next 30 days.", es: "{name}, así va su equipo de {people} personas este mes: {pastDue} capacitaciones están vencidas y {upcoming} vencen en los próximos 30 días." },
  "db.notice.pastDue": { en: "Past due ({n})", es: "Vencidas ({n})" },
  "db.notice.pastDue.none": { en: "Nobody on your team is past due.", es: "Nadie de su equipo tiene capacitaciones vencidas." },
  "db.notice.upcoming": { en: "Due in the next 30 days ({n})", es: "Vencen en los próximos 30 días ({n})" },
  "db.notice.upcoming.none": { en: "Nothing is due in the next 30 days.", es: "Nada vence en los próximos 30 días." },
  "db.notice.due": { en: "Due {date}", es: "Vence el {date}" },
  "db.notice.more": { en: "And {n} more in BarnVista.", es: "Y {n} más en BarnVista." },
  "db.notice.footer": { en: "The full list, with filters and export, is on your BarnVista dashboard.", es: "La lista completa, con filtros y exportación, está en su tablero de BarnVista." },
  "db.notice.none": { en: "Nobody in this view has people reporting to them.", es: "Nadie en esta vista tiene personal a su cargo." },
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

/** Spanish names for the departments (the data keeps the English name, as the Paylocity file would). */
// TBC: real option list (departments come from the Paylocity file)
const DEPARTMENT_ES: Record<string, string> = {
  Production: "Producción",
  "Feed Mill": "Planta de alimento",
  Transportation: "Transporte",
  Maintenance: "Mantenimiento",
  Administration: "Administración",
};

export const departmentLabel = (department: string, lang: Lang): string =>
  lang === "es" ? DEPARTMENT_ES[department] ?? department : department;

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

/** "Due in 6 days" / "4 days past due", in the current language. */
export const useDueLabel = () => {
  const { t, lang } = useT();
  return (dueDate: string) => {
    const days = daysUntil(dueDate);
    if (days < -1) return t("due.pastDays", { n: -days });
    if (days === -1) return t("due.pastOne");
    if (days === 0) return t("due.today");
    if (days === 1) return t("due.tomorrow");
    if (days <= 14) return t("due.inDays", { n: days });
    return t("due.on", { date: formatDate(dueDate, lang) });
  };
};

/** A video length in the current language: "1 min 18 s". */
export const useLength = () => {
  const { t } = useT();
  return (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s ? t("length.minSec", { m, s }) : t("length.min", { m });
  };
};

/** A position in a video: "1:18". */
export const formatClock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
