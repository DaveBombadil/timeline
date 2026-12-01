import { useCallback, useEffect, useMemo, useState } from "react";
import type { Lang, Plan, Status, Task, Text } from "../data/types";
import { schedule, todayIso } from "../data/types";
import { defaultPlan } from "../data/defaultPlan";

const KEY = "matrona-plan-v3";

interface Stored {
  lang: Lang;
  plan: Plan;
}

const clone = (value: Plan): Plan => JSON.parse(JSON.stringify(value)) as Plan;

const LANGS: Lang[] = ["es", "de", "en"];

/* The base plan used to name the owner "Interesada"; keep saved plans in step. */
const OLD_OWNER: Record<string, string> = {
  Interesada: "Tú",
  Antragstellerin: "Sie",
  Applicant: "You",
  "Interesada / empleador": "Tú / empleador",
  "Antragstellerin / Arbeitgeber": "Sie / Arbeitgeber",
  "Applicant / employer": "You / employer",
};

function migrateOwner(owner?: Text): Text | undefined {
  if (!owner) return undefined;
  let changed = false;
  const next: Text = {};
  for (const [code, value] of Object.entries(owner)) {
    const replacement = typeof value === "string" ? OLD_OWNER[value] : undefined;
    if (replacement) changed = true;
    next[code as Lang] = replacement ?? value;
  }
  return changed ? next : owner;
}

function browserLang(): Lang {
  if (typeof navigator === "undefined") return "es";
  const code = navigator.language.slice(0, 2).toLowerCase();
  return code === "de" || code === "en" ? code : "es";
}

/** Storage is user-editable: rebuild a plan we can trust, or reject it. */
export function normalise(raw: unknown): Plan | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<Plan>;
  if (!Array.isArray(candidate.phases) || !Array.isArray(candidate.tasks)) return null;

  const phases = candidate.phases.filter(
    (phase): phase is Plan["phases"][number] =>
      Boolean(phase) && typeof phase.id === "string" && Boolean(phase.title),
  );
  if (phases.length === 0) return null;

  const ids = new Set(phases.map((phase) => phase.id));
  const tasks = candidate.tasks
    .filter(
      (task): task is Task =>
        Boolean(task) && typeof task.id === "string" && typeof task.phaseId === "string",
    )
    .map((task) => ({
      ...task,
      owner: migrateOwner(task.owner),
      phaseId: ids.has(task.phaseId) ? task.phaseId : phases[0].id,
      durationDays: Number.isFinite(task.durationDays)
        ? Math.max(0, Math.round(task.durationDays))
        : 0,
      dependsOn: Array.isArray(task.dependsOn)
        ? task.dependsOn.filter((dep): dep is string => typeof dep === "string")
        : [],
      status:
        task.status === "done" || task.status === "skipped"
          ? task.status
          : ("pending" as const),
      infoDone:
        Array.isArray(task.infoDone) && Array.isArray(task.info)
          ? task.infoDone.slice(0, task.info.length).map(Boolean)
          : undefined,
    }));

  const startDate =
    typeof candidate.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(candidate.startDate)
      ? candidate.startDate
      : todayIso();

  return { startDate, phases, tasks };
}

function load(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      const plan = normalise(parsed?.plan);
      if (plan) {
        const lang = LANGS.includes(parsed?.lang as Lang)
          ? (parsed!.lang as Lang)
          : browserLang();
        return { lang, plan };
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  const plan = clone(defaultPlan);
  plan.startDate = todayIso();
  return { lang: browserLang(), plan };
}

export function useStore() {
  const [data, setData] = useState<Stored>(() => load());

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* private mode */
    }
  }, [data]);

  useEffect(() => {
    document.documentElement.lang = data.lang;
  }, [data.lang]);

  const setLang = useCallback((lang: Lang) => {
    setData((prev) => ({ ...prev, lang }));
  }, []);

  const setPlan = useCallback((plan: Plan) => {
    setData((prev) => ({ ...prev, plan }));
  }, []);

  const patchTask = useCallback((id: string, patch: Partial<Task>) => {
    setData((prev) => ({
      ...prev,
      plan: {
        ...prev.plan,
        tasks: prev.plan.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
      },
    }));
  }, []);

  const setStatus = useCallback(
    (id: string, status: Status) => {
      patchTask(id, { status });
    },
    [patchTask],
  );

  const addTask = useCallback((phaseId: string): string => {
    const id = `t_${Math.random().toString(36).slice(2, 9)}`;
    setData((prev) => {
      const phaseTasks = prev.plan.tasks.filter((task) => task.phaseId === phaseId);
      const newTask: Task = {
        id,
        phaseId,
        title: { es: "Nueva tarea", de: "Neue Aufgabe", en: "New task" },
        durationDays: 3,
        dependsOn: phaseTasks.length ? [phaseTasks[phaseTasks.length - 1].id] : [],
        status: "pending",
      };
      return { ...prev, plan: { ...prev.plan, tasks: [...prev.plan.tasks, newTask] } };
    });
    return id;
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      plan: {
        ...prev.plan,
        tasks: prev.plan.tasks
          .filter((task) => task.id !== id)
          .map((task) => ({
            ...task,
            dependsOn: task.dependsOn.filter((dep) => dep !== id),
          })),
      },
    }));
  }, []);

  const addPhase = useCallback((name: string): string => {
    const id = `p_${Math.random().toString(36).slice(2, 8)}`;
    setData((prev) => ({
      ...prev,
      plan: {
        ...prev.plan,
        phases: [...prev.plan.phases, { id, title: { es: name, de: name, en: name } }],
      },
    }));
    return id;
  }, []);

  const setStartDate = useCallback((startDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return;
    setData((prev) => ({ ...prev, plan: { ...prev.plan, startDate } }));
  }, []);

  const replacePlan = useCallback((plan: Plan) => {
    setData((prev) => ({ ...prev, plan }));
  }, []);

  const reset = useCallback(() => {
    const plan = clone(defaultPlan);
    plan.startDate = todayIso();
    setData((prev) => ({ ...prev, plan }));
  }, []);

  const spans = useMemo(() => schedule(data.plan), [data.plan]);

  return {
    lang: data.lang,
    plan: data.plan,
    spans,
    setLang,
    setPlan,
    patchTask,
    setStatus,
    addTask,
    deleteTask,
    addPhase,
    setStartDate,
    replacePlan,
    reset,
  };
}

export type Store = ReturnType<typeof useStore>;
