import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const DURATION = 400;

export function Collapse({
  open,
  className = "",
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      // oxlint-disable-next-line react/set-state-in-effect
      setMounted(true);
      const openTimer = window.setTimeout(() => setShown(true), 20);
      return () => window.clearTimeout(openTimer);
    }

    // oxlint-disable-next-line react/set-state-in-effect
    setShown(false);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setMounted(false);
    }, DURATION);

    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [open]);

  if (!open && !mounted) return null;

  return (
    <div
      className={`collapse ${className}`.trim()}
      data-open={shown}
      inert={!shown}
      aria-hidden={!shown}
    >
      <div className="collapse__inner">{children}</div>
    </div>
  );
}
