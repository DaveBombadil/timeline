import { useEffect, useRef } from "react";
import type { Lang, Plan } from "../data/types";
import { formatDate } from "../data/types";
import type { Strings } from "../data/ui";
import { Check, Share, X } from "./Icons";

export function ShareDialog({
  plan,
  lang,
  s,
  onImport,
  onClose,
}: {
  plan: Plan;
  lang: Lang;
  s: Strings;
  onImport: () => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);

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

  const done = plan.tasks.filter((task) => task.status === "done").length;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <button type="button" className="drawer__scrim" onClick={onClose} aria-label={s.close} />
      <div className="modal__panel modal__panel--compact" ref={panelRef} tabIndex={-1}>
        <header className="modal__head">
          <div>
            <span className="overline">{s.shareOverline}</span>
            <h2 id="share-title" className="modal__title">
              {s.shareTitle}
            </h2>
          </div>
          <button type="button" className="iconbtn" onClick={onClose} aria-label={s.close}>
            <X />
          </button>
        </header>

        <p className="modal__hint">{s.shareBody(plan.phases.length, plan.tasks.length, done)}</p>

        <p className="modal__meta">
          <Share size={13} />
          {s.startDateLabel}: {formatDate(plan.startDate, lang)}
        </p>

        <footer className="modal__foot">
          <button type="button" className="btn" onClick={onClose}>
            {s.shareDiscard}
          </button>
          <button type="button" className="btn btn--primary" onClick={onImport}>
            <Check />
            {s.shareImport}
          </button>
        </footer>
      </div>
    </div>
  );
}
