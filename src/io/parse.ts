/**
 * Turns lines of text (from a PDF, Word file, or pasted text) into a structured resume.
 * It is a best-effort heuristic: it gets the structure right for most single-column resumes,
 * and everything it produces can be fixed in the editor.
 */
import { blankResume, defaultSettings, uid } from '../defaults';
import type { Bullet, Entry, Resume, Section, SectionKind, SkillRow } from '../types';

export interface RawLine {
  /** Pieces of the line that were visually separated (e.g. text on the left, date on the right). */
  segments: string[];
  bullet?: boolean;
  /** Indented wrap of the previous line (PDF only). */
  cont?: boolean;
  /** Text that sits alone at the right edge (PDF only). */
  rightOnly?: boolean;
  /** Explicit heading from markdown `#` or a Word heading style. */
  heading?: boolean;
  level?: number;
}

// ───────── helpers ─────────

const BULLET_RE = /^\s*(?:[•●○◦▪▫■□♦◆►▸‣⁃∙·*\-–—➢➤✓✔]|[-])\s*/;

export function stripBullet(s: string): { text: string; bullet: boolean } {
  const m = s.match(BULLET_RE);
  if (!m) return { text: s, bullet: false };
  const ch = m[0].trim();
  // "-" or "*" only count as bullets when followed by a space ("- did x"), not "-5%" or "**bold**"
  if ((ch === '-' || ch === '*' || ch === '–' || ch === '—') && !/\s$/.test(m[0])) return { text: s, bullet: false };
  return { text: s.slice(m[0].length), bullet: true };
}

/** Removes markdown decoration from headings/titles; keeps `**bold**` only where the editor supports it. */
export function cleanInline(s: string, keepBold = false): string {
  let t = s
    .replace(/[-]/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
  if (!keepBold) t = t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1');
  t = t.replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s,.;:)]|$)/g, '$1$2').replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s,.;:)]|$)/g, '$1$2');
  return t.replace(/\s+/g, ' ').trim();
}

const join = (l: RawLine) => l.segments.join(' ');
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

const MON =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\\.?';
const ONE = `(?:(?:${MON}\\s*,?\\s*)?(?:\\d{1,2}\\/)?(?:\\d{4}|'\\d{2})|present|current|now|ongoing)`;
const RANGE = `(?:(?:expected|exp\\.?|anticipated|graduat(?:ed|ing|ion))\\s*:?\\s*)?${ONE}(?:\\s*(?:-|–|—|to|until)\\s*${ONE})?`;
const DATE_ONLY = new RegExp(`^\\(?${RANGE}\\)?$`, 'i');
const TRAILING = new RegExp(`^(.*?)(?:\\s*[|,·•–—-]\\s*|\\s+)\\(?(${RANGE})\\)?$`, 'i');

export const isDateLike = (s: string) => DATE_ONLY.test(s.trim());

export function splitTrailingDate(s: string): { rest: string; date: string } {
  const m = s.trim().match(TRAILING);
  if (m && m[1].trim()) return { rest: m[1].trim().replace(/\s*[|,·•–—-]\s*$/, ''), date: m[2].trim() };
  return { rest: s.trim(), date: '' };
}

// ───────── section headings ─────────

const HEADINGS: [RegExp, SectionKind][] = [
  [/^(education|academic background|academics|education (and|&) (training|certifications))$/, 'entries'],
  [/^((professional|work|relevant|industry|research|teaching|technical|leadership|volunteer|military|additional|other)\s+)?(experience|experiences)$/, 'entries'],
  [/^(work history|employment( history)?|career history|internships?|professional background)$/, 'entries'],
  [/^((personal|technical|academic|selected|relevant|software|side|key|notable)\s+)?projects?$/, 'entries'],
  [/^(leadership|activities|extracurriculars?|extracurricular activities|involvement|campus involvement|leadership (and|&) (activities|involvement|service)|volunteering|volunteer work|community (service|involvement)|organizations|affiliations|research|publications|presentations)$/, 'entries'],
  [/^((technical|core|key|relevant|additional|computer|professional)\s+)?(skills|competencies)( (and|&) (interests|tools|technologies|certifications|languages|expertise))?$/, 'skills'],
  [/^(technologies|tools|tech stack|skills summary|languages|languages (and|&) tools|areas of expertise|expertise)$/, 'skills'],
  [/^((professional|career|executive)\s+)?(summary|profile|objective)$/, 'text'],
  [/^(about( me)?|summary of qualifications|personal statement)$/, 'text'],
  [/^(certifications?|licenses( (and|&) certifications)?|certifications (and|&) (licenses|awards)|awards?|honors?|honors (and|&) awards|awards (and|&) (honors|achievements)|achievements|accomplishments|relevant coursework|coursework|courses|interests|hobbies|additional information|additional)$/, 'list'],
];

const normHeading = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z& ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function headingKind(text: string): SectionKind | null {
  if (text.length > 48) return null;
  const n = normHeading(text);
  for (const [re, kind] of HEADINGS) if (re.test(n)) return kind;
  return null;
}

