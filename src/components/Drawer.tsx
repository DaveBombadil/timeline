import { useEffect, useRef, useState } from "react";
import type { Lang, Plan, Status, Task, Text } from "../data/types";
import { LANGS, pick } from "../data/types";
import type { Strings } from "../data/ui";
import { Check, Link as LinkIcon, Lock, Trash, Warning, X } from "./Icons";
import { InfoChecklist, RelationRow } from "./TaskDetail";

type TextField = "title" | "description" | "owner" | "warning";

export function Drawer({
  task,
  plan,
  lang,
  s,
  onClose,
  onSave,
  onDelete,
  onAddPhase,
  modal = true,
}: {
  task: Task;
  plan: Plan;
  lang: Lang;
  s: Strings;
  onClose: () => void;
  onSave: (task: Task) => void;
  onDelete: (id: string) => void;
  onAddPhase: (name: string) => string;
  modal?: boolean;
}) {
  const [draft, setDraft] = useState<Task>(() => JSON.parse(JSON.stringify(task)) as Task);
  const [editLang, setEditLang] = useState<Lang>(lang);
  const [drag, setDrag] = useState(0);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  const dragStart = useRef<number | null>(null);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  /* Switching tasks keeps the panel mounted, so the slide-in only plays when
     the editor opens; the draft follows the task now on show. */
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setDraft((current) =>
      current.id === task.id ? current : (JSON.parse(JSON.stringify(task)) as Task),
    );
    panelRef.current?.querySelector(".drawer__body")?.scrollTo({ top: 0 });
    // Only the id matters: edits come through onSave and must not reset the draft.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const update = (next: Task) => {
    setDraft(next);
    onSave(next);
  };

  const setField = (field: TextField, value: string) => {
    update({
      ...draft,
      [field]: { ...(draft[field] ?? {}), [editLang]: value } as Text,
    });
  };

  const others = plan.tasks.filter((item) => item.id !== task.id);
  const blocks = plan.tasks.filter((item) => item.dependsOn.includes(task.id));
  const blockers = draft.dependsOn
    .map((id) => plan.tasks.find((item) => item.id === id))
    .filter((item): item is Task => Boolean(item));
  const pendingBlockers = blockers.filter((item) => item.status === "pending").length;
  const blocked = draft.status === "pending" && pendingBlockers > 0;

  const toggleInfo = (index: number) => {
    const info = draft.info ?? [];
    if (index < 0 || index >= info.length) return;
    const done = info.map((_, i) => Boolean(draft.infoDone?.[i]));
    done[index] = !done[index];
    update({ ...draft, infoDone: done });
  };

  return (
    <div className="drawer" role="dialog" aria-modal={modal ? "true" : undefined} aria-labelledby="drawer-title">
      <button type="button" className="drawer__scrim" onClick={onClose} aria-label={s.close} />
      <div
        className="drawer__panel"
        ref={panelRef}
        tabIndex={-1}
        style={
          drag
            ? { transform: `translateY(${drag}px)`, transition: "none", animation: "none" }
            : undefined
        }
      >
        <div
          className="drawer__handle"
          aria-hidden="true"
          onPointerDown={(event) => {
            dragStart.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (dragStart.current === null) return;
            setDrag(Math.max(0, event.clientY - dragStart.current));
          }}
          onPointerUp={() => {
            if (drag > 84) onClose();
            setDrag(0);
            dragStart.current = null;
          }}
          onPointerCancel={() => {
            setDrag(0);
            dragStart.current = null;
          }}
        >
          <span />
        </div>
        <header className="drawer__head">
          <div>
            <span className="overline">{s.task}</span>
            <h2 id="drawer-title" className="drawer__title">
              {pick(draft.title, editLang) || s.newTask}
            </h2>
          </div>
          <button type="button" className="iconbtn" onClick={onClose} aria-label={s.close}>
            <X />
          </button>
        </header>

        <div className="drawer__body">
          <div className="langtabs" role="group" aria-label={s.languageOfContent}>
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                className="langtabs__btn"
                aria-pressed={editLang === code}
                onClick={() => setEditLang(code)}
              >
                {code.toUpperCase()}
                {draft.title?.[code]?.trim() ? "" : " ·"}
              </button>
            ))}
            <span className="langtabs__hint">{s.languageOfContent}</span>
          </div>

          {blocked && (
            <p className="drawer__blocked">
              <Lock size={14} />
              <span>{s.blockedHint(pendingBlockers)}</span>
            </p>
          )}

          <label className="field">
            <span className="field__label">{s.task}</span>
            <input
              className="input"
              value={draft.title?.[editLang] ?? ""}
              onChange={(event) => setField("title", event.target.value)}
              placeholder={pick(draft.title, editLang)}
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span className="field__label">{s.phase}</span>
              <select
                className="input"
                value={draft.phaseId}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "__new") {
                    const name = window.prompt(s.newPhaseName);
                    if (name?.trim()) {
                      const id = onAddPhase(name.trim());
                      update({ ...draft, phaseId: id });
                    }
                    return;
                  }
                  update({ ...draft, phaseId: value });
                }}
              >
                {plan.phases.map((phase) => (
                  <option key={phase.id} value={phase.id}>
                    {pick(phase.title, editLang)}
                  </option>
                ))}
                <option value="__new">+ {s.newPhase}</option>
              </select>
            </label>

            <label className="field field--narrow">
              <span className="field__label">{s.duration}</span>
              <div className="numwrap">
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={365}
                  value={draft.durationDays}
                  onChange={(event) =>
                    update({
                      ...draft,
                      durationDays: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                />
                <span className="numwrap__unit">{s.day}</span>
              </div>
            </label>
          </div>

          <div className="chips">
            {[0, 3, 7, 14, 30].map((days) => (
              <button
                key={days}
                type="button"
                className="chipbtn"
                aria-pressed={draft.durationDays === days}
                onClick={() => update({ ...draft, durationDays: days })}
              >
                {days === 0 ? s.milestone : s.days(days)}
              </button>
            ))}
          </div>

          <div className="field">
            <span className="field__label">{s.status}</span>
            <div className="seg seg--full">
              {(
                [
                  ["pending", s.statusPending],
                  ["done", s.statusDone],
                  ["skipped", s.statusSkipped],
                ] as Array<[Status, string]>
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="seg__btn"
                  aria-pressed={draft.status === value}
                  onClick={() => update({ ...draft, status: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span className="field__label">{s.description}</span>
            <textarea
              className="input input--area"
              rows={6}
              value={draft.description?.[editLang] ?? ""}
              onChange={(event) => setField("description", event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field__label">{s.owner}</span>
            <input
              className="input"
              value={draft.owner?.[editLang] ?? ""}
              onChange={(event) => setField("owner", event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field__label field__label--warn">
              <Warning size={14} />
              {s.warning}
            </span>
            <textarea
              className="input input--area input--warn"
              rows={3}
              value={draft.warning?.[editLang] ?? ""}
              onChange={(event) => setField("warning", event.target.value)}
            />
          </label>

          <div className="field">
            <span className="field__label">{s.dependsEdit}</span>
            <p className="muted">{s.dependsHint}</p>
            <div className="deps">
              {others.length === 0 && <p className="muted">{s.noDeps}</p>}
              {others.map((item) => {
                const checked = draft.dependsOn.includes(item.id);
                return (
                  <label key={item.id} className="dep" data-checked={checked}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        update({
                          ...draft,
                          dependsOn: checked
                            ? draft.dependsOn.filter((dep) => dep !== item.id)
                            : [...draft.dependsOn, item.id],
                        })
                      }
                    />
                    <span className="dep__dot" data-status={item.status} aria-hidden="true" />
                    <span>{pick(item.title, editLang)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {blocks.length > 0 && (
            <div className="field field--blocks">
              <span className="field__label">
                {s.blocks}
                <span className="tagcount">{blocks.length}</span>
              </span>
              <ul className="rellist">
                {blocks.map((item) => (
                  <RelationRow key={item.id} task={item} lang={editLang} s={s} />
                ))}
              </ul>
            </div>
          )}

          {draft.info && draft.info.length > 0 && (
            <div className="field">
              <span className="field__label">{s.info}</span>
              <InfoChecklist
                info={draft.info}
                done={draft.infoDone}
                lang={editLang}
                onToggle={toggleInfo}
              />
            </div>
          )}

          {draft.links && draft.links.length > 0 && (
            <div className="field">
              <span className="field__label">{s.links}</span>
              <ul className="linklist">
                {draft.links.map((link) => (
                  <li key={link.url}>
                    <LinkIcon size={13} />
                    <a href={link.url} target="_blank" rel="noreferrer noopener">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <footer className="drawer__foot">
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              if (window.confirm(s.deleteConfirm)) {
                onDelete(task.id);
                onClose();
              }
            }}
          >
            <Trash size={15} />
            {s.delete}
          </button>
          <div className="drawer__foot-right">
            <span className="drawer__autosave">
              <Check size={13} />
              {s.autosave}
            </span>
            <button type="button" className="btn" onClick={onClose}>
              {s.close}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
