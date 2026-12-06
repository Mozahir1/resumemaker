import { normalizeResume, uid } from '../defaults';
import type { Resume } from '../types';
import { parseLines, stripBullet, textToLines, type RawLine } from './parse';

/** Read text out of a PDF, keeping enough layout (gaps, indents) to tell titles, dates and bullets apart. */
async function pdfToLines(buf: ArrayBuffer): Promise<RawLine[]> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;

  type Item = { str: string; x: number; y: number; w: number; fs: number };
  type Seg = { text: string; x: number; end: number };
  type PLine = { y: number; fs: number; items: Item[]; segs: Seg[]; pageW: number };
  const all: PLine[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const pageW = page.getViewport({ scale: 1 }).width;
    const tc = await page.getTextContent();
    const items: Item[] = [];
    for (const it of tc.items) {
      if (!('str' in it) || !it.str.trim()) continue;
      const [a, b, c, d, e, f] = it.transform as number[];
      const fs = Math.hypot(c, d) || Math.hypot(a, b) || it.height || 10;
      items.push({ str: it.str, x: e, y: f, w: it.width, fs });
    }
    items.sort((A, B) => B.y - A.y || A.x - B.x);
    const lines: PLine[] = [];
    for (const it of items) {
      const ln = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, Math.min(l.fs, it.fs) * 0.45));
      if (ln) {
        ln.items.push(it);
        ln.fs = Math.max(ln.fs, it.fs);
      } else lines.push({ y: it.y, fs: it.fs, items: [it], segs: [], pageW });
    }
    lines.sort((a, b) => b.y - a.y);
    for (const ln of lines) {
      ln.items.sort((a, b) => a.x - b.x);
      for (const it of ln.items) {
        const last = ln.segs[ln.segs.length - 1];
        const gap = last ? it.x - last.end : 0;
        if (!last || gap > Math.max(ln.fs * 2.2, 14)) ln.segs.push({ text: it.str, x: it.x, end: it.x + it.w });
        else {
          const space = gap > ln.fs * 0.15 && !last.text.endsWith(' ') && !it.str.startsWith(' ');
          last.text += (space ? ' ' : '') + it.str;
          last.end = Math.max(last.end, it.x + it.w);
        }
      }
      all.push(ln);
    }
  }

  const minX = Math.min(...all.map((l) => l.segs[0]?.x ?? Infinity));
  const parsed = all.map((ln) => {
    let segs = ln.segs.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text);
    let bullet = false;
    // bullet glyph that ended up as its own piece
    if (segs.length > 1 && segs[0].text.length === 1 && !/[A-Za-z0-9]/.test(segs[0].text)) {
      segs = segs.slice(1);
      bullet = true;
    }
    const first = stripBullet(segs[0]?.text ?? '');
    if (first.bullet && segs[0]) {
      segs[0] = { ...segs[0], text: first.text };
      bullet = true;
    }
    const x0 = ln.segs[0]?.x ?? 0;
    const rightOnly = segs.length === 1 && !bullet && x0 > ln.pageW * 0.55;
    const indented = !bullet && segs.length === 1 && !rightOnly && x0 > minX + ln.fs * 0.8 && x0 < ln.pageW * 0.3;
    return { segments: segs.map((s) => s.text), bullet, indented, rightOnly };
  });

  // Some PDFs draw bullets as shapes, leaving no "•" in the text. Then an indented line that starts
  // with a capital is a new bullet and one that starts lowercase is a wrapped continuation.
  const glyphBullets = parsed.some((l) => l.bullet);
  return parsed.map(({ indented, ...l }): RawLine => {
    if (!indented) return l;
    if (glyphBullets) return { ...l, cont: true };
    return /^[a-z(&,%]/.test(l.segments[0]) ? { ...l, cont: true } : { ...l, bullet: true };
  });
}

/** Word files: real list items become bullets; tab-separated text (dates at the right edge) becomes pieces. */
async function docxToLines(buf: ArrayBuffer): Promise<RawLine[]> {
  const mammoth = (await import('mammoth')).default;
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buf });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: RawLine[] = [];
  const splitTabs = (t: string) =>
    t
      .split(/\t+|\s{3,}/)
      .map((s) => s.trim())
      .filter(Boolean);
  const ownText = (el: Element) =>
    Array.from(el.childNodes)
      .filter((n) => !(n instanceof Element && /^(UL|OL)$/.test(n.tagName)))
      .map((n) => n.textContent ?? '')
      .join('');

  const list = (el: Element) => {
    for (const li of Array.from(el.children)) {
      if (li.tagName !== 'LI') continue;
      const t = ownText(li);
      if (t.trim()) out.push({ segments: splitTabs(stripBullet(t).text), bullet: true });
      for (const nested of Array.from(li.children)) if (/^(UL|OL)$/.test(nested.tagName)) list(nested);
    }
  };

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName;
      if (tag === 'UL' || tag === 'OL') list(child);
      else if (/^H[1-6]$/.test(tag)) {
        const t = child.textContent ?? '';
        if (t.trim()) out.push({ segments: [t.trim()], heading: true, level: Number(tag[1]) });
      } else if (tag === 'P') {
        const t = child.textContent ?? '';
        const { text, bullet } = stripBullet(t);
        const segments = splitTabs(text);
        if (segments.length) out.push({ segments, bullet });
      } else if (tag === 'TABLE') {
        for (const row of Array.from(child.querySelectorAll('tr'))) {
          const cells = Array.from(row.children);
          const simple = cells.every((c) => c.querySelectorAll('p, li').length <= 1);
          if (simple) {
            const segments = cells.map((c) => (c.textContent ?? '').trim()).filter(Boolean);
            if (segments.length) out.push({ segments });
          } else cells.forEach((c) => walk(c));
        }
      } else walk(child);
    }
  };
  walk(doc.body);
  return out;
}

function finalize(r: Resume, docName: string): Resume {
  if (!r.name && r.sections.length === 0)
    throw new Error('No text found. If this is a scanned PDF (an image), it can’t be read. Try the Word file or paste the text instead.');
  r.docName = docName;
  return r;
}

export async function importFile(file: File): Promise<Resume> {
  const base = file.name.replace(/\.[^.]+$/, '');
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'json') {
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw new Error('That JSON file isn’t valid.');
    }
    const r = normalizeResume(raw);
    r.id = uid();
    return r;
  }
  if (ext === 'pdf') return finalize(parseLines(await pdfToLines(await file.arrayBuffer())), base);
  if (ext === 'docx') return finalize(parseLines(await docxToLines(await file.arrayBuffer())), base);
  if (ext === 'doc') throw new Error('Old .doc files aren’t supported. Open it in Word or Google Docs and save as .docx or PDF.');
  if (['txt', 'md', 'markdown', 'text'].includes(ext) || file.type.startsWith('text/'))
    return finalize(parseLines(textToLines(await file.text())), base);
  throw new Error('Unsupported file. Use PDF, Word (.docx), text/markdown, or a Resume Maker .json file.');
}

export function importText(text: string): Resume {
  return finalize(parseLines(textToLines(text)), 'Pasted resume');
}
