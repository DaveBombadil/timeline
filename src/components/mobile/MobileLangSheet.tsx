import type { Lang } from "../../data/types";
import { LANGS } from "../../data/types";
import type { Strings } from "../../data/ui";
import { X } from "../Icons";
import { MobileSheet } from "./MobileSheet";

export function MobileLangSheet({
  open,
  onClose,
  s,
  lang,
  onLang,
}: {
  open: boolean;
  onClose: () => void;
  s: Strings;
  lang: Lang;
  onLang: (lang: Lang) => void;
}) {
  return (
    <MobileSheet open={open} onClose={onClose} label={s.languageLabel} variant="auto">
      <header className="m-sheet__head">
        <div>
          <span className="overline">{s.appSub}</span>
          <h2>{s.languageLabel}</h2>
        </div>
        <button type="button" className="iconbtn" onClick={onClose} aria-label={s.close}>
          <X />
        </button>
      </header>

      <div className="m-sheet__body">
        <div className="seg m-seg--fill" role="group" aria-label={s.languageLabel}>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              className="seg__btn"
              aria-pressed={code === lang}
              onClick={() => {
                onLang(code);
                onClose();
              }}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </MobileSheet>
  );
}
