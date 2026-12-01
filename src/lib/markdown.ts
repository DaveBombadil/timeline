import type { Lang, LinkRef, Phase, Plan, Status, Task, Text } from "../data/types";
import { pick, todayIso } from "../data/types";

export interface ImportReport {
  phases: number;
  tasks: number;
  languages: Lang[];
  unknown: string[];
}

/* Only top-level part headings switch language: a task title may legitimately
   contain words like "German" or "Spanish". */
const LANG_HINTS: Array<[RegExp, Lang]> = [
  [/^#\s+.*\b(parte|teil|part)\s*1\b/i, "es"],
  [/^#\s+.*\b(español|spanish|espanol)\b/i, "es"],
  [/^#\s+.*\b(teil|parte|part)\s*2\b/i, "de"],
  [/^#\s+.*\b(deutsch|german)\b/i, "de"],
  [/^#\s+.*\b(part|parte|teil)\s*3\b/i, "en"],
];

const PHASE_RE = /^#{1,4}\s*(?:fase|phase)\s+(\d+)\s*(?:[—–-]\s*|:\s*)(.+?)\s*$/i;
const TASK_RE =
  /^#{2,5}\s*(?:tarea|aufgabe|task|paso|schritt|step)\s+([\d]+(?:\.[\d]+)*)\s*(?:[—–-]\s*|:\s*)(.+?)\s*$/i;

const FIELD_RE = /^\s*[-*]\s*\*\*(.+?)\*\*\s*:?\s*(.*)$/;
/* Nested bullet: optional Markdown task mark ("[ ]" / "[x]"), then the text. */
const NESTED_RE = /^\s{2,}[-*]\s+(?:\[([ xX])\]\s+)?(.*)$/;
const URL_RE = /<(https?:\/\/[^>\s]+)>|(https?:\/\/[^\s)>,]+)/g;

const strip = (value: string): string =>
  value
    .replace(/\*\*/g, "")
    .replace(/^[`\s]+|[`\s]+$/g, "")
    .replace(/\.$/, "")
    .trim();

function normaliseLabel(label: string): string {
  return strip(label)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classify(label: string):
  | "description"
  | "owner"
  | "status"
  | "links"
  | "info"
  | "duration"
  | "depends"
  | "warning"
  | "unknown" {
  const l = normaliseLabel(label);
  if (/^(descripcion|beschreibung|description)$/.test(l)) return "description";
  if (/^(responsable|verantwortlich|owner|responsible)$/.test(l)) return "owner";
  if (/^(estado|status|zustand)$/.test(l)) return "status";
  if (/^(recurso|recursos|quelle|quellen|link|links|enlace|enlaces|source|sources|resources)$/.test(l)) return "links";
  if (
    /^(informacion necesaria|documentacion necesaria|documentacion|documentos necesarios|benotigte informationen|erforderliche unterlagen|erforderliche dokumente|information needed|needed information|required documents|required documentation|documents needed)$/.test(
      l,
    ) ||
    /^(donde obtenerlo|wo erhalten|where to get|wo zu erhalten|mogliche quellen|possible sources)$/.test(l) ||
    /^(documentacion a preparar|benotigte unterlagen|documents to prepare)$/.test(l) ||
    /^(contenido de los certificados|inhalt der bescheinigungen|content of the certificates)$/.test(l)
  )
    return "info";
  if (/^(duracion|dauer|duration|plazo|frist)$/.test(l)) return "duration";
  if (
    /^(depende de|bloqueada por|bloqueado por|hangt ab von|depends on|blocked by|blockiert durch|dependencies|dependency|abhangig von)$/.test(
      l,
    )
  )
    return "depends";
  if (/^(aviso|warnung|warning|importante|hinweis|atencion|achtung|nota|note|ojo)$/.test(l))
    return "warning";
  return "unknown";
}

function parseDuration(value: string): number | null {
  const match = value.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const n = Number(match[1].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  if (/semana|woche|week/i.test(value)) return Math.round(n * 7);
  if (/mes|monat|month/i.test(value)) return Math.round(n * 30);
  return Math.round(n);
}

function parseStatus(value: string): Status {
  const l = normaliseLabel(value);
  if (/^(hecho|erledigt|done|completado|abgeschlossen|complete)/.test(l)) return "done";
  if (/^(no aplica|entfallt|n a|not applicable|entfaellt)/.test(l)) return "skipped";
  return "pending";
}

function extractLinks(value: string): LinkRef[] {
  const links: LinkRef[] = [];
  let match: RegExpExecArray | null;
  URL_RE.lastIndex = 0;
  while ((match = URL_RE.exec(value)) !== null) {
    const url = match[1] ?? match[2];
    if (!url) continue;
    const before = value.slice(0, match.index).replace(/[<(\s]+$/, "");
    const label = before.split(/[\s,;]/).filter(Boolean).slice(-2).join(" ") || url;
    links.push({ label: label || url, url });
  }
  const email = value.match(/<([^@\s>]+@[^>\s]+)>/);
  if (email) {
    const address = email[1].replace(/^mailto:/i, "");
    links.push({ label: address, url: `mailto:${address}` });
  }
  return links;
}

interface Draft {
  key: string;
  number: string;
  title: Text;
  description: Text;
  owner: Text;
  warning: Text;
  durationDays: number | null;
  dependsOn: string[];
  status: Status;
  info: Text[];
  infoDone: boolean[];
  infoCursor: Partial<Record<Lang, number>>;
  links: LinkRef[];
}

function emptyDraft(key: string, number: string): Draft {
  return {
    key,
    number,
    title: {},
    description: {},
    owner: {},
    warning: {},
    durationDays: null,
    dependsOn: [],
    status: "pending",
    info: [],
    infoDone: [],
    infoCursor: {},
    links: [],
  };
}

const setText = (target: Text, lang: Lang, value: string) => {
  const clean = strip(value);
  if (!clean) return;
  target[lang] = target[lang] ? `${target[lang]} ${clean}` : clean;
};

/* Bilingual documents repeat the same documents in each language part.
   Merge the Nth item of each language into the same checklist row. */
function addInfo(draft: Draft, lang: Lang, value: string, done: boolean) {
  const clean = strip(value);
  if (!clean) return;
  const index = draft.infoCursor[lang] ?? 0;
  draft.infoCursor[lang] = index + 1;
  const existing = draft.info[index];
  if (existing) {
    existing[lang] = existing[lang] ? `${existing[lang]} ${clean}` : clean;
    draft.infoDone[index] = Boolean(draft.infoDone[index]) || done;
  } else {
    draft.info.push({ [lang]: clean } as Text);
    draft.infoDone.push(done);
  }
}

/* A file without top-level part headings is single-language: infer it from the
   task keyword or the field labels so the content keeps its own language. */
function detectLanguage(markdown: string): Lang {
  if (
    /^\s*#{1,5}\s*aufgabe\s+\d/im.test(markdown) ||
    /^\s*[-*]\s*\*\*\s*(beschreibung|verantwortlich|dauer|quellen|benotigte informationen|benotigte unterlagen|erforderliche unterlagen|hängt ab von|blockiert durch)\b/im.test(
      markdown,
    )
  )
    return "de";
  if (
    /^\s*#{1,5}\s*task\s+\d/im.test(markdown) ||
    /^\s*[-*]\s*\*\*\s*(description|owner|duration|resources|information needed|required documents|depends on|blocked by)\b/im.test(
      markdown,
    )
  )
    return "en";
  return "es";
}

/** Parse a bilingual (es/de) or trilingual markdown plan. */
export function parseMarkdown(markdown: string): { plan: Plan; report: ImportReport } {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const sectioned = /^#\s+.*\b(parte|teil|part|español|spanish|deutsch|german)\b/im.test(
    markdown,
  );
  let lang: Lang = sectioned ? "es" : detectLanguage(markdown);
  const unknown: string[] = [];
  const languages = new Set<Lang>(sectioned ? [] : [lang]);

  const phaseTitles = new Map<number, Text>();
  const phaseOrder: number[] = [];
  const drafts = new Map<string, Draft>();
  const order: string[] = [];

  let currentTask: Draft | null = null;
  let currentPhase: number | null = null;
  let infoMode = false;
  let sawDependencies = false;

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      infoMode = false;
      continue;
    }

    for (const [re, hint] of LANG_HINTS) {
      if (re.test(line)) {
        lang = hint;
        languages.add(hint);
      }
    }

    const phaseMatch = line.match(PHASE_RE);
    if (phaseMatch) {
      const num = Number(phaseMatch[1]);
      if (!phaseTitles.has(num)) {
        phaseTitles.set(num, {});
        phaseOrder.push(num);
      }
      setText(phaseTitles.get(num)!, lang, phaseMatch[2]);
      currentPhase = num;
      currentTask = null;
      infoMode = false;
      continue;
    }

    const taskMatch = line.match(TASK_RE);
    if (taskMatch) {
      const number = taskMatch[1];
      /* The section heading wins: a document may restart numbering per phase. */
      const section = currentPhase ?? Number(number.split(".")[0]);
      const key = `${section}:${number}`;
      if (!drafts.has(key)) {
        drafts.set(key, emptyDraft(key, number));
        order.push(key);
      }
      const draft = drafts.get(key)!;
      setText(draft.title, lang, taskMatch[2]);
      if (!phaseTitles.has(section)) {
        phaseTitles.set(section, {});
        phaseOrder.push(section);
      }
      currentTask = draft;
      infoMode = false;
      continue;
    }

    if (!currentTask) continue;

    const fieldMatch = line.match(FIELD_RE);
    if (fieldMatch) {
      const kind = classify(fieldMatch[1]);
      const value = fieldMatch[2] ?? "";
      switch (kind) {
        case "description":
          setText(currentTask.description, lang, value);
          infoMode = false;
          break;
        case "owner":
          setText(currentTask.owner, lang, value);
          infoMode = false;
          break;
        case "status":
          currentTask.status = parseStatus(value);
          infoMode = false;
          break;
        case "links":
          currentTask.links.push(...extractLinks(value));
          infoMode = false;
          break;
        case "duration": {
          const days = parseDuration(value);
          if (days !== null) currentTask.durationDays = days;
          infoMode = false;
          break;
        }
        case "depends":
          sawDependencies = true;
          currentTask.dependsOn.push(
            ...value
              .split(/[,;]/)
              .map((part) => part.replace(/[^\d.]/g, ""))
              .filter(Boolean),
          );
          infoMode = false;
          break;
        case "warning":
          setText(currentTask.warning, lang, value);
          infoMode = false;
          break;
        case "info":
          infoMode = true;
          if (value.trim()) {
            addInfo(currentTask, lang, value, false);
          }
          break;
        default: {
          const label = strip(fieldMatch[1]);
          unknown.push(label);
          if (value.trim()) {
            addInfo(currentTask, lang, `${label}: ${value}`, false);
            currentTask.links.push(...extractLinks(value));
            infoMode = false;
          } else {
            infoMode = true;
          }
        }
      }
      continue;
    }

    const nestedMatch = line.match(NESTED_RE);
    if (nestedMatch) {
      const mark = nestedMatch[1] ?? "";
      const item = strip(nestedMatch[2] ?? "");
      if (!item) continue;
      if (infoMode) {
        addInfo(currentTask, lang, item, mark === "x" || mark === "X");
      } else {
        /* Outside the info list a bracketed mark is plain description text. */
        setText(currentTask.description, lang, mark ? `[${mark}] ${item}` : item);
      }
      continue;
    }

    if (/^>/.test(line)) {
      setText(currentTask.description, lang, line.replace(/^>\s*/, ""));
    }
  }

  if (order.length === 0) {
    throw new Error("No se detectaron tareas. El archivo debe usar '## FASE 1 — …' y '### Tarea 1.1 — …'.");
  }

  const phaseNumbers = phaseOrder.length
    ? phaseOrder
    : [...new Set(order.map((key) => Number(key.split(":")[0])))].sort((a, b) => a - b);

  const phases: Phase[] = phaseNumbers.map((num) => ({
    id: `p${num}`,
    title: phaseTitles.get(num) ?? { es: `Fase ${num}`, de: `Phase ${num}`, en: `Phase ${num}` },
  }));

  const keyToId = new Map<string, string>();
  const numberToId = new Map<string, string>();
  for (const key of order) {
    const id = `t${key.replace(/[:.]/g, "-")}`;
    keyToId.set(key, id);
    const number = drafts.get(key)!.number;
    if (!numberToId.has(number)) numberToId.set(number, id);
  }

  const tasks: Task[] = order.map((key) => {
    const draft = drafts.get(key)!;
    const id = keyToId.get(key)!;
    const section = Number(key.split(":")[0]);
    const phase = phaseNumbers.includes(section) ? `p${section}` : phases[0]?.id ?? "p1";
    return {
      id,
      phaseId: phase,
      title: Object.keys(draft.title).length ? draft.title : { es: `Tarea ${key}` },
      description: Object.keys(draft.description).length ? draft.description : undefined,
      owner: Object.keys(draft.owner).length ? draft.owner : undefined,
      warning: Object.keys(draft.warning).length ? draft.warning : undefined,
      durationDays: draft.durationDays ?? 3,
      dependsOn: draft.dependsOn
        .map((num) => numberToId.get(num) ?? null)
        .filter((value): value is string => Boolean(value)),
      status: draft.status,
      info: draft.info.length ? draft.info : undefined,
      infoDone:
        draft.info.length > 0 && draft.infoDone.some(Boolean)
          ? draft.infoDone.slice(0, draft.info.length)
          : undefined,
      links: draft.links.length ? dedupeLinks(draft.links) : undefined,
    };
  });

  /* A procedural document usually lists tasks in order but declares no
     dependencies. Chain them so the timeline reads as a sequence instead of
     collapsing every bar onto day 0. */
  if (!sawDependencies) chainSequentially(phases, tasks);

  const plan: Plan = {
    startDate: todayIso(),
    phases,
    tasks,
  };

  return {
    plan,
    report: {
      phases: phases.length,
      tasks: tasks.length,
      languages: [...languages],
      unknown: [...new Set(unknown)].slice(0, 6),
    },
  };
}

function chainSequentially(phases: Phase[], tasks: Task[]) {
  let previousLast: string | null = null;
  for (const phase of phases) {
    const phaseTasks = tasks.filter((task) => task.phaseId === phase.id);
    let previous: string | null = previousLast;
    for (const task of phaseTasks) {
      if (task.dependsOn.length === 0 && previous) task.dependsOn = [previous];
      previous = task.id;
    }
    previousLast = previous;
  }
}

function dedupeLinks(links: LinkRef[]): LinkRef[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  });
}

function numberOf(plan: Plan): Map<string, string> {
  const map = new Map<string, string>();
  plan.phases.forEach((phase, phaseIndex) => {
    plan.tasks
      .filter((task) => task.phaseId === phase.id)
      .forEach((task, taskIndex) => {
        map.set(task.id, `${phaseIndex + 1}.${taskIndex + 1}`);
      });
  });
  return map;
}

const STATUS_LABEL: Record<Lang, Record<Status, string>> = {
  es: { pending: "Pendiente", done: "Hecho", skipped: "No aplica" },
  de: { pending: "Offen", done: "Erledigt", skipped: "Entfällt" },
  en: { pending: "Pending", done: "Done", skipped: "Not applicable" },
};

const FIELD_LABEL: Record<Lang, Record<string, string>> = {
  es: {
    title: "TAREAS",
    description: "Descripción",
    owner: "Responsable",
    duration: "Duración",
    depends: "Depende de",
    status: "Estado",
    warning: "Aviso",
    info: "Documentación necesaria",
    links: "Recursos",
    phase: "FASE",
    task: "Tarea",
    days: "días",
  },
  de: {
    title: "AUFGABEN",
    description: "Beschreibung",
    owner: "Verantwortlich",
    duration: "Dauer",
    depends: "Hängt ab von",
    status: "Status",
    warning: "Warnung",
    info: "Benötigte Unterlagen",
    links: "Quellen",
    phase: "PHASE",
    task: "Aufgabe",
    days: "Tage",
  },
  en: {
    title: "TASKS",
    description: "Description",
    owner: "Owner",
    duration: "Duration",
    depends: "Depends on",
    status: "Status",
    warning: "Warning",
    info: "Required documents",
    links: "Resources",
    phase: "PHASE",
    task: "Task",
    days: "days",
  },
};

/** Serialise the plan in one language, in a format the importer reads back. */
export function toMarkdown(plan: Plan, lang: Lang): string {
  const f = FIELD_LABEL[lang];
  const numbers = numberOf(plan);
  const out: string[] = [];
  out.push(`# ${f.title}`);
  out.push("");

  plan.phases.forEach((phase, index) => {
    const phaseTasks = plan.tasks.filter((task) => task.phaseId === phase.id);
    out.push(`## ${f.phase} ${index + 1} — ${pick(phase.title, lang)}`.trim());
    out.push("");

    phaseTasks.forEach((task) => {
      const code = numbers.get(task.id) ?? "";
      out.push(`### ${f.task} ${code} — ${pick(task.title, lang)}`.trim());
      out.push("");
      if (pick(task.description, lang)) {
        out.push(`- **${f.description}:** ${pick(task.description, lang)}`);
      }
      if (pick(task.owner, lang)) out.push(`- **${f.owner}:** ${pick(task.owner, lang)}`);
      out.push(`- **${f.duration}:** ${task.durationDays} ${f.days}`);
      const deps = task.dependsOn
        .map((dep) => `${f.task} ${numbers.get(dep) ?? ""}`.trim())
        .filter(Boolean);
      if (deps.length) out.push(`- **${f.depends}:** ${deps.join(", ")}`);
      out.push(`- **${f.status}:** ${STATUS_LABEL[lang][task.status]}`);
      if (pick(task.warning, lang)) out.push(`- **${f.warning}:** ${pick(task.warning, lang)}`);
      if (task.info?.length) {
        out.push(`- **${f.info}:**`);
        task.info.forEach((item, index) => {
          const text = pick(item, lang);
          if (text) out.push(`  - ${task.infoDone?.[index] ? "[x]" : "[ ]"} ${text}`);
        });
      }
      if (task.links?.length) {
        out.push(`- **${f.links}:** ${task.links.map((link) => `<${link.url}>`).join(", ")}`);
      }
      out.push("");
    });
  });

  return out.join("\n");
}

export function downloadMarkdown(plan: Plan, lang: Lang) {
  const blob = new Blob([toMarkdown(plan, lang)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `plan-reconocimiento-${lang}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
