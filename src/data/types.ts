export type Lang = "es" | "de" | "en";

export type Text = Partial<Record<Lang, string>>;

export type Status = "pending" | "done" | "skipped";

export interface LinkRef {
  label: string;
  url: string;
}

export interface Task {
  id: string;
  phaseId: string;
  title: Text;
  description?: Text;
  owner?: Text;
  warning?: Text;
  durationDays: number;
  dependsOn: string[];
  status: Status;
  info?: Text[];
  infoDone?: boolean[];
  links?: LinkRef[];
}

export interface Phase {
  id: string;
  title: Text;
}

export interface Plan {
  startDate: string;
  phases: Phase[];
  tasks: Task[];
}

export const LANGS: Lang[] = ["es", "de", "en"];

export const LANG_LABEL: Record<Lang, string> = {
  es: "ES",
  de: "DE",
  en: "EN",
};

/** Pick the best available translation for a language, with a stable fallback. */
export function pick(text: Text | undefined, lang: Lang): string {
  if (!text) return "";
  const direct = text[lang];
  if (direct && direct.trim()) return direct;
  for (const candidate of LANGS) {
    const value = text[candidate];
    if (value && value.trim()) return value;
  }
  return "";
}

export interface Span {
  start: number;
  end: number;
}

/** Longest-path schedule over the dependency graph. Cycles are broken by visits. */
export function schedule(plan: Plan): Record<string, Span> {
  const byId = new Map(plan.tasks.map((task) => [task.id, task]));
  const result: Record<string, Span> = {};
  const visiting = new Set<string>();

  const compute = (id: string): Span => {
    const cached = result[id];
    if (cached) return cached;
    const task = byId.get(id);
    if (!task) return { start: 0, end: 0 };
    if (visiting.has(id)) return { start: 0, end: 0 };
    visiting.add(id);

    let start = 0;
    for (const dep of task.dependsOn) {
      const depTask = byId.get(dep);
      if (!depTask) continue;
      const span = compute(dep);
      start = Math.max(start, span.end);
    }

    const duration = Math.max(0, Math.round(task.durationDays));
    const span = { start, end: start + duration };
    result[id] = span;
    visiting.delete(id);
    return span;
  };

  for (const task of plan.tasks) compute(task.id);
  return result;
}

export function planSpan(plan: Plan): number {
  const spans = schedule(plan);
  return plan.tasks.reduce((max, task) => Math.max(max, spans[task.id]?.end ?? 0), 0);
}

export interface TaskRelations {
  blockedBy: Task[];
  blocks: Task[];
  blocked: boolean;
}

/** Direct dependency relations, including whether the task is currently blocked. */
export function relationsOf(plan: Plan): Map<string, TaskRelations> {
  const byId = new Map(plan.tasks.map((task) => [task.id, task]));
  const blocks = new Map<string, Task[]>();

  for (const task of plan.tasks) {
    for (const dep of task.dependsOn) {
      const list = blocks.get(dep) ?? [];
      list.push(task);
      blocks.set(dep, list);
    }
  }

  const resolved = (task: Task) => task.status === "done" || task.status === "skipped";
  const relations = new Map<string, TaskRelations>();

  for (const task of plan.tasks) {
    const blockedBy = task.dependsOn
      .map((id) => byId.get(id))
      .filter((item): item is Task => Boolean(item));
    relations.set(task.id, {
      blockedBy,
      blocks: blocks.get(task.id) ?? [],
      blocked: task.status === "pending" && blockedBy.some((item) => !resolved(item)),
    });
  }

  return relations;
}

export function addDays(iso: string, days: number): Date {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return new Date();
  date.setDate(date.getDate() + Math.round(days));
  return date;
}

export function formatDate(iso: string, lang: Lang, withYear = true): string {
  const locale = lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" } : {}),
    }).format(new Date(`${iso}T00:00:00`));
  } catch {
    return iso;
  }
}

/** Local calendar date as YYYY-MM-DD (never UTC, which shifts a day in CET). */
export function isoOf(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return isoOf(new Date());
}

export function daysBetween(fromIso: string, to: Date): number {
  const from = new Date(`${fromIso}T00:00:00`).getTime();
  return Math.round((to.getTime() - from) / 86400000);
}

export function progressOf(plan: Plan) {
  const done = plan.tasks.filter((task) => task.status === "done").length;
  const skipped = plan.tasks.filter((task) => task.status === "skipped").length;
  return { done, skipped, total: plan.tasks.length };
}

export const uid = (): string =>
  `t_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
