import { ChevronDown, ChevronRight, ChevronUp, Copy, Eye, EyeOff, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CONTACT_PLACEHOLDERS,
  KIND_LABELS,
  SECTION_PRESETS,
  bullet,
  newEntry,
  newSection,
  placeholdersFor,
  skillRow,
  uid,
} from '../defaults';
import type { Entry, Resume, Section, SectionKind, Update } from '../types';
import { AutoTextarea, Dropdown, IconButton } from '../ui/primitives';
import { commitThenFocus, focusField, move } from '../util';
import { BulletList } from './BulletList';

interface PanelProps {
  resume: Resume;
  update: Update;
  collapsed: Set<string>;
  toggleCollapsed: (id: string) => void;
  onDeleted: (what: string) => void;
  notice: string | null;
  dismissNotice: () => void;
}

export function ContentPanel({ resume, update, collapsed, toggleCollapsed, onDeleted, notice, dismissNotice }: PanelProps) {
  return (
    <div className="panel-scroll">
      {notice && (
        <div className="notice">
          <div>{notice}</div>
          <IconButton label="Dismiss" onClick={dismissNotice}>
            <X size={16} />
          </IconButton>
        </div>
      )}
      <HeaderEditor resume={resume} update={update} />
      {resume.sections.map((sec, i) => (
        <SectionEditor
          key={sec.id}
          sec={sec}
          index={i}
          count={resume.sections.length}
          update={update}
          collapsed={collapsed.has(sec.id)}
          toggle={() => toggleCollapsed(sec.id)}
          onDeleted={onDeleted}
        />
      ))}
      <Dropdown
        trigger={(_, toggle) => (
          <button type="button" className="add-btn add-section" onClick={toggle}>
            <Plus size={16} /> Add section
          </button>
        )}
      >
        {(close) =>
          SECTION_PRESETS.map((p) => (
            <button
              key={p.label ?? p.title}
              type="button"
              className="menu-item"
              onClick={() => {
                const s = newSection(p.kind, p.title);
                update((d) => {
                  d.sections.push(s);
                });
                close();
                focusField(`section:${s.id}`, { center: true });
              }}
            >
              {p.label ?? p.title}
            </button>
          ))
        }
      </Dropdown>
      <p className="hint footer-hint">
        Tip: click anything on the page preview to jump to its box. Wrap words in <code>**double stars**</code> to make them
        bold.
      </p>
    </div>
  );
}

