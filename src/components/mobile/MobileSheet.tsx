import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";

const EXIT_MS = 300;
const CLOSE_DRAG = 84;

/**
 * Bottom sheet for phone layouts: drag handle, tap-outside close, Escape and
 * a short exit animation. It stays mounted while closing so both states are
 * animated.
 */
export function MobileSheet({
  open,
  onClose,
  children,
  label,
  variant = "tall",
  inert,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  variant?: "auto" | "tall" | "full";
  inert?: boolean;
}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) {
      // oxlint-disable-next-line react/set-state-in-effect
      setMounted(true);
      const timer = window.setTimeout(() => setVisible(true), 20);
      return () => window.clearTimeout(timer);
    }
    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!visible) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("m-locked");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("m-locked");
      if (previous?.isConnected) previous.focus();
    };
  }, [visible]);

  if (!mounted) return null;

  const panelStyle: CSSProperties | undefined = drag
    ? { transform: `translateY(${drag}px)`, transition: "none" }
    : undefined;

  return createPortal(
    <div
      className="m-sheet"
      data-open={visible ? "true" : "false"}
      data-variant={variant}
      inert={inert ? true : undefined}
    >
      <button
        type="button"
        className="m-sheet__scrim"
        onClick={onClose}
        aria-label={label}
        tabIndex={-1}
      />
      <div
        className="m-sheet__panel"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={panelStyle}
      >
        <div
          className="m-sheet__grab"
          aria-hidden="true"
          onPointerDown={(event) => {
            startY.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (startY.current === null) return;
            setDrag(Math.max(0, event.clientY - startY.current));
          }}
          onPointerUp={() => {
            if (drag > CLOSE_DRAG) onClose();
            setDrag(0);
            startY.current = null;
          }}
          onPointerCancel={() => {
            setDrag(0);
            startY.current = null;
          }}
        >
          <span />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
