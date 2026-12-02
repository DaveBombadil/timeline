import type { Lang } from "./types";

export interface Strings {
  appName: string;
  appSub: string;
  gantt: string;
  list: string;
  newTask: string;
  newPhase: string;
  importMd: string;
  exportMd: string;
  shareLink: string;
  shareCopied: string;
  shareCopyManual: string;
  shareError: string;
  shareTitle: string;
  shareOverline: string;
  shareBody: (phases: number, tasks: number, done: number) => string;
  shareImport: string;
  shareDiscard: string;
  shareInvalid: string;
  reset: string;
  start: string;
  zoom: string;
  zoomCompact: string;
  zoomNormal: string;
  zoomDetail: string;
  today: string;
  progress: (done: number, total: number) => string;
  weeks: (n: number) => string;
  columns: string;
  phase: string;
  task: string;
  duration: string;
  days: (n: number) => string;
  day: string;
  status: string;
  statusPending: string;
  statusDone: string;
  statusSkipped: string;
  description: string;
  owner: string;
  dependsOn: string;
  dependsEdit: string;
  dependsHint: string;
  warning: string;
  info: string;
  links: string;
  save: string;
  cancel: string;
  delete: string;
  close: string;
  edit: string;
  saveFirst: string;
  importTitle: string;
  importHint: string;
  importFormatTitle: string;
  importFormatLead: string;
  importGuidePhaseLine: string;
  importGuidePhase: string;
  importGuideTaskLine: string;
  importGuideTask: string;
  importGuideFieldLine: string;
  importGuideField: string;
  importGuideLabels: string;
  importGuideRules: string;
  importGuideExample: string;
  importGuideFill: string;
  importTemplate: string;
  importPlaceholder: string;
  importChoose: string;
  importRun: string;
  importPreview: (phases: number, tasks: number) => string;
  importLangs: (langs: string) => string;
  importError: string;
  importOk: string;
  resetConfirm: string;
  deleteConfirm: string;
  emptyTitle: string;
  emptyText: string;
  selectHint: string;
  saved: string;
  autosave: string;
  noDeps: string;
  blocked: string;
  blockedHint: (n: number) => string;
  blocks: string;
  noBlocks: string;
  noInfo: string;
  viewDetails: string;
  hideDetails: string;
  dependencies: string;
  milestone: string;
  startDateLabel: string;
  phaseName: string;
  newPhaseName: string;
  languageOfContent: string;
  helpTitle: string;
  helpBody: string;
  weeksShort: string;
  viewLabel: string;
  languageLabel: string;
  dayUnit: string;
  menu: string;
  openMenu: string;
  zoomPlan: string;
  zoomMonth: string;
  zoomWeek: string;
  names: string;
  resizeNames: string;
  goToday: string;
  filterLabel: string;
  filterAll: string;
  filterPending: string;
  filterDone: string;
  filterBlocked: string;
  filterEmpty: string;
  complete: string;
  reopen: string;
}