function HeaderEditor({ resume, update }: { resume: Resume; update: Update }) {
  const addContact = (at: number) => {
    const c = { id: uid(), text: '' };
    commitThenFocus(() => update((d) => void d.contacts.splice(at, 0, c)), `contact:${c.id}`);
  };
  return (
    <div className="card">
      <div className="card-head">
        <span className="card-title">Header</span>
      </div>
      <div className="card-body">
        <label className="field">
          <span className="field-label">Full name</span>
          <input
            data-edit="name"
            className="input input-lg"
            value={resume.name}
            placeholder="Your Name"
            onChange={(e) => update((d) => void (d.name = e.target.value), 'name')}
          />
        </label>
        <div className="field-label">
          Contact info <span className="muted">— one item per box: phone, email, LinkedIn, website, city</span>
        </div>
        <div className="stack-sm">
          {resume.contacts.map((c, i) => (
            <div className="inline-row" key={c.id}>
              <input
                data-edit={`contact:${c.id}`}
                className="input"
                value={c.text}
                placeholder={CONTACT_PLACEHOLDERS[i] ?? 'Contact info'}
                onChange={(e) =>
                  update((d) => {
                    d.contacts[i].text = e.target.value;
                  }, `contact:${c.id}`)
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addContact(i + 1);
                  }
                }}
              />
              <div className="row-tools">
                <IconButton label="Move left" disabled={i === 0} onClick={() => update((d) => move(d.contacts, i, -1))}>
                  <ChevronUp size={14} />
                </IconButton>
                <IconButton
                  label="Move right"
                  disabled={i === resume.contacts.length - 1}
                  onClick={() => update((d) => move(d.contacts, i, 1))}
                >
                  <ChevronDown size={14} />
                </IconButton>
                <IconButton label="Remove" className="danger" onClick={() => update((d) => void d.contacts.splice(i, 1))}>
                  <Minus size={14} />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="add-btn small" onClick={() => addContact(resume.contacts.length)}>
          <Plus size={14} /> Add contact item
        </button>
      </div>
    </div>
  );
}

/** Switching type keeps your text: it is moved into the new shape instead of being lost. */
function convertKind(s: Section, to: SectionKind) {
  const from = s.kind;
  if (from === to) return;
  const asLines: string[] =
    from === 'entries'
      ? s.entries.flatMap((e) => [
          [e.title, e.subtitle, e.date].filter((x) => x.trim()).join(' — '),
          ...e.bullets.map((b) => b.text),
        ])
      : from === 'list'
        ? s.items.map((b) => b.text)
        : from === 'skills'
          ? s.skills.map((k) => (k.label.trim() ? `${k.label.trim()}: ${k.value}` : k.value))
          : s.text.split(/\n+|(?<=\.)\s+(?=[A-Z])/);
  const lines = asLines.map((l) => l.trim()).filter(Boolean);
  const targetEmpty =
    to === 'entries'
      ? s.entries.every((e) => !e.title && !e.subtitle && e.bullets.every((b) => !b.text.trim()))
      : to === 'list'
        ? s.items.every((b) => !b.text.trim())
        : to === 'skills'
          ? s.skills.every((k) => !k.label.trim() && !k.value.trim())
          : !s.text.trim();
  if (targetEmpty) {
    if (to === 'entries') s.entries = [newEntry({ bullets: lines.length ? lines.map((l) => bullet(l)) : [bullet()] })];
    if (to === 'list') s.items = lines.length ? lines.map((l) => bullet(l)) : [bullet()];
    if (to === 'skills')
      s.skills = lines.length
        ? lines.map((l) => {
            const m = l.match(/^([^:]{1,40}):\s*(.*)$/);
            return m ? skillRow(m[1], m[2]) : skillRow('', l);
          })
        : [skillRow()];
    if (to === 'text') s.text = lines.join(' ');
  }
  s.kind = to;
}

interface SectionProps {
  sec: Section;
  index: number;
  count: number;
  update: Update;
  collapsed: boolean;
  toggle: () => void;
  onDeleted: (what: string) => void;
}

function SectionEditor({ sec, index, count, update, collapsed, toggle, onDeleted }: SectionProps) {
  const ph = placeholdersFor(sec.title);
  const edit = (fn: (s: Section) => void, key?: string) =>
    update((d) => {
      const s = d.sections.find((x) => x.id === sec.id);
      if (s) fn(s);
    }, key);

  const addEntry = () => {
    const e = newEntry();
    edit((s) => void s.entries.push(e));
    focusField(`entry:${e.id}:title`, { center: true });
  };

  return (
    <div className={`card section-card${sec.hidden ? ' is-hidden' : ''}`}>
      <div className="card-head">
        <IconButton label={collapsed ? 'Expand' : 'Collapse'} onClick={toggle}>
          {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        </IconButton>
        <input
          data-edit={`section:${sec.id}`}
          className="section-title-input"
          value={sec.title}
          placeholder="Section title"
          onChange={(e) => edit((s) => void (s.title = e.target.value), `section:${sec.id}`)}
        />
        <select
          className="kind-select"
          value={sec.kind}
          title="Section type"
          onChange={(e) => edit((s) => convertKind(s, e.target.value as SectionKind))}
        >
          {(Object.keys(KIND_LABELS) as SectionKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
        <div className="head-tools">
          <IconButton label="Move section up" disabled={index === 0} onClick={() => update((d) => move(d.sections, index, -1))}>
            <ChevronUp size={16} />
          </IconButton>
          <IconButton
            label="Move section down"
            disabled={index === count - 1}
            onClick={() => update((d) => move(d.sections, index, 1))}
          >
            <ChevronDown size={16} />
          </IconButton>
          <IconButton
            label={sec.hidden ? 'Show on resume' : 'Hide from resume (keeps the content)'}
            onClick={() => edit((s) => void (s.hidden = !s.hidden))}
          >
            {sec.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </IconButton>
          <IconButton
            label="Delete section"
            className="danger"
            onClick={() => {
              update((d) => void d.sections.splice(index, 1));
              onDeleted(`Deleted “${sec.title || 'section'}”`);
            }}
          >
            <Trash2 size={16} />
          </IconButton>
        </div>
      </div>
      {sec.hidden && !collapsed && <div className="hidden-banner">Hidden — this section won’t appear on the resume.</div>}
      {!collapsed && (
        <div className="card-body">
          {sec.kind === 'entries' && (
            <>
              {sec.entries.map((e, j) => (
                <EntryEditor
                  key={e.id}
                  entry={e}
                  secId={sec.id}
                  index={j}
                  count={sec.entries.length}
                  update={update}
                  ph={ph}
                  onDeleted={onDeleted}
                />
              ))}
              <button type="button" className="add-btn" onClick={addEntry}>
                <Plus size={16} /> Add {ph.noun}
              </button>
            </>
          )}
          {sec.kind === 'skills' && (
            <div className="stack-sm">
              {sec.skills.map((k, j) => (
                <div className="skill-row" key={k.id}>
                  <input
                    data-edit={`skill:${k.id}:label`}
                    className="input skill-label"
                    value={k.label}
                    placeholder={j === 0 ? 'Languages' : 'Label'}
                    onChange={(e) => edit((s) => void (s.skills[j].label = e.target.value), `skill:${k.id}:label`)}
                  />
                  <AutoTextarea
                    data-edit={`skill:${k.id}`}
                    className="input"
                    value={k.value}
                    placeholder={j === 0 ? 'Python, Java, SQL, …' : 'Comma-separated list'}
                    onChange={(e) =>
                      edit((s) => void (s.skills[j].value = e.target.value.replace(/\r?\n/g, ' ')), `skill:${k.id}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const row = skillRow();
                        commitThenFocus(() => edit((s) => void s.skills.splice(j + 1, 0, row)), `skill:${row.id}:label`);
                      }
                    }}
                  />
                  <div className="row-tools">
                    <IconButton label="Move up" disabled={j === 0} onClick={() => edit((s) => move(s.skills, j, -1))}>
                      <ChevronUp size={14} />
                    </IconButton>
                    <IconButton
                      label="Move down"
                      disabled={j === sec.skills.length - 1}
                      onClick={() => edit((s) => move(s.skills, j, 1))}
                    >
                      <ChevronDown size={14} />
                    </IconButton>
                    <IconButton label="Remove row" className="danger" onClick={() => edit((s) => void s.skills.splice(j, 1))}>
                      <Minus size={14} />
                    </IconButton>
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="add-btn small"
                onClick={() => {
                  const row = skillRow();
                  commitThenFocus(() => edit((s) => void s.skills.push(row)), `skill:${row.id}:label`);
                }}
              >
                <Plus size={14} /> Add row
              </button>
              <p className="hint">Leave the label empty for a plain line.</p>
            </div>
          )}
          {sec.kind === 'text' && (
            <AutoTextarea
              data-edit={`text:${sec.id}`}
              className="input text-block"
              value={sec.text}
              placeholder="A two- or three-sentence summary of who you are and what you bring."
              onChange={(e) => edit((s) => void (s.text = e.target.value), `text:${sec.id}`)}
            />
          )}
          {sec.kind === 'list' && (
            <BulletList
              items={sec.items}
              update={update}
              select={(d) => d.sections.find((x) => x.id === sec.id)!.items}
              placeholder="One item per bullet"
              addLabel="Add item"
            />
          )}
        </div>
      )}
    </div>
  );
}

interface EntryProps {
  entry: Entry;
  secId: string;
  index: number;
  count: number;
  update: Update;
  ph: ReturnType<typeof placeholdersFor>;
  onDeleted: (what: string) => void;
}

function EntryEditor({ entry: e, secId, index, count, update, ph, onDeleted }: EntryProps) {
  const editEntries = (fn: (list: Entry[]) => void) =>
    update((d) => {
      const s = d.sections.find((x) => x.id === secId);
      if (s) fn(s.entries);
    });
  const field = (k: 'title' | 'subtitle' | 'date' | 'location', label: string, placeholder: string, extra = '') => (
    <label className={`field ${extra}`}>
      <span className="field-label">{label}</span>
      <input
        data-edit={`entry:${e.id}:${k}`}
        className="input"
        value={e[k]}
        placeholder={placeholder}
        onChange={(ev) =>
          update((d) => {
            const en = d.sections.find((x) => x.id === secId)?.entries.find((x) => x.id === e.id);
            if (en) en[k] = ev.target.value;
          }, `entry:${e.id}:${k}`)
        }
      />
    </label>
  );

  return (
    <div className="entry-card">
      <div className="entry-head">
        <span className="entry-label">{e.title.trim() || e.subtitle.trim() || `New ${ph.noun}`}</span>
        <div className="row-tools always">
          <IconButton label="Move up" disabled={index === 0} onClick={() => editEntries((l) => move(l, index, -1))}>
            <ChevronUp size={14} />
          </IconButton>
          <IconButton label="Move down" disabled={index === count - 1} onClick={() => editEntries((l) => move(l, index, 1))}>
            <ChevronDown size={14} />
          </IconButton>
          <IconButton
            label="Duplicate"
            onClick={() =>
              editEntries((l) =>
                l.splice(index + 1, 0, {
                  ...l[index],
                  id: uid(),
                  bullets: l[index].bullets.map((b) => ({ id: uid(), text: b.text })),
                }),
              )
            }
          >
            <Copy size={14} />
          </IconButton>
          <IconButton
            label={`Remove ${ph.noun}`}
            className="danger"
            onClick={() => {
              editEntries((l) => l.splice(index, 1));
              onDeleted(`Removed “${e.title || ph.noun}”`);
            }}
          >
            <Trash2 size={14} />
          </IconButton>
        </div>
      </div>
      <div className="grid2">
        {field('title', 'Heading (bold)', ph.title)}
        {field('date', 'Date', ph.date)}
        {field('subtitle', 'Subheading (italic)', ph.subtitle)}
        {field('location', 'Location', ph.location)}
      </div>
      <BulletList
        items={e.bullets}
        update={update}
        select={(d) => d.sections.find((x) => x.id === secId)!.entries.find((x) => x.id === e.id)!.bullets}
      />
    </div>
  );
}
