import { flushSync } from 'react-dom';
import type { Resume } from './types';

/** Apply a state change immediately (so new fields exist in the DOM), then focus one of them. */
export function commitThenFocus(
  change: () => void,
  path: string,
  opts?: { caret?: number | 'start' | 'end'; flash?: boolean; center?: boolean },
) {
  flushSync(change);
  focusField(path, opts);
}

/** Focus an editor field by its data-edit path once it exists in the DOM. */
export function focusField(
  path: string,
  opts: { caret?: number | 'start' | 'end'; flash?: boolean; center?: boolean } = {},
) {
  let tries = 0;
  const attempt = () => {
    const el = document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(path)}"]`);
    if (!el) {
      if (tries++ < 12) requestAnimationFrame(attempt);
      return;
    }
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: opts.center ? 'center' : 'nearest', behavior: opts.center ? 'smooth' : 'auto' });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      const c = opts.caret ?? 'end';
      const pos = c === 'end' ? el.value.length : c === 'start' ? 0 : Math.min(c, el.value.length);
      el.setSelectionRange(pos, pos);
    }
    if (opts.flash) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }
  };
  attempt();
}

/** Which section a preview/editor path belongs to (so a collapsed section can be expanded first). */
export function sectionIdForPath(r: Resume, path: string): string | null {
  const [type, id] = path.split(':');
  if (type === 'section' || type === 'text') return id;
  for (const s of r.sections) {
    if (type === 'entry' && s.entries.some((e) => e.id === id)) return s.id;
    if (type === 'skill' && s.skills.some((k) => k.id === id)) return s.id;
    if (type === 'bullet' && (s.items.some((b) => b.id === id) || s.entries.some((e) => e.bullets.some((b) => b.id === id))))
      return s.id;
  }
  return null;
}

export function move<T>(arr: T[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function fileBase(r: Resume) {
  const base = (r.name.trim() ? `${r.name.trim()} Resume` : r.docName.trim() || 'Resume').replace(/[\\/:*?"<>|]+/g, '');
  return base || 'Resume';
}

export const stripMarks = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '$1');

export function contactHref(text: string): string | null {
  const t = text.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return `mailto:${t}`;
  if (/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(t)) return /^https?:/i.test(t) ? t : `https://${t}`;
  return null;
}
