import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import type { Lang, Plan, Span, Status, Task, Text } from "../../data/types";
import {
  addDays,
  daysBetween,
  formatDate,
  isoOf,
  pick,
  planSpan,
  relationsOf,
  todayIso,
} from "../../data/types";
import type { Strings } from "../../data/ui";
import { Chevron, Link as LinkIcon, ListIcon, Lock, Warning } from "../Icons";
import type { PhaseBlock } from "../../lib/mobileTimeline";
import { buildPhaseBlocks, monthMarks, weekMarks } from "../../lib/mobileTimeline";

type Zoom = "plan" | "month" | "week";

const HEAD_H = 36;
const PHASE_H = 32;
const ROW_H = 48;
const ZOOM_PX: Record<Exclude<Zoom, "plan">, number> = { month: 8.6, week: 22 };

/* The frozen name column grows with the screen: wide in landscape, still usable on a small phone. */
const NAMES_WIDE = 210;
const NAMES_DEFAULT = 156;
const NAMES_COMPACT = 140;
const MIN_LABEL_W = 96;
const MAX_LABEL_W = 320;
const CHART_MIN_W = 150;
const LABEL_KEY = "matrona-mobile-label-w";

const STATUS_COLOR: Record<Status, string> = {
  pending: "#2c6b9e",
  done: "#1e7a57",
  skipped: "#8b99a4",
};

