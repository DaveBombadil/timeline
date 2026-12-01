import { useEffect, useRef, useState } from "react";
import type { Plan } from "../data/types";
import type { Strings } from "../data/ui";
import type { ImportReport } from "../lib/markdown";
import { parseMarkdown } from "../lib/markdown";
import { Check, Chevron, Download, Upload, X } from "./Icons";
import { Collapse } from "./Collapse";

export function ImportDialog({
  s,
  startDate,
  onClose,
  onImport,
  onExport,
}: {
  s: Strings;
  startDate: string;
  onClose: () => void;
  onImport: (plan: Plan) => void;
  onExport: () => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [parsed, setParsed] = useState<Plan | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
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

  const analyse = (value: string) => {
    setText(value);
    setError("");
    setReport(null);
    setParsed(null);
    if (!value.trim()) return;
    try {
      const result = parseMarkdown(value);
      setParsed(result.plan);
      setReport(result.report);
    } catch {
      setError(s.importError);
    }
  };

  const readFile = async (file: File) => {
    const content = await file.text();
    analyse(content);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
      <button type="button" className="drawer__scrim" onClick={onClose} aria-label={s.close} />
      <div className="modal__panel" ref={panelRef} tabIndex={-1}>
        <header className="modal__head">
          <div>
            <span className="overline">{s.importMd}</span>
            <h2 id="import-title" className="modal__title">
              {s.importTitle}
            </h2>
          </div>
          <button type="button" className="iconbtn" onClick={onClose} aria-label={s.close}>
            <X />
          </button>
        </header>

        <p className="modal__hint">{s.importHint}</p>

        <section className="guide" aria-labelledby="format-title">
          <div className="guide__intro">
            <span className="overline" id="format-title">
              {s.importFormatTitle}
            </span>
            <p>{s.importFormatLead}</p>
          </div>
          <ul className="guide__list">
            <li>
              <code>{s.importGuidePhaseLine}</code> {s.importGuidePhase}
            </li>
            <li>
              <code>{s.importGuideTaskLine}</code> {s.importGuideTask}
            </li>
            <li>
              <code>{s.importGuideFieldLine}</code> {s.importGuideField}
            </li>
          </ul>
          <p>{s.importGuideLabels}</p>
          <p className="guide__rules">{s.importGuideRules}</p>
          <div className="guide__more">
            <button
              type="button"
              className="guide__toggle"
              aria-expanded={showTemplate}
              onClick={() => setShowTemplate((value) => !value)}
            >
              <Chevron size={13} />
              {s.importGuideExample}
            </button>
            <Collapse open={showTemplate}>
              <pre>
                <code>{s.importTemplate}</code>
              </pre>
              <div className="guide__actions">
                <button
                  type="button"
                  className="btn btn--tiny"
                  onClick={() => analyse(s.importTemplate)}
                >
                  {s.importGuideFill}
                </button>
              </div>
            </Collapse>
          </div>
        </section>

        <div className="modal__tools">
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={15} />
            {s.importChoose}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,.txt"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
          <button type="button" className="btn" onClick={onExport}>
            <Download size={15} />
            {s.exportMd}
          </button>
        </div>

        <textarea
          className="input input--code"
          rows={12}
          value={text}
          placeholder={s.importPlaceholder}
          onChange={(event) => analyse(event.target.value)}
          spellCheck={false}
        />

        {report && (
          <div className="preview">
            <strong>{s.importPreview(report.phases, report.tasks)}</strong>
            <span>{s.importLangs(report.languages.join(" · ") || "—")}</span>
          </div>
        )}
        {error && <p className="modal__error">{error}</p>}

        <footer className="modal__foot">
          <button type="button" className="btn" onClick={onClose}>
            {s.cancel}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!parsed}
            onClick={() => {
              if (!parsed) return;
              onImport({ ...parsed, startDate });
              onClose();
            }}
          >
            <Check />
            {s.importRun}
          </button>
        </footer>
      </div>
    </div>
  );
}