function isCapsHeading(t: string) {
  const letters = t.replace(/[^A-Za-z]/g, '');
  return (
    letters.length >= 4 &&
    t.length <= 40 &&
    wordCount(t) <= 4 &&
    /^[A-Z &/]+:?$/.test(t.trim()) &&
    t === t.toUpperCase()
  );
}

function titleCase(s: string) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s&/-])([a-z])/g, (_, p, c) => p + c.toUpperCase()).replace(/\b(And|Of|In|For)\b/g, (w) => w.toLowerCase());
}

// ───────── contacts ─────────

function splitContacts(s: string): string[] {
  return s
    .split(/\s*[|•·◦▪♦⋄∙]\s*|\s{2,}|\s+[-–—]\s+|\t/)
    .map((x) => cleanInline(x).replace(/^(e-?mail|phone|tel|mobile|cell|linkedin|github|web(site)?|portfolio)\s*:\s*/i, ''))
    .filter(Boolean);
}

// ───────── section bodies ─────────

function emptyEntry(): Entry {
  return { id: uid(), title: '', subtitle: '', date: '', location: '', bullets: [] };
}

function placeRight(e: Entry, v: string) {
  const val = cleanInline(v);
  if (!val) return;
  if (isDateLike(val) && !e.date) e.date = val;
  else if (!e.location) e.location = val;
  else if (!e.date) e.date = val;
  else e.subtitle = [e.subtitle, val].filter(Boolean).join(', ');
}

