import type { Lang } from "../../data/types";
import { LANGS, formatDate } from "../../data/types";
import type { Strings } from "../../data/ui";
import { Check, Download, Reset, Share, Upload, X } from "../Icons";
import { MobileSheet } from "./MobileSheet";

export function MobileMenu({
  open,
  onClose,
  s,
  lang,
  onLang,
  done,
  total,
  startDate,
  endDate,
  onStartDate,
  onImport,
  onExport,
  onShare,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  s: Strings;
  lang: Lang;
  onLang: (lang: Lang) => void;
  done: number;
  total: number;
  startDate: string;
  endDate: string;
  onStartDate: (value: string) => void;
  onImport: () => void;
  onExport: () => void;
  onShare: () => void;
  onReset: () => void;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <MobileSheet open={open} onClose={onClose} label={s.menu} variant="auto">
      <header className="m-sheet__head">
        <div>
          <span className="overline">{s.appSub}</span>
          <h2>{s.menu}</h2>
        </div>
        <button type="button" className="iconbtn" onClick={onClose} aria-label={s.close}>
          <X />
        </button>
      </header>

      <div className="m-sheet__body m-menu">
        <div className="m-menu__summary">
          <span
            className="m-ring m-ring--lg"
            style={{ ["--p" as string]: `${pct * 3.6}deg` }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-label={s.progress(done, total)}
          />
          <div>
            <strong>{s.progress(done, total)}</strong>
            <small>
              {formatDate(startDate, lang, false)} – {formatDate(endDate, lang, false)}
            </small>
          </div>
        </div>

        <div className="m-menu__group">
          <span className="m-label">{s.languageLabel}</span>
          <div className="seg m-seg--fill" role="group" aria-label={s.languageLabel}>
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

        <label className="m-menu__group">
          <span className="m-label">{s.startDateLabel}</span>
          <input
            className="input m-date"
            type="date"
            value={startDate}
            onChange={(event) => onStartDate(event.target.value)}
          />
        </label>

        <div className="m-menu__rows">
          <button
            type="button"
            onClick={() => {
              onImport();
              onClose();
            }}
          >
            <Upload size={17} />
            <span>{s.importMd}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onExport();
              onClose();
            }}
          >
            <Download size={17} />
            <span>{s.exportMd}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onShare();
              onClose();
            }}
          >
            <Share size={17} />
            <span>{s.shareLink}</span>
          </button>
          <button type="button" className="is-danger" onClick={onReset}>
            <Reset size={17} />
            <span>{s.reset}</span>
          </button>
        </div>
      </div>

      <footer className="m-sheet__foot">
        <span className="m-autosave">
          <Check size={13} />
          {s.autosave}
        </span>
      </footer>
    </MobileSheet>
  );
}
