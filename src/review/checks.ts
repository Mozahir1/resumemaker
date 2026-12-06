import type { Resume } from '../types';
import { stripMarks } from '../util';

export interface Check {
  level: 'warn' | 'info' | 'ok';
  message: string;
  path?: string;
}

function dateStyle(d: string): string | null {
  if (/\b\d{1,2}\/\d{2,4}\b/.test(d)) return 'numeric (01/2024)';
  if (/\b(january|february|march|april|june|july|august|september|october|november|december)\b/i.test(d)) return 'full month (January 2024)';
  if (/\b(jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?\b/i.test(d)) return 'short month (Jan 2024)';
  return null;
}

/** Small, mechanical things that are easy to miss and annoying to reprompt for. */
export function runChecks(r: Resume, fill: number | null): Check[] {
  const out: Check[] = [];
  const visible = r.sections.filter((s) => !s.hidden);
  const contacts = r.contacts.map((c) => c.text.trim()).filter(Boolean);

  if (!r.name.trim()) out.push({ level: 'warn', message: 'Add your name to the header.', path: 'name' });
  if (!contacts.some((c) => /@/.test(c)))
    out.push({ level: 'warn', message: 'No email address in your contact info.', path: r.contacts[0] ? `contact:${r.contacts[0].id}` : 'name' });
  if (!contacts.some((c) => /\d{3}.*\d{4}/.test(c)))
    out.push({ level: 'info', message: 'No phone number in your contact info.', path: r.contacts[0] ? `contact:${r.contacts[0].id}` : 'name' });

  if (fill !== null) {
    if (fill > 1.001)
      out.push({ level: 'warn', message: `Content runs onto page ${Math.ceil(fill)}. Use “Fit to one page” on the Design tab, trim bullets, or reduce margins.` });
    else if (fill < 0.85)
      out.push({ level: 'info', message: `The page is only ${Math.round(fill * 100)}% full. “Fit to one page” can spread things out to fill it.` });
  }

  const dates: { text: string; path: string }[] = [];
  const bullets: { text: string; path: string }[] = [];

  for (const s of visible) {
    if (!s.title.trim()) out.push({ level: 'warn', message: 'A section has no title.', path: `section:${s.id}` });
    if (s.kind === 'entries') {
      if (!s.entries.length) out.push({ level: 'info', message: `“${s.title}” has no entries.`, path: `section:${s.id}` });
      for (const e of s.entries) {
        const name = e.title.trim() || e.subtitle.trim() || 'an entry';
        if (!e.title.trim() && !e.subtitle.trim())
          out.push({ level: 'warn', message: `An entry in “${s.title}” has no heading.`, path: `entry:${e.id}:title` });
        if (e.date.trim()) dates.push({ text: e.date, path: `entry:${e.id}:date` });
        else if (/exper|work|employ|educ/i.test(s.title))
          out.push({ level: 'info', message: `${name} has no date.`, path: `entry:${e.id}:date` });
        for (const b of e.bullets) if (b.text.trim()) bullets.push({ text: b.text.trim(), path: `bullet:${b.id}` });
      }
    }
    if (s.kind === 'list') for (const b of s.items) if (b.text.trim()) bullets.push({ text: b.text.trim(), path: `bullet:${b.id}` });
  }

  // date format consistency
  const styles = new Map<string, string>();
  for (const d of dates) {
    const st = dateStyle(d.text);
    if (st && !styles.has(st)) styles.set(st, d.path);
  }
  if (styles.size > 1) {
    const [, path] = [...styles.entries()][1];
    out.push({ level: 'warn', message: `Dates mix formats: ${[...styles.keys()].join(' and ')}. Pick one.`, path });
  }
  const hyphen = dates.find((d) => /\d\s?-\s?(\d|[A-Za-z])/.test(d.text) || /\s-\s/.test(d.text));
  const dash = dates.find((d) => /–|—/.test(d.text));
  if (hyphen && dash)
    out.push({ level: 'info', message: 'Some date ranges use a hyphen (-) and others a dash (–).', path: hyphen.path });

  // bullet punctuation consistency
  const withPeriod = bullets.filter((b) => /[.]$/.test(stripMarks(b.text)));
  const without = bullets.filter((b) => !/[.!?]$/.test(stripMarks(b.text)));
  if (withPeriod.length && without.length) {
    const minority = withPeriod.length < without.length ? withPeriod : without;
    out.push({
      level: 'warn',
      message: `${withPeriod.length} bullet${withPeriod.length > 1 ? 's end' : ' ends'} with a period and ${without.length} ${without.length > 1 ? 'don’t' : 'doesn’t'}. Make them consistent.`,
      path: minority[0].path,
    });
  }

  // long bullets
  for (const b of bullets) {
    if (stripMarks(b.text).length > 220)
      out.push({ level: 'info', message: `Long bullet (${stripMarks(b.text).length} characters) will wrap to 3+ lines: “${stripMarks(b.text).slice(0, 48)}…”`, path: b.path });
  }

  // repeated opening verbs
  const firstWords = new Map<string, { n: number; path: string }>();
  for (const b of bullets) {
    const w = stripMarks(b.text).split(/\s+/)[0]?.replace(/[^A-Za-z]/g, '').toLowerCase();
    if (!w || w.length < 3) continue;
    const cur = firstWords.get(w);
    if (cur) cur.n++;
    else firstWords.set(w, { n: 1, path: b.path });
  }
  for (const [w, { n, path }] of firstWords)
    if (n >= 3) out.push({ level: 'info', message: `${n} bullets start with “${w[0].toUpperCase() + w.slice(1)}”. Try varying your verbs.`, path });

  // stray whitespace / doubled words
  for (const b of bullets) {
    if (/\s{2,}/.test(b.text)) out.push({ level: 'info', message: `Double space in “${b.text.slice(0, 40)}…”`, path: b.path });
    const dup = b.text.match(/\b(\w+)\s+\1\b/i);
    if (dup && !/^\d+$/.test(dup[1])) out.push({ level: 'warn', message: `Repeated word “${dup[1]} ${dup[1]}”.`, path: b.path });
  }

  const hidden = r.sections.filter((s) => s.hidden);
  if (hidden.length)
    out.push({ level: 'info', message: `Hidden from the resume: ${hidden.map((s) => `“${s.title}”`).join(', ')}.`, path: `section:${hidden[0].id}` });

  return out;
}