const looksContinued = (l: RawLine, prev: string) => {
  const t = join(l);
  return !!l.cont || /^[a-z(&,%]/.test(t) || (/[,/&-]$/.test(prev.trim()) && !/^[A-Z][a-z]+ [A-Z]/.test(t));
};

function wrapJoin(a: string, b: string) {
  return /-$/.test(a) ? a + b : `${a} ${b}`;
}

function lineHasDate(l: RawLine) {
  if (l.segments.length > 1) return l.segments.slice(1).some(isDateLike);
  return !!splitTrailingDate(cleanInline(l.segments[0])).date;
}

function buildEntries(lines: RawLine[]): Entry[] {
  const out: Entry[] = [];
  let cur: Entry | null = null;
  let headerLines = 0;
  let last: Bullet | null = null;

  for (const l of lines) {
    if (l.bullet) {
      if (!cur) {
        cur = emptyEntry();
        out.push(cur);
        headerLines = 1;
      }
      last = { id: uid(), text: cleanInline(join(l), true) };
      cur.bullets.push(last);
      continue;
    }
    if (l.rightOnly && cur) {
      placeRight(cur, join(l));
      continue;
    }
    if (last && cur && l.segments.length === 1 && looksContinued(l, last.text)) {
      last.text = wrapJoin(last.text, cleanInline(join(l), true));
      continue;
    }

    const [first, ...rest] = l.segments;
    const hasDate = lineHasDate(l);

    // second line of an entry header (role under company, degree under school)
    if (cur && headerLines === 1 && cur.bullets.length === 0 && !(hasDate && cur.date)) {
      const { rest: text, date } = rest.length ? { rest: first, date: '' } : splitTrailingDate(cleanInline(first));
      if (!cur.title) cur.title = cleanInline(text);
      else cur.subtitle = cleanInline(text);
      if (date) placeRight(cur, date);
      rest.forEach((r) => placeRight(cur!, r));
      headerLines = 2;
      continue;
    }
    // a third plain line before any bullets reads best as a bullet (e.g. "Relevant coursework: …")
    if (cur && headerLines >= 2 && cur.bullets.length === 0 && !hasDate && rest.length === 0) {
      last = { id: uid(), text: cleanInline(first, true) };
      cur.bullets.push(last);
      continue;
    }

    cur = emptyEntry();
    out.push(cur);
    headerLines = 1;
    last = null;
    if (rest.length) {
      cur.title = cleanInline(first);
      rest.forEach((r) => placeRight(cur!, r));
    } else {
      const { rest: text, date } = splitTrailingDate(cleanInline(first));
      cur.title = text;
      if (date) cur.date = date;
    }
  }
  for (const e of out) if (!e.bullets.length) e.bullets.push({ id: uid(), text: '' });
  return out;
}

function buildSkills(lines: RawLine[]): SkillRow[] {
  const rows: SkillRow[] = [];
  for (const l of lines) {
    const t = cleanInline(l.segments.join(', '), true);
    const m = t.match(/^\**([^:*]{1,40}?)\**\s*:\s*\**\s*(.*)$/);
    const prev = rows[rows.length - 1];
    if (m) rows.push({ id: uid(), label: m[1].trim(), value: m[2].trim() });
    else if (prev && !l.bullet && looksContinued(l, prev.value)) prev.value = wrapJoin(prev.value, t);
    else rows.push({ id: uid(), label: '', value: t });
  }
  return rows;
}

function buildList(lines: RawLine[]): Bullet[] {
  const items: Bullet[] = [];
  for (const l of lines) {
    const t = cleanInline(l.segments.join(' — '), true);
    const prev = items[items.length - 1];
    if (!l.bullet && prev && looksContinued(l, prev.text)) prev.text = wrapJoin(prev.text, t);
    else items.push({ id: uid(), text: t });
  }
  return items;
}

function pickKind(title: string, lines: RawLine[]): SectionKind {
  const dict = headingKind(title);
  const bullets = lines.filter((l) => l.bullet).length;
  const plain = lines.length - bullets;
  const withRight = lines.filter((l) => !l.bullet && (l.segments.length > 1 || l.rightOnly)).length;
  const colon = lines.filter((l) => /^\**[^:]{1,40}:\s*\S/.test(join(l))).length;
  if (dict === 'skills') return 'skills';
  if (dict === 'text') return bullets > 0 && plain === 0 ? 'list' : 'text';
  if (withRight > 0 || (bullets > 0 && plain > 0)) return 'entries';
  if (lines.length > 0 && bullets === lines.length) return 'list';
  if (colon > 0 && colon >= lines.length * 0.6) return 'skills';
  if (dict === 'entries') return 'entries';
  if (dict) return dict;
  return lines.length <= 3 ? 'text' : 'list';
}

function buildSection(title: string, lines: RawLine[]): Section {
  const kind = pickKind(title, lines);
  const sec: Section = { id: uid(), title: titleCase(cleanInline(title).replace(/:$/, '')), kind, hidden: false, entries: [], skills: [], text: '', items: [] };
  if (kind === 'entries') sec.entries = buildEntries(lines);
  if (kind === 'skills') sec.skills = buildSkills(lines);
  if (kind === 'list') sec.items = buildList(lines);
  if (kind === 'text') sec.text = lines.map((l) => cleanInline(join(l), true)).join(' ');
  return sec;
}

// ───────── main ─────────

export function parseLines(input: RawLine[]): Resume {
  const lines = input
    .map((l) => ({ ...l, segments: l.segments.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean) }))
    .filter((l) => l.segments.length > 0 && !/^(page\s+)?\d+(\s*(of|\/)\s*\d+)?$/i.test(join(l)));

  // In markdown/Word, the heading level used by the first recognizable section heading is "the" section level.
  let sectionLevel: number | null = null;
  for (const l of lines)
    if (l.heading && headingKind(join(l))) {
      sectionLevel = l.level ?? 2;
      break;
    }

  const r = blankResume();
  r.settings = defaultSettings('classic');
  r.contacts = [];
  r.sections = [];

  let seenHeading = false;
  const isHeading = (l: RawLine, idx: number) => {
    if (idx === 0 || l.bullet || l.rightOnly) return false;
    const t = cleanInline(join(l));
    if (l.heading) return !!headingKind(t) || (sectionLevel !== null && l.level === sectionLevel);
    if (l.segments.length > 1) return false;
    if (headingKind(t)) return true;
    return (seenHeading || idx >= 3) && isCapsHeading(t);
  };

  const groups: { title: string; lines: RawLine[] }[] = [];
  const header: RawLine[] = [];
  lines.forEach((l, idx) => {
    if (isHeading(l, idx)) {
      seenHeading = true;
      groups.push({ title: cleanInline(join(l)), lines: [] });
    } else if (groups.length) groups[groups.length - 1].lines.push(l);
    else header.push(l);
  });

  // header: first line is the name, the rest are contact details (or a summary if it reads like prose)
  const summary: string[] = [];
  const contacts: string[] = [];
  header.forEach((l, i) => {
    if (i === 0) {
      const parts = splitContacts(l.segments[0]);
      r.name = titleCase(parts[0] ?? '');
      contacts.push(...parts.slice(1));
      l.segments.slice(1).forEach((s) => contacts.push(...splitContacts(s)));
      return;
    }
    const t = join(l);
    if (wordCount(t) > 14 && !/@/.test(t)) summary.push(cleanInline(t, true));
    else l.segments.forEach((s) => contacts.push(...splitContacts(s)));
  });
  r.contacts = contacts.map((text) => ({ id: uid(), text }));

  if (summary.length)
    r.sections.push({ id: uid(), title: 'Summary', kind: 'text', hidden: false, entries: [], skills: [], text: summary.join(' '), items: [] });
  for (const g of groups) r.sections.push(buildSection(g.title, g.lines));
  return r;
}

/** Plain text or markdown (e.g. copied out of a chat or a Google Doc). */
export function textToLines(text: string): RawLine[] {
  const out: RawLine[] = [];
  for (const raw of text.replace(/ /g, ' ').split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim() || /^\s*([-*_=]\s*){3,}$/.test(line)) continue;
    const h = line.match(/^\s*(#{1,6})\s+(.*)$/);
    if (h) {
      out.push({ segments: [h[2]], heading: true, level: h[1].length });
      continue;
    }
    const { text: t, bullet } = stripBullet(line);
    const segments = t
      .split(/\t+|\s{3,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length) out.push({ segments, bullet });
  }
  return out;
}
