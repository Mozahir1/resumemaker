import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PAGE_SIZES, blankResume, sampleResume, uid } from './defaults';
import { DesignPanel } from './design/DesignPanel';
import { availableHeightPx, fitToPage } from './design/fit';
import { ContentPanel } from './editor/ContentPanel';
import { resumeToDocx, resumeToText } from './io/exporters';
import { ResumePage } from './render/ResumePage';
import { runChecks } from './review/checks';
import { ReviewPanel } from './review/ReviewPanel';
import { loadState, saveState, useHistory } from './store';
import type { Resume } from './types';
import { ImportModal } from './ui/ImportModal';
import { Preview } from './ui/Preview';
import { Toast, type ToastState } from './ui/primitives';
import { Toolbar } from './ui/Toolbar';
import { downloadBlob, fileBase, focusField, sectionIdForPath } from './util';

type Tab = 'content' | 'design' | 'review';

export default function App() {
  const boot = useMemo(loadState, []);
  const [docs, setDocs] = useState<Record<string, Resume>>(boot.docs);
  const hist = useHistory(boot.docs[boot.currentId]);
  const resume = hist.present;
  const { update, undo, redo } = hist;

  const [tab, setTab] = useState<Tab>('content');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [contentH, setContentH] = useState<number | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((message: string, action?: ToastState['action']) => setToast({ id: Date.now(), message, action }), []);
  const clearToast = useCallback(() => setToast(null), []);

  // ── autosave to this browser ──
  const latest = useRef({ docs, resume });
  latest.current = { docs, resume };
  useEffect(() => {
    const t = setTimeout(() => setDocs((prev) => ({ ...prev, [resume.id]: { ...resume, updatedAt: Date.now() } })), 400);
    return () => clearTimeout(t);
  }, [resume]);
  useEffect(() => saveState(docs, resume.id), [docs, resume.id]);
  useEffect(() => {
    const flush = () => saveState({ ...latest.current.docs, [latest.current.resume.id]: latest.current.resume }, latest.current.resume.id);
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);

  // ── measure how full the page is (re-runs when fonts load or anything reflows) ──
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => setContentH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);
  const fill = contentH === null ? null : contentH / availableHeightPx(resume.settings);
  const checks = useMemo(() => runChecks(resume, fill), [resume, fill]);
  const warnCount = checks.filter((c) => c.level === 'warn').length;

  // ── documents ──
  const openDoc = (r: Resume) => {
    setDocs((prev) => ({ ...prev, [resume.id]: resume, [r.id]: r }));
    hist.reset(r);
    setCollapsed(new Set());
    setNotice(null);
  };
  const onDelete = (id: string) => {
    const d = docs[id];
    if (!d || !window.confirm(`Delete “${d.docName}”? This can’t be undone.`)) return;
    const rest = { ...docs, [resume.id]: resume };
    delete rest[id];
    if (id === resume.id) {
      const next = Object.values(rest).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? blankResume();
      rest[next.id] = next;
      hist.reset(next);
    }
    setDocs(rest);
  };

  // ── actions ──
  const onDeleted = useCallback((what: string) => showToast(what, { label: 'Undo', run: undo }), [showToast, undo]);

  const jumpTo = useCallback(
    (path: string) => {
      setTab('content');
      const sid = sectionIdForPath(resume, path);
      if (sid)
        setCollapsed((prev) => {
          if (!prev.has(sid)) return prev;
          const n = new Set(prev);
          n.delete(sid);
          return n;
        });
      focusField(path, { flash: true, center: true });
    },
    [resume],
  );

  const onFit = () => {
    if (!pageRef.current || !contentRef.current) return;
    const before = resume.settings;
    const { settings, ok, fill: result } = fitToPage(pageRef.current, contentRef.current, before);
    update((d) => void (d.settings = settings));
    if (!ok) showToast('Too much content for one page even at the smallest size. Trim a few bullets or reduce margins.');
    else if (result < 0.95)
      showToast(`Spread out as far as still looks good (${Math.round(result * 100)}% full). Add content or raise the margins to fill the rest.`, {
        label: 'Undo',
        run: undo,
      });
    else showToast('Fitted to one page', { label: 'Undo', run: undo });
  };

  const onPrint = useCallback(() => {
    const prev = document.title;
    document.title = fileBase(latest.current.resume);
    window.print();
    setTimeout(() => (document.title = prev), 800);
  }, []);

  const exportDocx = async () => {
    try {
      downloadBlob(await resumeToDocx(resume), `${fileBase(resume)}.docx`);
    } catch (e) {
      console.error(e);
      showToast('Could not create the Word file.');
    }
  };

  // ── keyboard shortcuts ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (k === 'y') {
        e.preventDefault();
        redo();
      } else if (k === 'p') {
        e.preventDefault();
        onPrint();
      } else if (k === 's') {
        e.preventDefault();
        showToast('Saved automatically in this browser. Use Export → Project file for a backup.');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, onPrint, showToast]);

  const printRoot = document.getElementById('print-root');
  const docList = useMemo(
    () => Object.values({ ...docs, [resume.id]: resume }).sort((a, b) => b.updatedAt - a.updatedAt),
    [docs, resume],
  );

  return (
    <div className="app">
      <style>{`@page { size: ${PAGE_SIZES[resume.settings.pageSize].css}; margin: 0; }`}</style>
      <Toolbar
        resume={resume}
        docs={docList}
        canUndo={hist.canUndo}
        canRedo={hist.canRedo}
        onUndo={undo}
        onRedo={redo}
        onRename={(name) => update((d) => void (d.docName = name), 'docName')}
        onOpenDoc={(id) => id !== resume.id && docs[id] && openDoc(docs[id])}
        onNewDoc={(kind) => openDoc(kind === 'sample' ? sampleResume() : blankResume())}
        onDuplicateDoc={(id) => {
          const src = id === resume.id ? resume : docs[id];
          openDoc({ ...structuredClone(src), id: uid(), docName: `${src.docName} (copy)`, updatedAt: Date.now() });
          showToast('Duplicated — tailor this copy for a specific job.');
        }}
        onDeleteDoc={onDelete}
        onImport={() => setImportOpen(true)}
        onPrint={onPrint}
        onExportDocx={exportDocx}
        onExportTxt={() => downloadBlob(new Blob([resumeToText(resume)], { type: 'text/plain' }), `${fileBase(resume)}.txt`)}
        onCopyText={() =>
          navigator.clipboard.writeText(resumeToText(resume)).then(
            () => showToast('Copied resume as plain text'),
            () => showToast('Clipboard blocked. Use Plain text (.txt) instead.'),
          )
        }
        onExportJson={() =>
          downloadBlob(new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json' }), `${fileBase(resume)}.resume.json`)
        }
      />
      <div className="workspace">
        <aside className="sidebar">
          <nav className="tabs">
            {(['content', 'design', 'review'] as Tab[]).map((t) => (
              <button key={t} type="button" className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                {t === 'content' ? 'Content' : t === 'design' ? 'Design' : 'Review'}
                {t === 'review' && warnCount > 0 && <span className="badge">{warnCount}</span>}
              </button>
            ))}
          </nav>
          {tab === 'content' && (
            <ContentPanel
              resume={resume}
              update={update}
              collapsed={collapsed}
              toggleCollapsed={(id) =>
                setCollapsed((prev) => {
                  const n = new Set(prev);
                  if (n.has(id)) n.delete(id);
                  else n.add(id);
                  return n;
                })
              }
              onDeleted={onDeleted}
              notice={notice}
              dismissNotice={() => setNotice(null)}
            />
          )}
          {tab === 'design' && <DesignPanel resume={resume} update={update} onFit={onFit} fill={fill} />}
          {tab === 'review' && <ReviewPanel checks={checks} onJump={jumpTo} />}
        </aside>
        <Preview resume={resume} pageRef={pageRef} contentRef={contentRef} contentH={contentH} onFieldClick={jumpTo} onFit={onFit} />
      </div>
      {importOpen && (
        <ImportModal
          onClose={() => setImportOpen(false)}
          onImported={(r, source) => {
            openDoc(r);
            setImportOpen(false);
            setTab('content');
            setNotice(
              source.endsWith('.json')
                ? `Opened ${source}.`
                : `Imported from ${source}. Automatic import is a best guess, so skim each section. If a section landed in the wrong shape, change its type with the dropdown next to its title.`,
            );
          }}
        />
      )}
      <Toast key={toast?.id} toast={toast} onDone={clearToast} />
      {printRoot && createPortal(<ResumePage resume={resume} />, printRoot)}
    </div>
  );
}
