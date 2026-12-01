import type { Lang } from "../data/types";
import { LANGS, formatDate } from "../data/types";
import type { Strings } from "../data/ui";
import { Calendar, Download, Plus, Reset, Share, Upload } from "./Icons";

export type View = "gantt" | "list";

export function Toolbar({
  s,
  lang,
  onLang,
  view,
  onView,
  done,
  total,
  startDate,
  onStartDate,
  endDate,
  onNewTask,
  onImport,
  onExport,
  onShare,
  onReset,
}: {
  s: Strings;
  lang: Lang;
  onLang: (lang: Lang) => void;
  view: View;
  onView: (view: View) => void;
  done: number;
  total: number;
  startDate: string;
  onStartDate: (value: string) => void;
  endDate: string;
  onNewTask: () => void;
  onImport: () => void;
  onExport: () => void;
  onShare: () => void;
  onReset: () => void;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <header className="bar">
      <div className="bar__inner">
        <div className="bar__row">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M3 17l6-8 4 5 3-4 5 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="17.5" cy="6.5" r="2" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </span>
            <span className="brand__text">
              <strong>{s.appName}</strong>
              <small>{s.appSub}</small>
            </span>
          </div>

          <div className="seg" role="group" aria-label={s.viewLabel}>
            <button
              type="button"
              className="seg__btn"
              aria-pressed={view === "gantt"}
              onClick={() => onView("gantt")}
            >
              {s.gantt}
            </button>
            <button
              type="button"
              className="seg__btn"
              aria-pressed={view === "list"}
              onClick={() => onView("list")}
            >
              {s.list}
            </button>
          </div>

          <div className="seg seg--lang" role="group" aria-label={s.languageLabel}>
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                className="seg__btn"
                aria-pressed={code === lang}
                onClick={() => onLang(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="bar__row bar__row--sub">
          <div className="stats">
            <span
              className="ring"
              style={{ ["--p" as string]: `${pct * 3.6}deg` }}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-label={s.progress(done, total)}
            />
            <span className="stats__main">{s.progress(done, total)}</span>
            <label className="datefield">
              <Calendar size={15} />
              <span className="datefield__label">{s.startDateLabel}</span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => onStartDate(event.target.value)}
              />
            </label>
            <span className="stats__range">
              {formatDate(startDate, lang, false)} — {formatDate(endDate, lang)}
            </span>
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={onNewTask}
              aria-label={s.newTask}
              title={s.newTask}
            >
              <Plus size={15} />
              <span>{s.newTask}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={onImport}
              aria-label={s.importMd}
              title={s.importMd}
            >
              <Upload size={15} />
              <span>{s.importMd}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={onExport}
              aria-label={s.exportMd}
              title={s.exportMd}
            >
              <Download size={15} />
              <span>{s.exportMd}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={onShare}
              aria-label={s.shareLink}
              title={s.shareLink}
            >
              <Share size={15} />
              <span>{s.shareLink}</span>
            </button>
            <button type="button" className="btn btn--icon" onClick={onReset} title={s.reset} aria-label={s.reset}>
              <Reset size={15} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