const es: Strings = {
  appName: "Reconocimiento matrona",
  appSub: "Hebamme · España",
  gantt: "Cronograma",
  list: "Lista",
  newTask: "Nueva tarea",
  newPhase: "Nueva fase",
  importMd: "Importar .md",
  exportMd: "Exportar .md",
  shareLink: "Compartir",
  shareCopied: "Enlace copiado",
  shareCopyManual: "Copia el enlace y ábrelo en el otro dispositivo",
  shareError: "No se pudo crear el enlace",
  shareTitle: "Enlace con un plan",
  shareOverline: "Enlace recibido",
  shareBody: (phases, tasks, done) =>
    `Contiene un plan con ${phases} fases y ${tasks} tareas (${done === 1 ? "1 hecha" : `${done} hechas`}). Si lo importas, sustituirá el plan guardado en este dispositivo.`,
  shareImport: "Importar plan",
  shareDiscard: "Descartar",
  shareInvalid: "El enlace no contiene un plan válido.",
  reset: "Restaurar plan",
  start: "Inicio del plan",
  zoom: "Escala",
  zoomCompact: "Compacta",
  zoomNormal: "Normal",
  zoomDetail: "Detalle",
  today: "Hoy",
  progress: (done, total) => `${done} de ${total} completadas`,
  weeks: (n) => `${n} semanas`,
  columns: "Tarea",
  phase: "Fase",
  task: "Tarea",
  duration: "Duración",
  days: (n) => (n === 1 ? "1 día" : `${n} días`),
  day: "día",
  status: "Estado",
  statusPending: "Pendiente",
  statusDone: "Hecha",
  statusSkipped: "No aplica",
  description: "Descripción",
  owner: "Responsable",
  dependsOn: "Depende de",
  dependsEdit: "Ajustar dependencias",
  dependsHint:
    "Marca las tareas que deben terminar antes. Si no marcas ninguna, esta tarea no depende de nada; para la relación inversa, ábrela en la otra tarea.",
  warning: "Aviso",
  info: "Documentación necesaria",
  links: "Recursos",
  save: "Guardar",
  cancel: "Cancelar",
  delete: "Eliminar",
  close: "Cerrar",
  edit: "Editar",
  saveFirst: "Se guarda automáticamente en este navegador",
  importTitle: "Importar o exportar el plan",
  importHint:
    "Pega el texto o elige un archivo .md. Abajo tienes el formato exacto y una plantilla lista para rellenar.",
  importFormatTitle: "Cómo debe ser el archivo",
  importFormatLead:
    "Cualquier editor de texto sirve. El archivo es Markdown con esta estructura:",
  importGuidePhaseLine: "## FASE 1 — Preparar la documentación",
  importGuidePhase: "Dos # y un número para cada fase.",
  importGuideTaskLine: "### Tarea 1.1 — Reunir los documentos",
  importGuideTask:
    "Tres # y el número fase.n para cada tarea; ese número enlaza las dependencias.",
  importGuideFieldLine: "- **Descripción:** texto",
  importGuideField:
    "Los datos de la tarea son viñetas con la etiqueta en negrita.",
  importGuideLabels:
    "Reconoce las etiquetas en español, alemán o inglés: Descripción, Responsable, Duración, Depende de (o Bloqueada por), Estado, Aviso, Documentación necesaria (o Información necesaria) y Recursos.",
  importGuideRules:
    "Duración en días (si falta, 3). Estado: Pendiente, Hecho o No aplica. Sin «Depende de», las tareas se encadenan en orden. Las dependencias marcan los bloqueos y se dibujan como flechas en el cronograma; la documentación se abre con un clic en cada tarea. Marca los documentos con [x] cuando ya los tengas y deja [ ] para lo pendiente. Si el archivo trae dos idiomas, se fusionan por número de tarea.",
  importGuideExample: "Ver plantilla de ejemplo",
  importGuideFill: "Rellenar el cuadro con la plantilla",
  importTemplate: `## FASE 1 — Preparar la documentación

### Tarea 1.1 — Reunir los documentos
- **Descripción:** Reúne los originales y las copias.
- **Responsable:** Tú
- **Duración:** 5 días
- **Estado:** Pendiente
- **Documentación necesaria:**
  - [ ] Documento de identidad
  - [ ] Títulos y certificados
- **Recursos:** <https://example.com>

## FASE 2 — Presentar la solicitud

### Tarea 2.1 — Presentar el expediente
- **Descripción:** Registra la solicitud y guarda el justificante.
- **Responsable:** Tú
- **Duración:** 1 día
- **Depende de:** Tarea 1.1
- **Estado:** Pendiente
`,
  importPlaceholder: "Pega aquí el contenido del .md",
  importChoose: "Elegir archivo .md",
  importRun: "Importar y sustituir",
  importPreview: (phases, tasks) => `Detectadas ${phases} fases y ${tasks} tareas`,
  importLangs: (langs) => `Idiomas: ${langs}`,
  importError: "No se han encontrado tareas en ese texto.",
  importOk: "Plan importado",
  resetConfirm: "¿Restaurar el plan base? Perderás los cambios y las marcas.",
  deleteConfirm: "¿Eliminar esta tarea?",
  emptyTitle: "Sin tareas",
  emptyText: "Importa un .md o crea la primera tarea.",
  selectHint: "Selecciona una tarea para editarla.",
  saved: "Guardado",
  autosave: "Guardado automático",
  noDeps: "Sin dependencias",
  blocked: "Bloqueada",
  blockedHint: (n) => `Bloqueada por ${n} ${n === 1 ? "tarea pendiente" : "tareas pendientes"}`,
  blocks: "Bloquea a",
  noBlocks: "No bloquea a ninguna tarea",
  noInfo: "Sin documentación adicional",
  viewDetails: "Ver documentación y dependencias",
  hideDetails: "Ocultar documentación y dependencias",
  dependencies: "Dependencias",
  milestone: "Hito",
  startDateLabel: "Fecha de inicio",
  phaseName: "Nombre de la fase",
  newPhaseName: "Fase nueva",
  languageOfContent: "Idioma del contenido",
  helpTitle: "Cómo se calcula el calendario",
  helpBody:
    "Cada barra empieza cuando termina la última tarea de la que depende. Si dos tareas no dependen entre sí, se solapan. Cambia la duración en días y el gráfico se recalcula solo.",
  weeksShort: "sem.",
  viewLabel: "Vista",
  languageLabel: "Idioma",
  dayUnit: "d",
  menu: "Opciones",
  openMenu: "Abrir menú",
  zoomPlan: "Plan",
  zoomMonth: "Mes",
  zoomWeek: "Semana",
  names: "Nombres",
  resizeNames: "Ajustar el ancho de la columna de tareas",
  goToday: "Ir a hoy",
  filterLabel: "Filtrar tareas",
  filterAll: "Todas",
  filterPending: "Pendientes",
  filterDone: "Hechas",
  filterBlocked: "Bloqueadas",
  filterEmpty: "No hay tareas con este filtro.",
  complete: "Completar",
  reopen: "Reabrir",
};

