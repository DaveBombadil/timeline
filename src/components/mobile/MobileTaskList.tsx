import { useMemo, useState } from "react";
import type { Lang, Plan, Span, Task } from "../../data/types";
import { addDays, formatDate, isoOf, pick, relationsOf } from "../../data/types";
import type { Strings } from "../../data/ui";
import { Check, Lock, Warning } from "../Icons";
import { PHASE_COLORS } from "../../lib/mobileTimeline";

type Filter = "all" | "pending" | "done" | "blocked";

export function MobileTaskList({
  plan,
  spans,
  lang,
  s,
  onSelect,
  onToggle,
}: {
  plan: Plan;
  spans: Record<string, Span>;
  lang: Lang;
  s: Strings;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const relations = useMemo(() => relationsOf(plan), [plan]);
  const matches = (task: Task) => {
    if (filter === "pending") return task.status === "pending";
    if (filter === "done") return task.status === "done";
    if (filter === "blocked") return relations.get(task.id)?.blocked ?? false;
    return true;
  };
  const filters: Array<[Filter, string]> = [
    ["all", s.filterAll],
    ["pending", s.filterPending],
    ["done", s.filterDone],
    ["blocked", s.filterBlocked],
  ];

  if (plan.tasks.length === 0) {
    return (
      <div className="m-empty">
        <h2>{s.emptyTitle}</h2>
        <p>{s.emptyText}</p>
      </div>
    );
  }

  return (
    <div className="m-list">
      <div className="m-filters" role="group" aria-label={s.filterLabel}>
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="m-chip"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {plan.phases.map((phase, index) => {
        const tasks = plan.tasks.filter((task) => task.phaseId === phase.id);
        const shown = tasks.filter(matches);
        if (shown.length === 0) return null;
        const done = tasks.filter((task) => task.status === "done").length;
        const color = PHASE_COLORS[index % PHASE_COLORS.length];

        return (
          <section className="m-phase" key={phase.id} style={{ ["--pc" as string]: color }}>
            <header className="m-phase__head">
              <span className="m-phase__dot">{index + 1}</span>
              <span className="m-phase__name">{pick(phase.title, lang)}</span>
              <span className="m-phase__count">
                {done}/{tasks.length}
              </span>
              <span className="m-phase__bar" aria-hidden="true">
                <i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
              </span>
            </header>

            {shown.map((task) => {
              const span = spans[task.id] ?? { start: 0, end: 0 };
              const blocked = relations.get(task.id)?.blocked ?? false;
              const from = formatDate(isoOf(addDays(plan.startDate, span.start)), lang, false);
              const to = formatDate(
                isoOf(addDays(plan.startDate, Math.max(span.end, span.start))),
                lang,
                false,
              );

              return (
                <div className="m-row" key={task.id} data-status={task.status}>
                  <button
                    type="button"
                    className="m-check"
                    role="checkbox"
                    aria-checked={task.status === "done"}
                    aria-label={pick(task.title, lang)}
                    data-status={task.status}
                    onClick={() => onToggle(task.id)}
                  >
                    <span>{task.status === "done" && <Check size={13} />}</span>
                  </button>

                  <button type="button" className="m-row__open" onClick={() => onSelect(task.id)}>
                    <span className="m-row__title">
                      <span className="m-row__text">{pick(task.title, lang)}</span>
                      {task.warning && (
                        <span className="m-row__flag" aria-hidden="true">
                          <Warning size={13} />
                        </span>
                      )}
                    </span>
                    <span className="m-row__meta">
                      <span>
                        {from} → {to}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{task.durationDays === 0 ? s.milestone : s.days(task.durationDays)}</span>
                      {blocked && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="m-row__blocked">
                            <Lock size={11} />
                            {s.blocked}
                          </span>
                        </>
                      )}
                      {task.status === "skipped" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{s.statusSkipped}</span>
                        </>
                      )}
                    </span>
                  </button>
                </div>
              );
            })}
          </section>
        );
      })}

      {plan.tasks.every((task) => !matches(task)) && (
        <p className="m-empty m-empty--soft">{s.filterEmpty}</p>
      )}
    </div>
  );
}
