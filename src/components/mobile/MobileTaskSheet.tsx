import { useEffect, useMemo, useState } from "react";
import type { Lang, Plan, Task } from "../../data/types";
import { addDays, formatDate, isoOf, pick, relationsOf, schedule } from "../../data/types";
import type { Strings } from "../../data/ui";
import { Check, Lock, Pencil } from "../Icons";
import { TaskDetail } from "../TaskDetail";
import { MobileSheet } from "./MobileSheet";

export function MobileTaskSheet({
  task,
  plan,
  lang,
  s,
  inert,
  onClose,
  onEdit,
  onToggle,
  onInfoToggle,
}: {
  task: Task | null;
  plan: Plan;
  lang: Lang;
  s: Strings;
  inert?: boolean;
  onClose: () => void;
  onEdit: (id: string) => void;
  onToggle: (id: string) => void;
  onInfoToggle: (taskId: string, index: number) => void;
}) {
  const [last, setLast] = useState<Task | null>(task);
  const spans = useMemo(() => schedule(plan), [plan]);
  const relations = useMemo(() => relationsOf(plan), [plan]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (task) setLast(task);
  }, [task]);

  const current = task ?? last;
  if (!current) return null;

  const span = spans[current.id] ?? { start: 0, end: 0 };
  const blocked = relations.get(current.id)?.blocked ?? false;
  const from = formatDate(isoOf(addDays(plan.startDate, span.start)), lang, false);
  const to = formatDate(
    isoOf(addDays(plan.startDate, Math.max(span.end, span.start))),
    lang,
    false,
  );
  const statusLabel =
    current.status === "done"
      ? s.statusDone
      : current.status === "skipped"
        ? s.statusSkipped
        : s.statusPending;

  return (
    <MobileSheet
      open={Boolean(task)}
      onClose={onClose}
      label={pick(current.title, lang)}
      variant="tall"
      inert={inert}
    >
      <div className="m-sheet__body m-sheet__body--flush">
        <TaskDetail
          task={current}
          plan={plan}
          lang={lang}
          s={s}
          showEdit={false}
          meta={
            <span className="m-tmeta">
              <span className="m-pill" data-status={current.status}>
                {statusLabel}
              </span>
              <span>
                {from} → {to}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {current.durationDays === 0 ? s.milestone : s.days(current.durationDays)}
              </span>
              {blocked && (
                <span className="m-tmeta__blocked">
                  <Lock size={11} />
                  {s.blocked}
                </span>
              )}
            </span>
          }
          onEdit={() => onEdit(current.id)}
          onToggleInfo={(index) => onInfoToggle(current.id, index)}
          onClose={onClose}
        />
      </div>

      <footer className="m-sheet__foot m-actions">
        <button type="button" className="btn m-ghost" onClick={() => onEdit(current.id)}>
          <Pencil size={15} />
          {s.edit}
        </button>
        <button
          type="button"
          className={`btn m-primary ${current.status === "done" ? "m-primary--quiet" : ""}`}
          onClick={() => onToggle(current.id)}
        >
          <Check size={15} />
          {current.status === "done" ? s.reopen : s.complete}
        </button>
      </footer>
    </MobileSheet>
  );
}