const de: Strings = {
  appName: "Hebammen-Anerkennung",
  appSub: "Hebamme · Spanien",
  gantt: "Zeitplan",
  list: "Liste",
  newTask: "Neue Aufgabe",
  newPhase: "Neue Phase",
  importMd: ".md importieren",
  exportMd: ".md exportieren",
  shareLink: "Teilen",
  shareCopied: "Link kopiert",
  shareCopyManual: "Link kopieren und auf dem anderen Gerät öffnen",
  shareError: "Link konnte nicht erstellt werden",
  shareTitle: "Link mit einem Plan",
  shareOverline: "Empfangener Link",
  shareBody: (phases, tasks, done) =>
    `Enthält einen Plan mit ${phases} Phasen und ${tasks} Aufgaben (${done} erledigt). Beim Import wird der auf diesem Gerät gespeicherte Plan ersetzt.`,
  shareImport: "Plan importieren",
  shareDiscard: "Verwerfen",
  shareInvalid: "Der Link enthält keinen gültigen Plan.",
  reset: "Plan zurücksetzen",
  start: "Planbeginn",
  zoom: "Maßstab",
  zoomCompact: "Kompakt",
  zoomNormal: "Normal",
  zoomDetail: "Detail",
  today: "Heute",
  progress: (done, total) => `${done} von ${total} erledigt`,
  weeks: (n) => `${n} Wochen`,
  columns: "Aufgabe",
  phase: "Phase",
  task: "Aufgabe",
  duration: "Dauer",
  days: (n) => (n === 1 ? "1 Tag" : `${n} Tage`),
  day: "Tag",
  status: "Status",
  statusPending: "Offen",
  statusDone: "Erledigt",
  statusSkipped: "Entfällt",
  description: "Beschreibung",
  owner: "Verantwortlich",
  dependsOn: "Hängt ab von",
  dependsEdit: "Abhängigkeiten anpassen",
  dependsHint:
    "Markiere die Aufgaben, die vorher beendet sein müssen. Ohne Markierung hängt diese Aufgabe von nichts ab; für die umgekehrte Beziehung öffne sie in der anderen Aufgabe.",
  warning: "Warnung",
  info: "Benötigte Unterlagen",
  links: "Quellen",
  save: "Speichern",
  cancel: "Abbrechen",
  delete: "Löschen",
  close: "Schließen",
  edit: "Bearbeiten",
  saveFirst: "Wird automatisch in diesem Browser gespeichert",
  importTitle: "Plan importieren oder exportieren",
  importHint:
    "Text einfügen oder eine .md-Datei wählen. Unten stehen das genaue Format und eine Vorlage zum Ausfüllen.",
  importFormatTitle: "So muss die Datei aussehen",
  importFormatLead:
    "Jeder Texteditor genügt. Die Datei ist Markdown mit dieser Struktur:",
  importGuidePhaseLine: "## PHASE 1 — Unterlagen vorbereiten",
  importGuidePhase: "Zwei # und eine Nummer für jede Phase.",
  importGuideTaskLine: "### Aufgabe 1.1 — Unterlagen sammeln",
  importGuideTask:
    "Drei # und die Nummer Phase.Aufgabe; diese Nummer verknüpft die Abhängigkeiten.",
  importGuideFieldLine: "- **Beschreibung:** Text",
  importGuideField:
    "Die Angaben zur Aufgabe sind Aufzählungspunkte mit fett gesetzter Bezeichnung.",
  importGuideLabels:
    "Erkannt werden die Bezeichnungen auf Spanisch, Deutsch oder Englisch: Beschreibung, Verantwortlich, Dauer, Hängt ab von (oder Blockiert durch), Status, Warnung, Benötigte Unterlagen (oder Erforderliche Unterlagen) und Quellen.",
  importGuideRules:
    "Dauer in Tagen (Standard: 3). Status: Offen, Erledigt oder Entfällt. Ohne „Hängt ab von“ werden die Aufgaben der Reihe nach verkettet. Abhängigkeiten erzeugen die Blockierungen und werden im Zeitplan als Pfeile gezeichnet; die Unterlagen öffnen sich mit einem Klick auf jede Aufgabe. Dokumente mit [x] markieren, wenn vorhanden; [ ] bedeutet offen. Zwei Sprachfassungen werden nach Aufgabennummer zusammengeführt.",
  importGuideExample: "Beispielvorlage anzeigen",
  importGuideFill: "Eingabefeld mit der Vorlage füllen",
  importTemplate: `## PHASE 1 — Unterlagen vorbereiten

### Aufgabe 1.1 — Unterlagen sammeln
- **Beschreibung:** Originale und Kopien zusammentragen.
- **Verantwortlich:** Sie
- **Dauer:** 5 Tage
- **Status:** Offen
- **Benötigte Unterlagen:**
  - [ ] Personalausweis
  - [ ] Zeugnisse und Bescheinigungen
- **Quellen:** <https://example.com>

## PHASE 2 — Antrag stellen

### Aufgabe 2.1 — Antrag einreichen
- **Beschreibung:** Antrag stellen und die Eingangsbestätigung aufbewahren.
- **Verantwortlich:** Sie
- **Dauer:** 1 Tag
- **Hängt ab von:** Aufgabe 1.1
- **Status:** Offen
`,
  importPlaceholder: "Inhalt der .md-Datei hier einfügen",
  importChoose: ".md-Datei wählen",
  importRun: "Importieren und ersetzen",
  importPreview: (phases, tasks) => `${phases} Phasen und ${tasks} Aufgaben erkannt`,
  importLangs: (langs) => `Sprachen: ${langs}`,
  importError: "In diesem Text wurden keine Aufgaben gefunden.",
  importOk: "Plan importiert",
  resetConfirm: "Basisplan wiederherstellen? Änderungen und Markierungen gehen verloren.",
  deleteConfirm: "Diese Aufgabe löschen?",
  emptyTitle: "Keine Aufgaben",
  emptyText: "Importieren Sie eine .md-Datei oder legen Sie die erste Aufgabe an.",
  selectHint: "Aufgabe auswählen, um sie zu bearbeiten.",
  saved: "Gespeichert",
  autosave: "Automatisch gespeichert",
  noDeps: "Keine Abhängigkeiten",
  blocked: "Blockiert",
  blockedHint: (n) => `Blockiert durch ${n} ${n === 1 ? "offene Aufgabe" : "offene Aufgaben"}`,
  blocks: "Blockiert",
  noBlocks: "Blockiert keine Aufgabe",
  noInfo: "Keine weiteren Unterlagen",
  viewDetails: "Unterlagen und Abhängigkeiten anzeigen",
  hideDetails: "Unterlagen und Abhängigkeiten ausblenden",
  dependencies: "Abhängigkeiten",
  milestone: "Meilenstein",
  startDateLabel: "Startdatum",
  phaseName: "Name der Phase",
  newPhaseName: "Neue Phase",
  languageOfContent: "Sprache der Inhalte",
  helpTitle: "Wie der Zeitplan berechnet wird",
  helpBody:
    "Jeder Balken beginnt, wenn die letzte Aufgabe endet, von der er abhängt. Unabhängige Aufgaben laufen parallel. Dauer in Tagen ändern – der Plan wird neu berechnet.",
  weeksShort: "Wo.",
  viewLabel: "Ansicht",
  languageLabel: "Sprache",
  dayUnit: "T",
  menu: "Optionen",
  openMenu: "Menü öffnen",
  zoomPlan: "Plan",
  zoomMonth: "Monat",
  zoomWeek: "Woche",
  names: "Namen",
  resizeNames: "Breite der Aufgabenspalte anpassen",
  goToday: "Zu heute",
  filterLabel: "Aufgaben filtern",
  filterAll: "Alle",
  filterPending: "Offen",
  filterDone: "Erledigt",
  filterBlocked: "Blockiert",
  filterEmpty: "Keine Aufgaben mit diesem Filter.",
  complete: "Abschließen",
  reopen: "Wieder öffnen",
};

