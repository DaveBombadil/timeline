import type { Lang, Plan, Span, Task, Text } from "../data/types";
import { addDays } from "../data/types";

/** Phase identity colours: warm at the start of the process, cooling to the app blue. */
export const PHASE_COLORS = ["#a25c36", "#8f7036", "#577747", "#2f7f7c", "#2a6a97"];

export interface PhaseBlock {
  id: string;
  title: Text;
  tasks: Task[];
  /** Day offset (from the plan start) of the earliest task. */
  from: number;
  /** Day offset of the latest task end. */
  to: number;
  done: number;
  color: string;
}

export function buildPhaseBlocks(plan: Plan, spans: Record<string, Span>): PhaseBlock[] {
  return plan.phases
    .map((phase, index) => {
      const tasks = plan.tasks.filter((task) => task.phaseId === phase.id);
      let from = Number.POSITIVE_INFINITY;
      let to = Number.NEGATIVE_INFINITY;
      let done = 0;

      for (const task of tasks) {
        const span = spans[task.id];
        if (!span) continue;
        from = Math.min(from, span.start);
        to = Math.max(to, span.end);
        if (task.status === "done") done += 1;
      }

      if (!Number.isFinite(from)) {
        from = 0;
        to = 0;
      }

      return {
        id: phase.id,
        title: phase.title,
        tasks,
        from,
        to,
        done,
        color: PHASE_COLORS[index % PHASE_COLORS.length],
      };
    })
    .filter((block) => block.tasks.length > 0);
}

export interface MonthMark {
  key: string;
  label: string;
  year: number;
  /** Day offset from the plan start. */
  offset: number;
  days: number;
}

/** Month segments covering [0, totalDays] of the plan. */
export function monthMarks(startIso: string, totalDays: number, lang: Lang): MonthMark[] {
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return [];

  const end = addDays(startIso, totalDays);
  const locale = lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : "en-GB";
  const fmt = new Intl.DateTimeFormat(locale, { month: "short" });
  const out: MonthMark[] = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  let guard = 0;

  while (cursor <= end && guard < 80) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const segFrom = cursor < start ? start : cursor;
    const segTo = monthEnd > end ? end : monthEnd;
    if (segTo >= segFrom) {
      out.push({
        key: `${cursor.getFullYear()}-${cursor.getMonth()}`,
        label: fmt.format(cursor),
        year: cursor.getFullYear(),
        offset: Math.round((segFrom.getTime() - start.getTime()) / 86400000),
        days: Math.round((segTo.getTime() - segFrom.getTime()) / 86400000) + 1,
      });
    }
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    guard += 1;
  }

  return out;
}

export interface WeekMark {
  key: string;
  /** Day offset from the plan start. */
  offset: number;
  day: number;
}

/** Monday ticks inside [0, totalDays]; used as the second header tier. */
export function weekMarks(startIso: string, totalDays: number): WeekMark[] {
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return [];

  const weekday = start.getDay();
  const out: WeekMark[] = [];
  let offset = weekday === 1 ? 0 : (8 - weekday) % 7;
  let guard = 0;

  while (offset <= totalDays && guard < 80) {
    out.push({
      key: `w-${offset}`,
      offset,
      day: addDays(startIso, offset).getDate(),
    });
    offset += 7;
    guard += 1;
  }

  return out;
}
