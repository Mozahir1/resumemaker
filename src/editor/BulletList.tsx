import type { ClipboardEvent, KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react';
import { uid } from '../defaults';
import type { Bullet, Resume, Update } from '../types';
import { AutoTextarea, IconButton } from '../ui/primitives';
import { commitThenFocus, focusField, move } from '../util';

const LEADING_BULLET = /^\s*(?:[•●○◦▪▫■□♦◆►▸‣⁃∙·*\-–—]|\d+[.)])\s+/;

interface Props {
  items: Bullet[];
  /** Picks this list out of the draft resume. */
  select: (d: Resume) => Bullet[];
  update: Update;
  placeholder?: string;
  addLabel?: string;
}

/**
 * Bullets behave like a document: Enter splits into a new bullet, Backspace at the start merges
 * into the one above, pasting several lines makes several bullets, Alt+↑/↓ reorders.
 */
export function BulletList({ items, select, update, placeholder = 'Describe what you did and the result', addLabel = 'Add bullet' }: Props) {
  const path = (id: string) => `bullet:${id}`;

  const insertAt = (index: number, text = '') => {
    const nb = { id: uid(), text };
    commitThenFocus(
      () =>
        update((d) => {
          select(d).splice(index, 0, nb);
        }),
      path(nb.id),
      { caret: 'start' },
    );
  };

  const remove = (idx: number) => {
    const neighbor = items[idx - 1] ?? items[idx + 1];
    const change = () =>
      update((d) => {
        select(d).splice(idx, 1);
      });
    if (neighbor) commitThenFocus(change, path(neighbor.id));
    else change();
  };

  const reorder = (idx: number, dir: -1 | 1) => {
    commitThenFocus(() => update((d) => move(select(d), idx, dir)), path(items[idx].id));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, idx: number) => {
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: end, value } = ta;
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const nb = { id: uid(), text: value.slice(end).trimStart() };
      commitThenFocus(
        () =>
          update((d) => {
            const list = select(d);
            list[idx].text = value.slice(0, s).trimEnd();
            list.splice(idx + 1, 0, nb);
          }),
        path(nb.id),
        { caret: 'start' },
      );
    } else if (e.key === 'Backspace' && s === 0 && end === 0 && idx > 0) {
      e.preventDefault();
      const prev = items[idx - 1];
      const caret = prev.text.length;
      commitThenFocus(
        () =>
          update((d) => {
            const list = select(d);
            list[idx - 1].text = list[idx - 1].text + list[idx].text;
            list.splice(idx, 1);
          }),
        path(prev.id),
        { caret },
      );
    } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      reorder(idx, e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'ArrowUp' && s === 0 && end === 0 && idx > 0) {
      e.preventDefault();
      focusField(path(items[idx - 1].id));
    } else if (e.key === 'ArrowDown' && s === value.length && idx < items.length - 1) {
      e.preventDefault();
      focusField(path(items[idx + 1].id), { caret: 'start' });
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>, idx: number) => {
    const text = e.clipboardData.getData('text/plain');
    if (!/\r?\n/.test(text.trim())) return;
    e.preventDefault();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(LEADING_BULLET, '').trim())
      .filter(Boolean);
    if (!lines.length) return;
    const ta = e.currentTarget;
    const before = ta.value.slice(0, ta.selectionStart);
    const after = ta.value.slice(ta.selectionEnd);
    const created = lines.slice(1).map((t) => ({ id: uid(), text: t }));
    if (created.length) created[created.length - 1].text += after;
    const last = created[created.length - 1];
    commitThenFocus(
      () =>
        update((d) => {
          const list = select(d);
          list[idx].text = before + lines[0] + (created.length ? '' : after);
          list.splice(idx + 1, 0, ...created.map((c) => ({ ...c })));
        }),
      path(last ? last.id : items[idx].id),
      { caret: last ? 'end' : before.length + lines[0].length },
    );
  };

  return (
    <div className="bullet-list">
      {items.map((b, idx) => (
        <div className="bullet-row" key={b.id}>
          <span className="bullet-dot" aria-hidden>
            •
          </span>
          <AutoTextarea
            data-edit={path(b.id)}
            className="input bullet-input"
            value={b.text}
            placeholder={idx === 0 ? placeholder : ''}
            onChange={(e) =>
              update((d) => {
                const t = select(d).find((x) => x.id === b.id);
                if (t) t.text = e.target.value.replace(/\r?\n/g, ' ');
              }, path(b.id))
            }
            onKeyDown={(e) => onKeyDown(e, idx)}
            onPaste={(e) => onPaste(e, idx)}
          />
          <div className="row-tools">
            <IconButton label="Move up (Alt+↑)" disabled={idx === 0} onClick={() => reorder(idx, -1)}>
              <ChevronUp size={14} />
            </IconButton>
            <IconButton label="Move down (Alt+↓)" disabled={idx === items.length - 1} onClick={() => reorder(idx, 1)}>
              <ChevronDown size={14} />
            </IconButton>
            <IconButton label="Remove bullet" className="danger" onClick={() => remove(idx)}>
              <Minus size={14} />
            </IconButton>
          </div>
        </div>
      ))}
      <button type="button" className="add-btn small" onClick={() => insertAt(items.length)}>
        <Plus size={14} /> {addLabel}
      </button>
    </div>
  );
}