const en: Strings = {
  appName: "Midwife recognition",
  appSub: "Hebamme · Spain",
  gantt: "Timeline",
  list: "List",
  newTask: "New task",
  newPhase: "New phase",
  importMd: "Import .md",
  exportMd: "Export .md",
  shareLink: "Share",
  shareCopied: "Link copied",
  shareCopyManual: "Copy the link and open it on the other device",
  shareError: "Could not create the link",
  shareTitle: "Link with a plan",
  shareOverline: "Received link",
  shareBody: (phases, tasks, done) =>
    `It contains a plan with ${phases} phases and ${tasks} tasks (${done} done). Importing it will replace the plan saved on this device.`,
  shareImport: "Import plan",
  shareDiscard: "Discard",
  shareInvalid: "The link does not contain a valid plan.",
  reset: "Reset plan",
  start: "Plan start",
  zoom: "Scale",
  zoomCompact: "Compact",
  zoomNormal: "Normal",
  zoomDetail: "Detail",
  today: "Today",
  progress: (done, total) => `${done} of ${total} done`,
  weeks: (n) => `${n} weeks`,
  columns: "Task",
  phase: "Phase",
  task: "Task",
  duration: "Duration",
  days: (n) => (n === 1 ? "1 day" : `${n} days`),
  day: "day",
  status: "Status",
  statusPending: "To do",
  statusDone: "Done",
  statusSkipped: "Not applicable",
  description: "Description",
  owner: "Owner",
  dependsOn: "Depends on",
  dependsEdit: "Adjust dependencies",
  dependsHint:
    "Tick the tasks that must finish first. With none ticked, this task depends on nothing; for the reverse relation, open it in the other task.",
  warning: "Warning",
  info: "Required documents",
  links: "Resources",
  save: "Save",
  cancel: "Cancel",
  delete: "Delete",
  close: "Close",
  edit: "Edit",
  saveFirst: "Saved automatically in this browser",
  importTitle: "Import or export the plan",
  importHint:
    "Paste the text or choose a .md file. Below you will find the exact format and a template ready to fill in.",
  importFormatTitle: "What the file should look like",
  importFormatLead:
    "Any text editor will do. The file is Markdown with this structure:",
  importGuidePhaseLine: "## PHASE 1 — Prepare the documents",
  importGuidePhase: "Two # and a number for each phase.",
  importGuideTaskLine: "### Task 1.1 — Collect the documents",
  importGuideTask:
    "Three # and the number phase.task for each task; that number links the dependencies.",
  importGuideFieldLine: "- **Description:** text",
  importGuideField:
    "Task details are bullet points with the label in bold.",
  importGuideLabels:
    "Labels are recognised in Spanish, German or English: Description, Owner, Duration, Depends on (or Blocked by), Status, Warning, Required documents (or Information needed) and Resources.",
  importGuideRules:
    "Duration in days (default: 3). Status: Pending, Done or Not applicable. Without “Depends on”, tasks are chained in order. Dependencies create the blockers and are drawn as arrows on the timeline; documents open with one click on each task. Mark documents with [x] when you have them; [ ] means pending. Two language versions are merged by task number.",
  importGuideExample: "Show example template",
  importGuideFill: "Fill the box with the template",
  importTemplate: `## PHASE 1 — Prepare the documents

### Task 1.1 — Collect the documents
- **Description:** Gather the originals and copies.
- **Owner:** You
- **Duration:** 5 days
- **Status:** Pending
- **Required documents:**
  - [ ] Identity document
  - [ ] Certificates and diplomas
- **Resources:** <https://example.com>

## PHASE 2 — Submit the application

### Task 2.1 — File the application
- **Description:** Submit the application and keep the receipt.
- **Owner:** You
- **Duration:** 1 day
- **Depends on:** Task 1.1
- **Status:** Pending
`,
  importPlaceholder: "Paste the .md content here",
  importChoose: "Choose .md file",
  importRun: "Import and replace",
  importPreview: (phases, tasks) => `${phases} phases and ${tasks} tasks detected`,
  importLangs: (langs) => `Languages: ${langs}`,
  importError: "No tasks were found in that text.",
  importOk: "Plan imported",
  resetConfirm: "Restore the base plan? Your changes and marks will be lost.",
  deleteConfirm: "Delete this task?",
  emptyTitle: "No tasks",
  emptyText: "Import a .md file or create the first task.",
  selectHint: "Select a task to edit it.",
  saved: "Saved",
  autosave: "Saved automatically",
  noDeps: "No dependencies",
  blocked: "Blocked",
  blockedHint: (n) => `Blocked by ${n} pending ${n === 1 ? "task" : "tasks"}`,
  blocks: "Blocks",
  noBlocks: "Does not block any task",
  noInfo: "No additional documents",
  viewDetails: "Show documents and dependencies",
  hideDetails: "Hide documents and dependencies",
  dependencies: "Dependencies",
  milestone: "Milestone",
  startDateLabel: "Start date",
  phaseName: "Phase name",
  newPhaseName: "New phase",
  languageOfContent: "Content language",
  helpTitle: "How the timeline is calculated",
  helpBody:
    "Each bar starts when the last task it depends on ends. Independent tasks overlap. Change the duration in days and the chart recalculates.",
  weeksShort: "wk",
  viewLabel: "View",
  languageLabel: "Language",
  dayUnit: "d",
  menu: "Options",
  openMenu: "Open menu",
  zoomPlan: "Plan",
  zoomMonth: "Month",
  zoomWeek: "Week",
  names: "Names",
  resizeNames: "Resize the task column",
  goToday: "Go to today",
  filterLabel: "Filter tasks",
  filterAll: "All",
  filterPending: "Pending",
  filterDone: "Done",
  filterBlocked: "Blocked",
  filterEmpty: "No tasks match this filter.",
  complete: "Complete",
  reopen: "Reopen",
};

export const strings: Record<Lang, Strings> = { es, de, en };

export const IMAGE_URL =
  "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=2400&q=80";