export function MobileTimeline({
  plan,
  spans,
  lang,
  s,
  onSelect,
}: {
  plan: Plan;
  spans: Record<string, Span>;
  lang: Lang;
  s: Strings;
  onSelect: (id: string) => void;
}) {
  const [zoom, setZoom] = useState<Zoom>("plan");
  const [deps, setDeps] = useState(true);
  const [names, setNames] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [width, setWidth] = useState(390);
  const [pulse, setPulse] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [customW, setCustomW] = useState<number | null>(() => {
    try {
      const raw = window.localStorage.getItem(LABEL_KEY);
      const value = raw ? Number(raw) : Number.NaN;
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  });
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pendingCenter = useRef<number | null>(null);
  const pulseTimer = useRef<number | null>(null);
  const dragStart = useRef<{ x: number; w: number } | null>(null);
  const lastW = useRef(0);

  const totalDays = Math.max(planSpan(plan) + 1, 30);
  const defaultW = width >= 600 ? NAMES_WIDE : width < 360 ? NAMES_COMPACT : NAMES_DEFAULT;
  const maxW = Math.max(MIN_LABEL_W, Math.min(MAX_LABEL_W, width - CHART_MIN_W));
  const labelW = names
    ? Math.min(Math.max(customW ?? defaultW, MIN_LABEL_W), maxW)
    : 0;
  const months = useMemo(
    () => monthMarks(plan.startDate, totalDays, lang),
    [plan.startDate, totalDays, lang],
  );
  const weeks = useMemo(() => weekMarks(plan.startDate, totalDays), [plan.startDate, totalDays]);
  const blocks = useMemo(() => buildPhaseBlocks(plan, spans), [plan, spans]);
  const relations = useMemo(() => relationsOf(plan), [plan]);

  const today = todayIso();
  const todayOffset = (() => {
    const diff = daysBetween(plan.startDate, new Date(`${today}T00:00:00`));
    return diff >= 0 && diff <= totalDays ? diff : null;
  })();

  const viewport = Math.max(width - labelW, 150);
  const px =
    zoom === "plan"
      ? Math.max(1.1, (viewport - 8) / totalDays)
      : ZOOM_PX[zoom];
  const track = zoom === "plan" ? Math.max(viewport - 8, 40) : Math.max(totalDays * px, viewport - 8);
  const contentW = labelW + track;
  const weekVisible = zoom !== "plan" && 7 * px >= 34;

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /* Keep the day under the viewport centre when the scale or the name column changes. */
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const day = pendingCenter.current;
    if (day === null) {
      if (zoom === "plan") el.scrollLeft = 0;
      return;
    }
    pendingCenter.current = null;
    const nextPx =
      zoom === "plan" ? Math.max(1.1, (el.clientWidth - labelW - 8) / totalDays) : ZOOM_PX[zoom];
    el.scrollLeft = Math.max(0, day * nextPx - (el.clientWidth - labelW) / 2);
  }, [zoom, labelW, width, totalDays]);

  useEffect(
    () => () => {
      if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current);
    },
    [],
  );

  const flash = () => {
    setPulse(true);
    if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse(false), 1200);
  };

  const changeZoom = (next: Zoom) => {
    if (next === zoom) return;
    const el = scrollerRef.current;
    if (el) {
      /* Coming from the whole plan, open the detailed scales at today (or the start). */
      pendingCenter.current =
        zoom === "plan"
          ? (todayOffset ?? 0)
          : (el.scrollLeft + (el.clientWidth - labelW) / 2) / px;
    }
    setZoom(next);
  };

  const toggleNames = () => {
    const el = scrollerRef.current;
    if (el) {
      pendingCenter.current = (el.scrollLeft + (el.clientWidth - labelW) / 2) / px;
    }
    setNames((value) => !value);
  };

  const goToday = () => {
    if (todayOffset === null) return;
    const el = scrollerRef.current;
    if (!el) return;
    flash();
    if (zoom === "plan") return;
    el.scrollTo({
      left: Math.max(0, todayOffset * px - (el.clientWidth - labelW) / 2),
      behavior: "smooth",
    });
  };

  const rememberWidth = (value: number) => {
    try {
      window.localStorage.setItem(LABEL_KEY, String(Math.round(value)));
    } catch {
      /* storage can be unavailable */
    }
  };

  const applyWidth = (value: number, persist: boolean) => {
    const next = Math.min(Math.max(value, MIN_LABEL_W), maxW);
    setCustomW(next);
    lastW.current = next;
    if (persist) rememberWidth(next);
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragStart.current = { x: event.clientX, w: labelW };
    lastW.current = labelW;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    applyWidth(dragStart.current.w + (event.clientX - dragStart.current.x), false);
  };

  const endResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    dragStart.current = null;
    setDragging(false);
    rememberWidth(lastW.current || labelW);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const cancelResize = () => {
    if (!dragStart.current) return;
    dragStart.current = null;
    setDragging(false);
  };

  const keyResize = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Home") {
      event.preventDefault();
      setCustomW(null);
      try {
        window.localStorage.removeItem(LABEL_KEY);
      } catch {
        /* ignore */
      }
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.shiftKey ? 24 : 8;
    applyWidth(labelW + (event.key === "ArrowRight" ? step : -step), true);
  };

  const title = (text: Text) => pick(text, lang) || "—";

  /* Row positions in the canvas; hidden rows of collapsed phases do not take space. */
  const layout = useMemo(() => {
    let y = HEAD_H;
    const rowY = new Map<string, number>();
    const phases: Array<{
      block: PhaseBlock;
      rows: Array<{ task: Task; span: Span }>;
      isCollapsed: boolean;
    }> = [];

    for (const block of blocks) {
      const isCollapsed = collapsed.has(block.id);
      y += PHASE_H;
      const rows: Array<{ task: Task; span: Span }> = [];
      if (!isCollapsed) {
        for (const task of block.tasks) {
          const span = spans[task.id] ?? { start: 0, end: 0 };
          rowY.set(task.id, y + ROW_H / 2);
          y += ROW_H;
          rows.push({ task, span });
        }
      }
      phases.push({ block, rows, isCollapsed });
    }

    return { phases, rowY, bodyH: Math.max(y - HEAD_H, ROW_H) + 14 };
  }, [blocks, spans, collapsed]);

  const arrows = useMemo(() => {
    if (!deps) return [];
    const byId = new Map(plan.tasks.map((task) => [task.id, task]));
    const out: { key: string; d: string; status: Status }[] = [];
    for (const phase of layout.phases) {
      for (const row of phase.rows) {
        const task = row.task;
        for (const depId of task.dependsOn) {
          const dep = byId.get(depId);
          const depY = layout.rowY.get(depId);
          const taskY = layout.rowY.get(task.id);
          if (!dep || depY === undefined || taskY === undefined) continue;
          const x1 = labelW + (spans[depId]?.end ?? 0) * px;
          const x2 = labelW + row.span.start * px;
          const y1 = depY - HEAD_H;
          const y2 = taskY - HEAD_H;
          const d =
            x2 >= x1 + 16
              ? `M ${x1} ${y1} H ${x1 + 8} V ${y2} H ${x2}`
              : `M ${x1} ${y1} H ${x1 + 10} V ${y2} H ${x2}`;
          out.push({ key: `${depId}-${task.id}`, d, status: dep.status });
        }
      }
    }
    return out;
  }, [deps, layout, plan.tasks, spans, labelW, px]);

  if (plan.tasks.length === 0) {
    return (
      <div className="m-empty">
        <h2>{s.emptyTitle}</h2>
        <p>{s.emptyText}</p>
      </div>
    );
  }

  return (
    <section
      className="m-gantt"
      aria-label={s.gantt}
      style={{ ["--m-label-w" as string]: `${labelW}px` }}
    >
      <div className="m-gantt__top">
        <div className="m-zoom" role="group" aria-label={s.zoom}>
          <button type="button" aria-pressed={zoom === "plan"} onClick={() => changeZoom("plan")}>
            {s.zoomPlan}
          </button>
          <button type="button" aria-pressed={zoom === "month"} onClick={() => changeZoom("month")}>
            {s.zoomMonth}
          </button>
          <button type="button" aria-pressed={zoom === "week"} onClick={() => changeZoom("week")}>
            {s.zoomWeek}
          </button>
        </div>

        <button
          type="button"
          className="m-tool"
          aria-pressed={names}
          aria-label={s.names}
          title={s.names}
          onClick={toggleNames}
        >
          <ListIcon size={17} />
        </button>
        <button
          type="button"
          className="m-tool"
          aria-pressed={deps}
          aria-label={s.dependencies}
          title={s.dependencies}
          onClick={() => setDeps((value) => !value)}
        >
          <LinkIcon size={17} />
        </button>

        {todayOffset !== null && (
          <button type="button" className="m-todaybtn" onClick={goToday} aria-label={s.goToday}>
            <i aria-hidden="true" />
            {s.today}
          </button>
        )}
      </div>

      <div className="m-gantt__body">
        <div className="m-gantt__scroll" ref={scrollerRef}>
          <div className="m-gantt__canvas" style={{ width: contentW }}>
          <div className="m-gantt__head" style={{ height: HEAD_H }}>
            {names && (
              <div className="m-gantt__corner" style={{ width: labelW }}>
                {s.columns}
              </div>
            )}
            <div
              className="m-gantt__months"
              data-tier={weekVisible ? "two" : undefined}
              style={{ width: track }}
            >
              {months.map((month, index) => {
                const w = month.days * px;
                const showYear =
                  (index === 0 || month.year !== months[index - 1]?.year) && w >= 56;
                return (
                  <div
                    key={month.key}
                    className="m-gantt__month"
                    style={{ left: month.offset * px, width: w }}
                  >
                    {w >= 34 && (
                      <span>
                        {month.label}
                        {showYear ? ` ${month.year}` : ""}
                      </span>
                    )}
                  </div>
                );
              })}
              {weekVisible &&
                weeks.map((week) => (
                  <span key={week.key} className="m-gantt__week" style={{ left: week.offset * px }}>
                    {week.day}
                  </span>
                ))}
              {todayOffset !== null && (
                <span
                  className="m-gantt__headtoday"
                  data-pulse={pulse ? "true" : undefined}
                  style={{ left: todayOffset * px }}
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          <div
            className="m-gantt__grid"
            style={{ top: HEAD_H, height: layout.bodyH, width: contentW }}
            aria-hidden="true"
          >
            {months.slice(1).map((month) => (
              <i
                key={`m-${month.key}`}
                className="m-gantt__gridline"
                style={{ left: labelW + month.offset * px }}
              />
            ))}
            {weekVisible &&
              weeks.map((week) => (
                <i
                  key={`w-${week.key}`}
                  className="m-gantt__gridline m-gantt__gridline--week"
                  style={{ left: labelW + week.offset * px }}
                />
              ))}
          </div>

          {layout.phases.map(({ block, rows, isCollapsed }, index) => (
            <div className="m-gantt__group" key={block.id}>
              <div
                className="m-pgh"
                style={{ top: HEAD_H, height: PHASE_H }}
                data-collapsed={isCollapsed ? "true" : undefined}
                role="button"
                tabIndex={0}
                aria-expanded={!isCollapsed}
                aria-label={`${title(block.title)} · ${block.done}/${block.tasks.length}`}
                onClick={() =>
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    if (next.has(block.id)) next.delete(block.id);
                    else next.add(block.id);
                    return next;
                  })
                }
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  event.currentTarget.click();
                }}
              >
                <span className="m-pgh__cap" style={{ maxWidth: Math.max(width - 16, 240) }}>
                  <span className="m-pgh__num" style={{ background: block.color }}>
                    {index + 1}
                  </span>
                  <span className="m-pgh__name">{title(block.title)}</span>
                  <span className="m-pgh__count">
                    {block.done}/{block.tasks.length}
                  </span>
                  <Chevron size={13} />
                </span>
                <span
                  className="m-pgh__band"
                  style={{
                    left: labelW + block.from * px,
                    width: Math.max((block.to - block.from) * px, 6),
                    background: block.color,
                  }}
                  aria-hidden="true"
                />
              </div>

              {rows.map(({ task, span }) => {
                const milestone = span.end === span.start;
                const blocked = relations.get(task.id)?.blocked ?? false;
                const from = formatDate(isoOf(addDays(plan.startDate, span.start)), lang, false);
                const barLeft = span.start * px;
                const barWidth = Math.max((span.end - span.start) * px, 6);
                const dur = task.durationDays === 0 ? s.milestone : `${task.durationDays}${s.dayUnit}`;

                return (
                  <div
                    key={task.id}
                    className="m-grow"
                    style={{ height: ROW_H }}
                    data-status={task.status}
                    data-blocked={blocked ? "true" : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label={`${title(task.title)} · ${from} · ${dur}${
                      blocked ? ` · ${s.blocked}` : ""
                    }`}
                    onClick={() => onSelect(task.id)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      onSelect(task.id);
                    }}
                  >
                    {names && (
                      <span
                        className="m-grow__label"
                        style={{
                          width: labelW,
                          borderLeftColor: blocked ? "#96601c" : STATUS_COLOR[task.status],
                        }}
                      >
                        <span className="m-grow__title">{title(task.title)}</span>
                        <span className="m-grow__meta">
                          <span>{from}</span>
                          <span>·</span>
                          <span>{dur}</span>
                          {blocked && <Lock size={10} />}
                          {task.warning && <Warning size={10} />}
                        </span>
                      </span>
                    )}

                    <span className="m-grow__track" style={{ width: track }}>
                      {milestone ? (
                        <span
                          className="m-gantt__ms"
                          data-status={task.status}
                          data-blocked={blocked ? "true" : undefined}
                          style={{ left: barLeft }}
                        />
                      ) : (
                        <span
                          className="m-gantt__bar"
                          data-status={task.status}
                          data-blocked={blocked ? "true" : undefined}
                          style={{ left: barLeft, width: barWidth }}
                        >
                          {barWidth >= 44 && <span>{task.durationDays}{s.dayUnit}</span>}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}

          {deps && arrows.length > 0 && (
            <svg
              className="m-gantt__deps"
              style={{ top: HEAD_H }}
              width={contentW}
              height={layout.bodyH}
              aria-hidden="true"
            >
              <defs>
                {(["pending", "done", "skipped"] as Status[]).map((status) => (
                  <marker
                    key={status}
                    id={`mg-arrow-${status}`}
                    viewBox="0 0 8 8"
                    refX="8"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    markerUnits="userSpaceOnUse"
                    orient="auto"
                  >
                    <path
                      d="M0 0L8 4L0 8z"
                      fill={
                        status === "done"
                          ? "#4f9474"
                          : status === "skipped"
                            ? "#9aa9b4"
                            : "#b0453a"
                      }
                    />
                  </marker>
                ))}
              </defs>
              {arrows.map((arrow) => (
                <path
                  key={arrow.key}
                  d={arrow.d}
                  data-status={arrow.status}
                  markerEnd={`url(#mg-arrow-${arrow.status})`}
                />
              ))}
            </svg>
          )}

          {todayOffset !== null && (
            <span
              className="m-gantt__today"
              data-pulse={pulse ? "true" : undefined}
              style={{ left: labelW + todayOffset * px, top: HEAD_H, height: layout.bodyH }}
              aria-hidden="true"
            />
          )}
          </div>
        </div>

        {names && (
          <div
            className="m-gantt__resizer"
            role="separator"
            aria-orientation="vertical"
            aria-label={s.resizeNames}
            aria-valuemin={MIN_LABEL_W}
            aria-valuemax={Math.round(maxW)}
            aria-valuenow={Math.round(labelW)}
            tabIndex={0}
            title={s.resizeNames}
            data-dragging={dragging ? "true" : undefined}
            style={{ left: labelW }}
            onPointerDown={startResize}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={cancelResize}
            onKeyDown={keyResize}
          >
            <span className="m-gantt__grip" aria-hidden="true" />
          </div>
        )}
      </div>
    </section>
  );
}
