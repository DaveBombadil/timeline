import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Lang, Plan, Span, Status, Text } from "../data/types";
import { addDays, daysBetween, pick, planSpan, relationsOf, todayIso } from "../data/types";
import type { Strings } from "../data/ui";
import { Check, Chevron, Lock, Plus } from "./Icons";
import { TaskPeek } from "./TaskPeek";

export type Zoom = "compact" | "normal" | "detail";

const PX: Record<Zoom, number> = { compact: 3, normal: 7, detail: 24 };

interface Arrow {
  key: string;
  d: string;
  status: Status;
}

const ARROW_FILL: Record<Status, string> = {
  pending: "#7393ab",
  done: "#4f9474",
  skipped: "#9aa9b4",
};

function locale(lang: Lang): string {
  return lang === "de" ? "de-DE" : lang === "es" ? "es-ES" : "en-GB";
}

function monthSegments(startIso: string, totalDays: number, lang: Lang) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = addDays(startIso, totalDays);
  const segments: { key: string; label: string; offset: number; width: number }[] = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  let guard = 0;

  while (cursor <= end && guard < 60) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const from = cursor < start ? start : cursor;
    const to = monthEnd > end ? end : monthEnd;
    if (to >= from) {
      segments.push({
        key: `${cursor.getFullYear()}-${cursor.getMonth()}`,
        label: new Intl.DateTimeFormat(locale(lang), { month: "short", year: "numeric" }).format(cursor),
        offset: daysBetween(startIso, from),
        width: Math.round((to.getTime() - from.getTime()) / 86400000) + 1,
      });
    }
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    guard += 1;
  }
  return segments;
}

function weekTicks(startIso: string, totalDays: number, lang: Lang) {
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return [];
  const firstMonday = (8 - (start.getDay() || 7)) % 7;
  const dayNumber = new Intl.DateTimeFormat(locale(lang), { day: "numeric" });
  const ticks: { key: string; offset: number; label: string }[] = [];
  for (let offset = firstMonday; offset <= totalDays; offset += 7) {
    ticks.push({ key: `w${offset}`, offset, label: dayNumber.format(addDays(startIso, offset)) });
  }
  return ticks;
}

