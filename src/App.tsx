import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Plan } from "./data/types";
import { addDays, isoOf, pick, planSpan, progressOf } from "./data/types";
import { IMAGE_URL, strings } from "./data/ui";
import { downloadMarkdown } from "./lib/markdown";
import { clearShareLink, encodeShareLink, hasShareHash, readShareLink } from "./lib/share";
import { useStore } from "./lib/store";
import { useIsMobile } from "./lib/useIsMobile";
import { Toolbar } from "./components/Toolbar";
import type { View } from "./components/Toolbar";
import { Gantt } from "./components/Gantt";
import type { Zoom } from "./components/Gantt";
import { TaskList } from "./components/TaskList";
import { Drawer } from "./components/Drawer";
import { ImportDialog } from "./components/ImportDialog";
import { ShareDialog } from "./components/ShareDialog";
import { Check } from "./components/Icons";
import { MobileBar, MobileNav } from "./components/mobile/MobileChrome";
import { MobileLangSheet } from "./components/mobile/MobileLangSheet";
import { MobileMenu } from "./components/mobile/MobileMenu";
import { MobileTaskList } from "./components/mobile/MobileTaskList";
import { MobileTaskSheet } from "./components/mobile/MobileTaskSheet";
import { MobileTimeline } from "./components/mobile/MobileTimeline";

