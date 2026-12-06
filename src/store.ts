import { produce } from 'immer';
import { useCallback, useRef, useState } from 'react';
import { normalizeResume, sampleResume } from './defaults';
import type { Resume } from './types';

const DOCS_KEY = 'resumemaker.docs.v1';
const CURRENT_KEY = 'resumemaker.current.v1';

export function loadState(): { docs: Record<string, Resume>; currentId: string } {
  const docs: Record<string, Resume> = {};
  try {
    const raw = JSON.parse(localStorage.getItem(DOCS_KEY) ?? '{}');
    for (const v of Object.values(raw ?? {})) {
      const r = normalizeResume(v);
      docs[r.id] = r;
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  let currentId = localStorage.getItem(CURRENT_KEY) ?? '';
  if (!docs[currentId]) {
    const newest = Object.values(docs).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (newest) currentId = newest.id;
    else {
      const s = sampleResume();
      docs[s.id] = s;
      currentId = s.id;
    }
  }
  return { docs, currentId };
}

export function saveState(docs: Record<string, Resume>, currentId: string) {
  try {
    localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
    localStorage.setItem(CURRENT_KEY, currentId);
  } catch {
    /* storage full or blocked; nothing sensible to do */
  }
}

interface HistoryState {
  past: Resume[];
  present: Resume;
  future: Resume[];
}

const LIMIT = 200;
const COALESCE_MS = 1200;

/** Undo/redo over whole-resume snapshots. Typing in one field within ~1s is one undo step. */
export function useHistory(initial: Resume) {
  const [state, setState] = useState<HistoryState>({ past: [], present: initial, future: [] });
  const last = useRef({ key: '', t: 0 });

  const update = useCallback((fn: (draft: Resume) => void, key?: string) => {
    const now = Date.now();
    const coalesce = !!key && key === last.current.key && now - last.current.t < COALESCE_MS;
    last.current = { key: key ?? '', t: now };
    setState((st) => {
      const next = produce(st.present, fn);
      if (next === st.present) return st;
      return {
        past: coalesce ? st.past : [...st.past.slice(-LIMIT), st.present],
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    last.current = { key: '', t: 0 };
    setState((st) => {
      if (!st.past.length) return st;
      return { past: st.past.slice(0, -1), present: st.past[st.past.length - 1], future: [st.present, ...st.future] };
    });
  }, []);

  const redo = useCallback(() => {
    last.current = { key: '', t: 0 };
    setState((st) => {
      if (!st.future.length) return st;
      return { past: [...st.past, st.present], present: st.future[0], future: st.future.slice(1) };
    });
  }, []);

  const reset = useCallback((r: Resume) => {
    last.current = { key: '', t: 0 };
    setState({ past: [], present: r, future: [] });
  }, []);

  return {
    present: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    update,
    undo,
    redo,
    reset,
  };
}
