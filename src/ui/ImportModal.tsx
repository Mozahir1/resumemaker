import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { importFile, importText } from '../io/importers';
import type { Resume } from '../types';
import { Modal } from './primitives';

export function ImportModal({ onClose, onImported }: { onClose: () => void; onImported: (r: Resume, source: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const run = async (fn: () => Promise<Resume> | Resume, source: string) => {
    setBusy(true);
    setError('');
    try {
      onImported(await fn(), source);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that.');
    } finally {
      setBusy(false);
    }
  };
  const handleFile = (f: File | undefined) => f && run(() => importFile(f), f.name);

  return (
    <Modal title="Import a resume" onClose={onClose}>
      <p className="hint">
        Bring in an existing resume to make small tweaks. It opens as a new copy, so nothing you have is overwritten.
      </p>
      <div
        className={`dropzone${drag ? ' drag' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFile(e.dataTransfer.files[0]);
        }}
      >
        <FileUp size={28} />
        <strong>{busy ? 'Reading…' : 'Drop a file here or click to choose'}</strong>
        <span>PDF, Word (.docx), text/markdown, or a saved Resume Maker .json</span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,application/json"
          hidden
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <div className="or">or paste the text</div>
      <textarea
        className="input paste-area"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Paste resume text here — e.g. copied from a PDF, a Google Doc, or a chat.\nMarkdown (# headings, - bullets) works too.'}
      />
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn primary" disabled={!text.trim() || busy} onClick={() => run(() => importText(text), 'pasted text')}>
          Import pasted text
        </button>
      </div>
    </Modal>
  );
}