export function Gantt({
  plan,
  spans,
  lang,
  s,
  selected,
  zoom,
  onZoom,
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
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onAddTask: (phaseId: string) => void;
  onInfoToggle: (id: string, index: number) => void;
}) {
  const raw = planSpan(plan);
  const totalDays = Math.max(raw + 1, 30);

  /* "Normal" stretches to the available width so the whole plan is visible at once. */
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 0, label: 318 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const css = getComputedStyle(document.documentElement);
      const label = Number.parseFloat(css.getPropertyValue("--label-w")) || 318;
      setBox({ w: el.clientWidth, label });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const avail = box.w;
  const fit = avail > 0 ? Math.floor((avail - box.label - 20) / totalDays) : 0;
  /* Normal fills the width; detail is always clearly wider (≥2×) and adds week marks. */
  const normalPx = Math.max(PX.normal, Math.min(fit, 18));
  const detailPx = Math.max(PX.detail, Math.round(normalPx * 2));
  const px = zoom === "normal" ? normalPx : zoom === "detail" ? detailPx : PX.compact;
  const segments = useMemo(
    () => monthSegments(plan.startDate, totalDays, lang),
    [plan.startDate, totalDays, lang],
  );
  const weeks = useMemo(
    () => (zoom === "detail" ? weekTicks(plan.startDate, totalDays, lang) : []),
    [zoom, plan.startDate, totalDays, lang],
  );

  const today = todayIso();
  const todayOffset = (() => {
    const diff = daysBetween(plan.startDate, new Date(`${today}T00:00:00`));
    return diff >= 0 && diff <= totalDays ? diff : null;
  })();

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showDeps, setShowDeps] = useState(true);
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

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef(new Map<string, HTMLElement>());
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [layoutTick, setLayoutTick] = useState(0);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const observer = new ResizeObserver(() => setLayoutTick((tick) => tick + 1));
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!showDeps) {
      // oxlint-disable-next-line react/set-state-in-effect
      setArrows([]);
      return;
    }
    const body = bodyRef.current;
    if (!body) return;
    const bodyRect = body.getBoundingClientRect();
    const byId = new Map(plan.tasks.map((task) => [task.id, task]));
    const next: Arrow[] = [];

    for (const task of plan.tasks) {
      const toEl = barRefs.current.get(task.id);
      if (!toEl) continue;
      const toRect = toEl.getBoundingClientRect();
      const y2 = toRect.top - bodyRect.top + toRect.height / 2;
      const x2 = box.label + (spans[task.id]?.start ?? 0) * px;

      for (const depId of task.dependsOn) {
        const dep = byId.get(depId);
        const fromEl = barRefs.current.get(depId);
        if (!dep || !fromEl) continue;
        const fromRect = fromEl.getBoundingClientRect();
        const y1 = fromRect.top - bodyRect.top + fromRect.height / 2;
        const x1 = box.label + (spans[depId]?.end ?? 0) * px;
        const d =
          x2 >= x1 + 16
            ? `M ${x1} ${y1} H ${x1 + 8} V ${y2} H ${x2}`
            : `M ${x1} ${y1} H ${x1 + 10} V ${y2} H ${x2}`;
        next.push({ key: `${depId}-${task.id}`, d, status: dep.status });
      }
    }

    /* Arrow geometry comes from measured DOM boxes, so it can only be set
       after layout; this is the bridge between layout and React state. */
    // oxlint-disable-next-line react/set-state-in-effect
    setArrows(next);
  }, [plan, spans, px, box.label, expandedId, showDeps, layoutTick]);

  const title = (text: Text) => pick(text, lang) || "—";

  return (
    <section className="panel panel--gantt" aria-label={s.gantt}>
      <div className="panel__head">
        <div>
          <h2 className="panel__title">{s.gantt}</h2>
          <p className="panel__hint">{s.helpBody}</p>
        </div>
        <div className="panel__tools">
          <label className="checkline">
            <input
              type="checkbox"
              checked={showDeps}
              onChange={(event) => setShowDeps(event.target.checked)}
            />
            <span>{s.dependencies}</span>
          </label>
          <div className="zoom" role="group" aria-label={s.zoom}>
            {(
              [
                ["compact", s.zoomCompact],
                ["normal", s.zoomNormal],
                ["detail", s.zoomDetail],
              ] as Array<[Zoom, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="zoom__btn"
                aria-pressed={zoom === key}
                onClick={() => onZoom(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className="gantt"
        style={{
          ["--px" as string]: `${px}px`,
          ["--track" as string]: `${px * totalDays}px`,
        }}
      >
        <div className="gantt__scroll" ref={scrollRef}>
          <div className="gantt__head">
            <div className="gantt__corner">{s.columns}</div>
            <div className="gantt__axis" style={{ width: px * totalDays }}>
              <div className="gantt__months">
                {segments.map((segment) => (
                  <div
                    key={segment.key}
                    className="gantt__month"
                    style={{ left: segment.offset * px, width: segment.width * px }}
                  >
                    {segment.width * px >= 46 && <span>{segment.label}</span>}
                  </div>
                ))}
              </div>
              {weeks.length > 0 && (
                <div className="gantt__weeks" aria-hidden="true">
                  {weeks.map((week) => (
                    <span key={week.key} style={{ left: week.offset * px }}>
                      {week.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="gantt__body" ref={bodyRef}>
            {plan.phases.map((phase) => {
              const phaseTasks = plan.tasks.filter((task) => task.phaseId === phase.id);
              const done = phaseTasks.filter((task) => task.status === "done").length;
              return (
                <div key={phase.id} className="gantt__group">
                  <div className="grow grow--phase">
                    <div className="grow__label grow__label--phase">
                      <span className="grow__phasename">{title(phase.title)}</span>
                      <span className="grow__phasecount">
                        {done}/{phaseTasks.length}
                      </span>
                      <button
                        type="button"
                        className="grow__add"
                        onClick={() => onAddTask(phase.id)}
                        aria-label={`${s.newTask} · ${title(phase.title)}`}
                        title={s.newTask}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="grow__track grow__track--phase" />
                  </div>

                  {phaseTasks.map((task) => {
                    const span = spans[task.id] ?? { start: 0, end: 0 };
                    const width = Math.max((span.end - span.start) * px, 0);
                    const milestone = span.end === span.start;
                    const open = expandedId === task.id;
                    const blocked = relations.get(task.id)?.blocked ?? false;
                    const setBar = (el: HTMLElement | null) => {
                      if (el) barRefs.current.set(task.id, el);
                      else barRefs.current.delete(task.id);
                    };
                    return (
                      <div
                        key={task.id}
                        className="grow"
                        data-status={task.status}
                        data-blocked={blocked ? "true" : undefined}
                        data-active={open ? "true" : undefined}
                        data-selected={selected === task.id ? "true" : undefined}
                        data-task-id={task.id}
                      >
                          <div className="grow__label">
                            <div className="grow__main">
                              <button
                                type="button"
                                className="tick"
                                role="checkbox"
                                aria-checked={task.status === "done"}
                                aria-label={title(task.title)}
                                onClick={() => onToggle(task.id)}
                                data-status={task.status}
                              >
                                {task.status === "done" && <Check size={12} />}
                              </button>
                              <button
                                type="button"
                                className="grow__title"
                                onClick={() => onSelect(task.id)}
                                title={title(task.title)}
                              >
                                {title(task.title)}
                              </button>
                            </div>
                            {blocked && (
                              <span
                                className="grow__lock"
                                role="img"
                                aria-label={s.blocked}
                                title={s.blocked}
                              >
                                <Lock size={12} />
                              </span>
                            )}
                            <span className="grow__dur">
                              {milestone ? s.milestone : `${task.durationDays}${s.dayUnit}`}
                            </span>
                            <button
                              type="button"
                              className="grow__peek"
                              aria-expanded={open}
                              aria-controls={`task-detail-${task.id}`}
                              aria-label={open ? s.hideDetails : s.viewDetails}
                              title={open ? s.hideDetails : s.viewDetails}
                              onClick={() => toggleDetails(task.id)}
                            >
                              <Chevron size={14} />
                            </button>
                          </div>
                          <div className="grow__track">
                            {milestone ? (
                              <button
                                type="button"
                                className="milestone"
                                ref={setBar}
                                style={{ left: span.start * px }}
                                onClick={() => onSelect(task.id)}
                                title={title(task.title)}
                                aria-label={title(task.title)}
                              />
                            ) : (
                              <button
                                type="button"
                                className="pbar"
                                ref={setBar}
                                style={{ left: span.start * px, width: Math.max(width, 6) }}
                                onClick={() => onSelect(task.id)}
                                title={`${title(task.title)} · ${task.durationDays} ${s.day}`}
                                aria-label={`${title(task.title)} · ${s.days(task.durationDays)}`}
                              >
                                {width > 54 && <span>{task.durationDays}{s.dayUnit}</span>}
                              </button>
                            )}
                          </div>
                        </div>
                    );
                  })}
                </div>
              );
            })}

            {todayOffset !== null && (
              <div className="gantt__today" style={{ left: `calc(var(--label-w) + ${todayOffset * px}px)` }}>
                <span>{s.today}</span>
              </div>
            )}

            {showDeps && arrows.length > 0 && (
              <svg className="gantt__deps" aria-hidden="true">
                <defs>
                  {(["pending", "done", "skipped"] as Status[]).map((status) => (
                    <marker
                      key={status}
                      id={`dep-arrow-${status}`}
                      viewBox="0 0 8 8"
                      refX="8"
                      refY="4"
                      markerWidth="7"
                      markerHeight="7"
                      markerUnits="userSpaceOnUse"
                      orient="auto"
                    >
                      <path d="M0 0L8 4L0 8z" fill={ARROW_FILL[status]} />
                    </marker>
                  ))}
                </defs>
                {arrows.map((arrow) => (
                  <path
                    key={arrow.key}
                    d={arrow.d}
                    data-status={arrow.status}
                    markerEnd={`url(#dep-arrow-${arrow.status})`}
                  />
                ))}
              </svg>
            )}
          </div>
        </div>
      </div>

      <div className="gantt__legend">
        <span><i className="key key--pending" />{s.statusPending}</span>
        <span><i className="key key--done" />{s.statusDone}</span>
        <span><i className="key key--skipped" />{s.statusSkipped}</span>
        <span><i className="key key--ms" />{s.milestone}</span>
        <span><Lock size={12} />{s.blocked}</span>
      </div>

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