export default function App() {
  const store = useStore();
  const { plan, spans, lang } = store;
  const s = strings[lang];
  const mobile = useIsMobile();

  const [view, setView] = useState<View>("gantt");
  const [zoom, setZoom] = useState<Zoom>("normal");
  const [selected, setSelected] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [lastPhaseId, setLastPhaseId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [incoming, setIncoming] = useState<Plan | null>(null);
  const [leaving, setLeaving] = useState<Plan["tasks"][number] | null>(null);
  const lastSelected = useRef<string | null>(null);
  const tasksRef = useRef(plan.tasks);
  const [toast, setToast] = useState<string | null>(null);

  const counts = progressOf(plan);
  const endIso = useMemo(
    () => isoOf(addDays(plan.startDate, planSpan(plan))),
    [plan],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let active = true;
    const read = () => {
      void readShareLink().then((plan) => {
        if (!active) return;
        if (plan) {
          setIncoming(plan);
        } else if (hasShareHash()) {
          clearShareLink();
          showToast(s.shareInvalid);
        }
      });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => {
      active = false;
      window.removeEventListener("hashchange", read);
    };
  }, [s, showToast]);

  useEffect(() => {
    tasksRef.current = plan.tasks;
  }, [plan.tasks]);

  /* Switching tasks stacks the new panel on top of the one being left, like a
     card laid over another, so the slide-in plays even with a panel open. */
  useEffect(() => {
    const previous = lastSelected.current;
    lastSelected.current = selected;
    if (!previous || !selected || previous === selected) return;
    const task = tasksRef.current.find((item) => item.id === previous);
    // oxlint-disable-next-line react/set-state-in-effect
    if (task) setLeaving(task);
  }, [selected]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 520);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  /* Desktop: the rest of the app stays usable while a task is open. Clicking
     another task switches straight to it; clicking a non-interactive spot
     closes the open task. */
  useEffect(() => {
    if (mobile || !selected) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target) return;
      if (target.closest(".drawer__panel")) return;
      if (
        target.closest(
          "button, a, input, select, textarea, label, [role='button'], [role='checkbox']",
        )
      ) {
        return;
      }
      setSelected(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [mobile, selected]);

  const handleShare = useCallback(async () => {
    let url: string;
    try {
      url = await encodeShareLink(plan);
    } catch {
      showToast(s.shareError);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast(s.shareCopied);
    } catch {
      window.prompt(s.shareCopyManual, url);
    }
  }, [plan, s, showToast]);

  const selectedTask = plan.tasks.find((task) => task.id === selected);
  const detailTask = plan.tasks.find((task) => task.id === detailId) ?? null;
  const editTask = plan.tasks.find((task) => task.id === editId) ?? null;
  const drawerTask = mobile ? editTask : selectedTask;

  const handleToggle = (id: string) => {
    const task = plan.tasks.find((item) => item.id === id);
    if (!task) return;
    store.setStatus(id, task.status === "done" ? "pending" : "done");
  };

  const handleInfoToggle = (taskId: string, index: number) => {
    const task = plan.tasks.find((item) => item.id === taskId);
    if (!task?.info || index < 0 || index >= task.info.length) return;
    const current = task.infoDone ?? [];
    const next = task.info.map((_, i) => (i === index ? !current[i] : Boolean(current[i])));
    store.patchTask(taskId, { infoDone: next });
  };

  const handleNewTask = () => {
    const phaseId =
      selectedTask?.phaseId ?? plan.phases[0]?.id ?? "";
    if (!phaseId) return;
    const id = store.addTask(phaseId);
    setSelected(id);
  };

  const handleAddInPhase = (phaseId: string) => {
    const id = store.addTask(phaseId);
    setSelected(id);
  };

  const handleMobileAdd = () => {
    const phaseId = lastPhaseId ?? plan.phases[0]?.id;
    if (!phaseId) return;
    const id = store.addTask(phaseId);
    setDetailId(null);
    setEditId(id);
  };

  const openDetail = (id: string) => {
    const task = plan.tasks.find((item) => item.id === id);
    if (task) setLastPhaseId(task.phaseId);
    setDetailId(id);
  };

  const closeDrawer = () => {
    if (mobile) setEditId(null);
    else setSelected(null);
  };

  const handleReset = () => {
    if (!window.confirm(s.resetConfirm)) return;
    store.reset();
    setMenuOpen(false);
    showToast(s.reset);
  };

  if (mobile) {
    const overlayOpen = Boolean(detailTask || drawerTask || menuOpen || langOpen || importOpen || incoming);

    return (
      <>
        <div
          className={`app app--mobile ${view === "gantt" ? "app--mobile--chart" : ""}`}
          inert={overlayOpen ? true : undefined}
        >
          <div className="bg" aria-hidden="true">
            <img src={IMAGE_URL} alt="" />
          </div>

          <MobileBar
            s={s}
            lang={lang}
            done={counts.done}
            total={counts.total}
            startDate={plan.startDate}
            endDate={endIso}
            onMenu={() => setMenuOpen(true)}
            onLangOpen={() => setLangOpen(true)}
            onShare={handleShare}
          />

          <main className={view === "gantt" ? "m-main m-main--chart" : "m-main m-main--list"}>
            {view === "gantt" ? (
              <MobileTimeline
                plan={plan}
                spans={spans}
                lang={lang}
                s={s}
                onSelect={openDetail}
              />
            ) : (
              <MobileTaskList
                plan={plan}
                spans={spans}
                lang={lang}
                s={s}
                onSelect={openDetail}
                onToggle={handleToggle}
              />
            )}
          </main>

          <MobileNav s={s} view={view} onView={setView} onAdd={handleMobileAdd} />
        </div>

        <MobileTaskSheet
          task={detailTask}
          plan={plan}
          lang={lang}
          s={s}
          inert={Boolean(editId || importOpen || incoming)}
          onClose={() => setDetailId(null)}
          onEdit={setEditId}
          onToggle={handleToggle}
          onInfoToggle={handleInfoToggle}
        />

        <MobileMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          s={s}
          lang={lang}
          onLang={store.setLang}
          done={counts.done}
          total={counts.total}
          startDate={plan.startDate}
          endDate={endIso}
          onStartDate={store.setStartDate}
          onImport={() => setImportOpen(true)}
          onExport={() => {
            downloadMarkdown(plan, lang);
            showToast(s.exportMd);
          }}
          onShare={handleShare}
          onReset={handleReset}
        />

        <MobileLangSheet
          open={langOpen}
          onClose={() => setLangOpen(false)}
          s={s}
          lang={lang}
          onLang={store.setLang}
        />

        {drawerTask && (
          <Drawer
            key={drawerTask.id}
            task={drawerTask}
            plan={plan}
            lang={lang}
            s={s}
            onClose={closeDrawer}
            onSave={(task) => {
              store.patchTask(task.id, task);
            }}
            onDelete={store.deleteTask}
            onAddPhase={store.addPhase}
          />
        )}

        {importOpen && (
          <ImportDialog
            s={s}
            startDate={plan.startDate}
            onClose={() => setImportOpen(false)}
            onImport={(next) => {
              store.replacePlan(next);
              showToast(s.importOk);
            }}
            onExport={() => downloadMarkdown(plan, lang)}
          />
        )}

        {incoming && (
          <ShareDialog
            plan={incoming}
            lang={lang}
            s={s}
            onImport={() => {
              store.replacePlan(incoming);
              clearShareLink();
              setIncoming(null);
              showToast(s.importOk);
            }}
            onClose={() => {
              clearShareLink();
              setIncoming(null);
            }}
          />
        )}

        <div
          className="toast"
          data-visible={toast ? "true" : "false"}
          role="status"
          aria-live="polite"
        >
          {toast}
        </div>
      </>
    );
  }

  return (
    <div className="app">
      <div className="bg" aria-hidden="true">
        <img src={IMAGE_URL} alt="" />
      </div>

      <div className="chrome" inert={importOpen || incoming ? true : undefined}>
      <Toolbar
        s={s}
        lang={lang}
        onLang={store.setLang}
        view={view}
        onView={setView}
        done={counts.done}
        total={counts.total}
        startDate={plan.startDate}
        onStartDate={store.setStartDate}
        endDate={endIso}
        onNewTask={handleNewTask}
        onImport={() => setImportOpen(true)}
        onExport={() => {
          downloadMarkdown(plan, lang);
          showToast(s.exportMd);
        }}
        onShare={handleShare}
        onReset={() => {
          if (window.confirm(s.resetConfirm)) {
            store.reset();
            showToast(s.reset);
          }
        }}
      />

      <main className="main">
        <div className="shell">
          {view === "gantt" ? (
            <Gantt
              plan={plan}
              spans={spans}
              lang={lang}
              s={s}
              selected={selected}
              zoom={zoom}
              onZoom={setZoom}
              onSelect={setSelected}
              onToggle={handleToggle}
              onAddTask={handleAddInPhase}
              onInfoToggle={handleInfoToggle}
            />
          ) : (
            <TaskList
              plan={plan}
              spans={spans}
              lang={lang}
              s={s}
              selected={selected}
              onSelect={setSelected}
              onToggle={handleToggle}
              onAddTask={handleAddInPhase}
              onInfoToggle={handleInfoToggle}
            />
          )}

          <footer className="foot">
            <span>
              <Check size={13} />
              {s.saveFirst}
            </span>
            <span className="foot__sep" aria-hidden="true" />
            <span>{pick({ es: "Actualizado el 1 de diciembre de 2026", de: "Aktualisiert am 1. Dezember 2026", en: "Updated 1 December 2026" }, lang)}</span>
            <span className="foot__sep" aria-hidden="true" />
            <span>
              {pick(
                {
                  es: "Guía orientativa: no sustituye la respuesta oficial del Ministerio ni del Colegio.",
                  de: "Orientierungshilfe: ersetzt nicht die offizielle Auskunft des Ministeriums oder der Kammer.",
                  en: "Guidance only: it does not replace the official answer from the Ministry or the chamber.",
                },
                lang,
              )}
            </span>
          </footer>
        </div>
      </main>
      </div>

      {leaving && (
        <Drawer
          task={leaving}
          plan={plan}
          lang={lang}
          s={s}
          modal={false}
          ghost
          onClose={() => undefined}
          onSave={() => undefined}
          onDelete={() => undefined}
          onAddPhase={() => ""}
        />
      )}

      {selectedTask && (
        <Drawer
          key={selectedTask.id}
          task={selectedTask}
          plan={plan}
          lang={lang}
          s={s}
          modal={false}
          onClose={() => setSelected(null)}
          onSave={(task) => {
            store.patchTask(task.id, task);
          }}
          onDelete={store.deleteTask}
          onAddPhase={store.addPhase}
        />
      )}

      {importOpen && (
        <ImportDialog
          s={s}
          startDate={plan.startDate}
          onClose={() => setImportOpen(false)}
          onImport={(next) => {
            store.replacePlan(next);
            showToast(s.importOk);
          }}
          onExport={() => downloadMarkdown(plan, lang)}
        />
      )}

      {incoming && (
        <ShareDialog
          plan={incoming}
          lang={lang}
          s={s}
          onImport={() => {
            store.replacePlan(incoming);
            clearShareLink();
            setIncoming(null);
            showToast(s.importOk);
          }}
          onClose={() => {
            clearShareLink();
            setIncoming(null);
          }}
        />
      )}

      <div className="toast" data-visible={toast ? "true" : "false"} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
