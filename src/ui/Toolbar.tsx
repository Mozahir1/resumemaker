import {
  ChevronDown,
  ClipboardCopy,
  Copy,
  Download,
  FileDown,
  FileJson,
  FilePlus,
  FileText,
  Files,
  Redo2,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { Resume } from '../types';
import { Dropdown, IconButton } from './primitives';

interface Props {
  resume: Resume;
  docs: Resume[];
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRename: (name: string) => void;
  onOpenDoc: (id: string) => void;
  onNewDoc: (kind: 'blank' | 'sample') => void;
  onDuplicateDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onImport: () => void;
  onPrint: () => void;
  onExportDocx: () => void;
  onExportTxt: () => void;
  onCopyText: () => void;
  onExportJson: () => void;
}

const when = (t: number) => {
  const d = new Date(t);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export function Toolbar(p: Props) {
  const mod = navigator.platform.includes('Mac') ? '⌘' : 'Ctrl+';
  return (
    <header className="toolbar">
      <div className="brand">
        <FileText size={18} /> Resume Maker
      </div>
      <div className="doc-switch">
        <input className="doc-name" value={p.resume.docName} onChange={(e) => p.onRename(e.target.value)} title="Rename this resume" />
        <Dropdown
          trigger={(open, toggle) => (
            <button type="button" className={`btn ghost sm${open ? ' active' : ''}`} onClick={toggle}>
              <Files size={15} /> My resumes <ChevronDown size={14} />
            </button>
          )}
        >
          {(close) => (
            <div className="doc-menu">
              <div className="menu-label">Saved in this browser</div>
              {p.docs.map((d) => (
                <div key={d.id} className={`doc-row${d.id === p.resume.id ? ' current' : ''}`}>
                  <button
                    type="button"
                    className="doc-open"
                    onClick={() => {
                      p.onOpenDoc(d.id);
                      close();
                    }}
                  >
                    <span className="doc-title">{d.docName || 'Untitled'}</span>
                    <span className="doc-meta">
                      {d.name || 'No name'} · {when(d.updatedAt)}
                    </span>
                  </button>
                  <IconButton
                    label="Duplicate (great for tailoring to a job)"
                    onClick={() => {
                      p.onDuplicateDoc(d.id);
                      close();
                    }}
                  >
                    <Copy size={14} />
                  </IconButton>
                  <IconButton label="Delete" className="danger" onClick={() => p.onDeleteDoc(d.id)}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              ))}
              <div className="menu-sep" />
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  p.onNewDoc('blank');
                  close();
                }}
              >
                <FilePlus size={15} /> New blank resume
              </button>
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  p.onNewDoc('sample');
                  close();
                }}
              >
                <FileText size={15} /> New from sample
              </button>
            </div>
          )}
        </Dropdown>
      </div>
      <div className="spacer" />
      <IconButton label={`Undo (${mod}Z)`} disabled={!p.canUndo} onClick={p.onUndo}>
        <Undo2 size={17} />
      </IconButton>
      <IconButton label={`Redo (${mod}Shift+Z)`} disabled={!p.canRedo} onClick={p.onRedo}>
        <Redo2 size={17} />
      </IconButton>
      <div className="divider" />
      <button type="button" className="btn ghost" onClick={p.onImport}>
        <Upload size={16} /> Import
      </button>
      <Dropdown
        align="right"
        trigger={(open, toggle) => (
          <button type="button" className={`btn ghost${open ? ' active' : ''}`} onClick={toggle}>
            <FileDown size={16} /> Export <ChevronDown size={14} />
          </button>
        )}
      >
        {(close) => (
          <>
            {[
              { icon: <Download size={15} />, label: 'PDF', sub: 'Best for applying', run: p.onPrint },
              { icon: <FileText size={15} />, label: 'Word (.docx)', sub: 'When a form asks for Word', run: p.onExportDocx },
              { icon: <ClipboardCopy size={15} />, label: 'Copy as plain text', sub: 'For “paste your resume” boxes', run: p.onCopyText },
              { icon: <FileText size={15} />, label: 'Plain text (.txt)', sub: '', run: p.onExportTxt },
              { icon: <FileJson size={15} />, label: 'Project file (.json)', sub: 'Backup; re-import to keep editing', run: p.onExportJson },
            ].map((it) => (
              <button
                key={it.label}
                type="button"
                className="menu-item"
                onClick={() => {
                  it.run();
                  close();
                }}
              >
                {it.icon}
                <span className="menu-text">
                  {it.label}
                  {it.sub && <small>{it.sub}</small>}
                </span>
              </button>
            ))}
          </>
        )}
      </Dropdown>
      <button type="button" className="btn primary" onClick={p.onPrint}>
        <Download size={16} /> Download PDF
      </button>
    </header>
  );
}
