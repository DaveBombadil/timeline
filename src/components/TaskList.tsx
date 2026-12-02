import { useEffect, useMemo, useState } from "react";
import type { Lang, Plan, Span } from "../data/types";
import { addDays, formatDate, isoOf, pick, relationsOf } from "../data/types";
import type { Strings } from "../data/ui";
import { Check, Chevron, Lock, Pencil, Plus, Warning } from "./Icons";
import { TaskPeek } from "./TaskPeek";

export function TaskList({
  plan,
  spans,
  lang,
  s,
  selected,
  onSelect,
  onToggle,
  onAddTask,
  onInfoToggle,
}: {
  plan: Plan;
  spans: Record<string, Span>;
  lang: Lang;
  s: Strings;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onAddTask: (phaseId: string) => void;
  onInfoToggle: (id: string, index: number) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const relations = useMemo(() => relationsOf(plan), [plan]);
  const expandedTask = plan.tasks.find((task) => task.id === expandedId) ?? null;

  const toggleDetails = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const closeDetails = () => setExpandedId(null);

  useEffect(() => {
    if (!expandedId) return;
    const onOutside = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(".peek, .grow__peek, .lrow__peek")) return;
      setExpandedId(null);
    };
    document.addEventListener("click", onOutside);
    return () => document.removeEventListener("click", onOutside);
  }, [expandedId]);

  if (plan.tasks.length === 0) {
    return (
      <section className="panel">
        <div className="empty">
          <h2>{s.emptyTitle}</h2>
          <p>{s.emptyText}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel" aria-label={s.list}>
      {plan.phases.map((phase) => {
        const tasks = plan.tasks.filter((task) => task.phaseId === phase.id);
        if (tasks.length === 0) return null;
        const done = tasks.filter((task) => task.status === "done").length;
        return (
          <div className="listgroup" key={phase.id}>
            <div className="listgroup__head">
              <h3>{pick(phase.title, lang) || s.phase}</h3>
              <span className="listgroup__count">
                {done}/{tasks.length}
              </span>
              <button
                type="button"
                className="btn btn--tiny"
                onClick={() => onAddTask(phase.id)}
                aria-label={`${s.newTask} · ${pick(phase.title, lang)}`}
              >
                <Plus size={14} />
                <span>{s.newTask}</span>
              </button>
            </div>

            {tasks.map((task) => {
              const span = spans[task.id] ?? { start: 0, end: 1 };
              const from = formatDate(isoOf(addDays(plan.startDate, span.start)), lang, false);
              const to = formatDate(
                isoOf(addDays(plan.startDate, Math.max(span.end, span.start + 1))),
                lang,
                false,
              );
              const blocked = relations.get(task.id)?.blocked ?? false;
              const open = expandedId === task.id;
              return (
                <div
                  key={task.id}
                  className="lrow"
                  data-status={task.status}
                  data-blocked={blocked ? "true" : undefined}
                  data-active={open ? "true" : undefined}
                  data-selected={selected === task.id ? "true" : undefined}
                  data-task-id={task.id}
                >
                    <button
                      type="button"
                      className="tick tick--lg"
                      role="checkbox"
                      aria-checked={task.status === "done"}
                      aria-label={pick(task.title, lang)}
                      onClick={() => onToggle(task.id)}
                      data-status={task.status}
                    >
                      {task.status === "done" && <Check size={13} />}
                    </button>

                    <button type="button" className="lrow__main" onClick={() => onSelect(task.id)}>
                      <span className="lrow__title">
                        <span className="lrow__text">{pick(task.title, lang)}</span>
                        {blocked && (
                          <span
                            className="lrow__lock"
                            role="img"
                            aria-label={s.blocked}
                            title={s.blocked}
                          >
                            <Lock size={13} />
                          </span>
                        )}
                        {task.warning && <Warning size={14} />}
                      </span>
                      <span className="lrow__meta">
                        <span>{from} → {to}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.durationDays === 0 ? s.milestone : s.days(task.durationDays)}</span>
                        {task.status === "skipped" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{s.statusSkipped}</span>
                          </>
                        )}
                      </span>
                    </button>

                    <span
                      className="lrow__status"
                      data-status={task.status}
                      data-blocked={blocked ? "true" : undefined}
                      title={blocked ? s.blockedHint(relations.get(task.id)?.blockedBy.filter((item) => item.status === "pending").length ?? 0) : undefined}
                    >
                      {blocked
                        ? s.blocked
                        : task.status === "done"
                          ? s.statusDone
                          : task.status === "skipped"
                            ? s.statusSkipped
                            : s.statusPending}
                    </span>

                    <button
                      type="button"
                      className="lrow__peek"
                      aria-expanded={open}
                      aria-controls={`task-detail-${task.id}`}
                      aria-label={open ? s.hideDetails : s.viewDetails}
                      title={open ? s.hideDetails : s.viewDetails}
                      onClick={() => toggleDetails(task.id)}
                    >
                      <Chevron size={15} />
                    </button>

                    <button
                      type="button"
                      className="lrow__edit"
                      onClick={() => onSelect(task.id)}
                      aria-label={`${s.edit}: ${pick(task.title, lang)}`}
                    >
                      <Pencil size={15} />
                    </button>
                </div>
              );
            })}
          </div>
        );
      })}

      <TaskPeek
        task={expandedTask}
        plan={plan}
        lang={lang}
        s={s}
        onEdit={onSelect}
        onToggleInfo={onInfoToggle}
        onClose={closeDetails}
      />
    </section>
  );
}
