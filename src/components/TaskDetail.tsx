import type { Lang, Plan, Task, Text } from "../data/types";
import { pick } from "../data/types";
import type { Strings } from "../data/ui";
import type { ReactNode } from "react";
import { Link as LinkIcon, Lock, Pencil, Warning, X } from "./Icons";

function statusLabel(task: Task, s: Strings): string {
  if (task.status === "done") return s.statusDone;
  if (task.status === "skipped") return s.statusSkipped;
  return s.statusPending;
}

export function InfoChecklist({
  info,
  done,
  lang,
  onToggle,
}: {
  info: Text[];
  done?: boolean[];
  lang: Lang;
  onToggle: (index: number) => void;
}) {
  return (
    <ul className="infolist infolist--check">
      {info.map((item, index) => {
        const checked = done?.[index] ?? false;
        return (
          <li key={index} data-checked={checked}>
            <label>
              <input type="checkbox" checked={checked} onChange={() => onToggle(index)} />
              <span>{pick(item, lang)}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function RelationRow({ task, lang, s }: { task: Task; lang: Lang; s: Strings }) {
  return (
    <li className="rel" data-status={task.status}>
      <span className="rel__dot" />
      <span className="rel__name">{pick(task.title, lang)}</span>
      <span className="rel__state">{statusLabel(task, s)}</span>
    </li>
  );
}

/** Read-only task sheet: documents, links and direct dependency relations. */
export function TaskDetail({
  task,
  plan,
  lang,
  s,
  onEdit,
  onToggleInfo,
  onClose,
  showEdit = true,
  meta,
}: {
  task: Task;
  plan: Plan;
  lang: Lang;
  s: Strings;
  onEdit: () => void;
  onToggleInfo: (index: number) => void;
  onClose: () => void;
  showEdit?: boolean;
  meta?: ReactNode;
}) {
  const byId = new Map(plan.tasks.map((item) => [item.id, item]));
  const blockedBy = task.dependsOn
    .map((dep) => byId.get(dep))
    .filter((item): item is Task => Boolean(item));
  const blocks = plan.tasks.filter((item) => item.dependsOn.includes(task.id));
  const pendingBlockers = blockedBy.filter((item) => item.status === "pending").length;
  const blocked = task.status === "pending" && pendingBlockers > 0;
  const info = task.info ?? [];
  const infoDoneCount = info.reduce(
    (count, _, index) => count + (task.infoDone?.[index] ? 1 : 0),
    0,
  );
  const warning = task.warning ? pick(task.warning, lang) : "";
  const description = task.description ? pick(task.description, lang) : "";

  return (
    <div className="tdetail">
      <header className="tdetail__head">
        <div className="tdetail__heading">
          <span className="overline">{s.task}</span>
          <h3 className="tdetail__title" title={pick(task.title, lang)}>
            {pick(task.title, lang)}
          </h3>
          {meta}
        </div>
        <button
          type="button"
          className="iconbtn tdetail__close"
          onClick={onClose}
          aria-label={s.close}
        >
          <X />
        </button>
      </header>
      <div className="tdetail__body">
        <div className="tdetail__main">
        {warning && (
          <p className="tdetail__warning">
            <Warning size={14} />
            <span>{warning}</span>
          </p>
        )}

        {description && (
          <div className="tdetail__block">
            <span className="tdetail__label">{s.description}</span>
            <p>{description}</p>
          </div>
        )}

        <div className="tdetail__block">
          <span className="tdetail__label">
            {s.info}
            {info.length > 0 ? ` · ${infoDoneCount}/${info.length}` : ""}
          </span>
          {info.length > 0 ? (
            <InfoChecklist
              info={info}
              done={task.infoDone}
              lang={lang}
              onToggle={onToggleInfo}
            />
          ) : (
            <p className="muted">{s.noInfo}</p>
          )}
        </div>

        {task.links && task.links.length > 0 && (
          <div className="tdetail__block">
            <span className="tdetail__label">{s.links}</span>
            <ul className="linklist">
              {task.links.map((link) => (
                <li key={link.url}>
                  <LinkIcon size={13} />
                  <a href={link.url} target="_blank" rel="noreferrer noopener">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <aside className="tdetail__side">
        {blocked && (
          <p className="tdetail__blocked">
            <Lock size={14} />
            <span>{s.blockedHint(pendingBlockers)}</span>
          </p>
        )}

        <div className="tdetail__block">
          <span className="tdetail__label">{s.dependsOn}</span>
          {blockedBy.length > 0 ? (
            <ul className="rellist">
              {blockedBy.map((item) => (
                <RelationRow key={item.id} task={item} lang={lang} s={s} />
              ))}
            </ul>
          ) : (
            <p className="muted">{s.noDeps}</p>
          )}
        </div>

        <div className="tdetail__block tdetail__block--accent">
          <span className="tdetail__label tdetail__label--accent">
            {s.blocks}
            {blocks.length > 0 && <span className="tagcount">{blocks.length}</span>}
          </span>
          {blocks.length > 0 ? (
            <ul className="rellist">
              {blocks.map((item) => (
                <RelationRow key={item.id} task={item} lang={lang} s={s} />
              ))}
            </ul>
          ) : (
            <p className="muted">{s.noBlocks}</p>
          )}
        </div>

        {showEdit && (
          <div>
            <button type="button" className="btn btn--tiny" onClick={onEdit}>
              <Pencil size={13} />
              {s.edit}
            </button>
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}
