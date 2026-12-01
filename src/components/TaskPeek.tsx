import { useEffect, useLayoutEffect, useState } from "react";
import { useRef } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { Lang, Plan, Task } from "../data/types";
import type { Strings } from "../data/ui";
import { TaskDetail } from "./TaskDetail";

const CLOSE_MS = 300;

export function TaskPeek({
  task,
  plan,
  lang,
  s,
  onEdit,
  onToggleInfo,
  onClose,
}: {
  task: Task | null;
  plan: Plan;
  lang: Lang;
  s: Strings;
  onEdit: (id: string) => void;
  onToggleInfo: (id: string, index: number) => void;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState<Task | null>(task);
  const [shown, setShown] = useState(false);
  const wasOpen = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ top: 96, pointer: 40 });
  const currentId = current?.id;

  useEffect(() => {
    if (task) {
      // oxlint-disable-next-line react/set-state-in-effect
      setCurrent(task);
      if (!wasOpen.current) {
        wasOpen.current = true;
        const timer = window.setTimeout(() => setShown(true), 20);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    wasOpen.current = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setShown(false);
    const timer = window.setTimeout(() => setCurrent(null), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [task]);

  useLayoutEffect(() => {
    if (!currentId) return;
    const update = () => {
      const card = cardRef.current;
      const height = card?.offsetHeight ?? 420;
      const vh = window.innerHeight;
      const visibleHeight = Math.min(height, vh - 32);
      const top = Math.max(16, (vh - visibleHeight) / 2);
      const row = Array.from(
        document.querySelectorAll<HTMLElement>("[data-task-id]"),
      ).find((el) => el.dataset.taskId === currentId);
      const rect = row?.getBoundingClientRect();
      const pointer = rect
        ? Math.min(
            Math.max(rect.top + rect.height / 2 - top, 26),
            Math.max(26, visibleHeight - 26),
          )
        : 40;
      // oxlint-disable-next-line react/set-state-in-effect
      setPos((prev) =>
        prev.top === top && prev.pointer === pointer ? prev : { top, pointer },
      );
    };
    update();
    const card = cardRef.current;
    const observer = card ? new ResizeObserver(update) : null;
    if (observer && card) observer.observe(card);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [currentId]);

  if (!current) return null;

  return createPortal(
    <div
      className={`peek ${shown ? "is-open" : ""}`}
      id={`task-detail-${current.id}`}
      style={
        {
          top: `${pos.top}px`,
          ["--pointer" as string]: `${pos.pointer}px`,
          ["--drop" as string]: `${-(pos.top + 8)}px`,
        } as CSSProperties
      }
    >
      <div className="peek__card" ref={cardRef}>
        <TaskDetail
          task={current}
          plan={plan}
          lang={lang}
          s={s}
          onEdit={() => onEdit(current.id)}
          onToggleInfo={(index) => onToggleInfo(current.id, index)}
          onClose={onClose}
        />
      </div>
    </div>,
    document.body,
  );
}
