import type { Lang } from "../../data/types";
import { formatDate } from "../../data/types";
import type { Strings } from "../../data/ui";
import { ListIcon, More, Plus, Share, Timeline } from "../Icons";

export function MobileBar({
  s,
  lang,
  done,
  total,
  startDate,
  endDate,
  onMenu,
  onLangOpen,
  onShare,
}: {
  s: Strings;
  lang: Lang;
  done: number;
  total: number;
  startDate: string;
  endDate: string;
  onMenu: () => void;
  onLangOpen: () => void;
  onShare: () => void;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <header className="m-bar">
      <span className="m-bar__mark" aria-hidden="true">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
          <path
            d="M3 17l6-8 4 5 3-4 5 7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="6.5" r="2" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      </span>

      <span className="m-bar__title">
        <strong>{s.appName}</strong>
        <small>
          {formatDate(startDate, lang, false)} – {formatDate(endDate, lang, false)}
        </small>
      </span>

      <span
        className="m-bar__progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={s.progress(done, total)}
      >
        <span className="m-ring" style={{ ["--p" as string]: `${pct * 3.6}deg` }} />
        <span className="m-bar__count">
          <b>{done}</b>/{total}
        </span>
      </span>

      <button
        type="button"
        className="m-langbtn"
        onClick={onLangOpen}
        aria-haspopup="dialog"
        aria-label={`${s.languageLabel}: ${lang.toUpperCase()}`}
      >
        {lang.toUpperCase()}
      </button>

      <button
        type="button"
        className="m-iconbtn m-iconbtn--share"
        onClick={onShare}
        aria-label={s.shareLink}
        title={s.shareLink}
      >
        <Share size={19} />
      </button>

      <button type="button" className="m-iconbtn" onClick={onMenu} aria-label={s.openMenu}>
        <More />
      </button>
    </header>
  );
}

export function MobileNav({
  s,
  view,
  onView,
  onAdd,
}: {
  s: Strings;
  view: "gantt" | "list";
  onView: (view: "gantt" | "list") => void;
  onAdd: () => void;
}) {
  return (
    <nav className="m-nav" aria-label={s.viewLabel}>
      <button
        type="button"
        className="m-nav__tab"
        aria-pressed={view === "gantt"}
        onClick={() => onView("gantt")}
      >
        <Timeline size={21} />
        <span>{s.gantt}</span>
      </button>

      <button type="button" className="m-nav__add" onClick={onAdd} aria-label={s.newTask}>
        <Plus size={24} />
      </button>

      <button
        type="button"
        className="m-nav__tab"
        aria-pressed={view === "list"}
        onClick={() => onView("list")}
      >
        <ListIcon size={21} />
        <span>{s.list}</span>
      </button>
    </nav>
  );
}
