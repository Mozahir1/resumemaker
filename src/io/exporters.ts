import { FONTS, PAGE_SIZES, TEMPLATES } from '../defaults';
import type { Resume } from '../types';
import { contactHref, stripMarks } from '../util';

const has = (s: string) => s.trim().length > 0;

/** Plain text, for pasting into application forms that ask for it. */
export function resumeToText(r: Resume): string {
  const out: string[] = [];
  if (has(r.name)) out.push(r.name.trim());
  const contacts = r.contacts.map((c) => c.text.trim()).filter(Boolean);
  if (contacts.length) out.push(contacts.join(' | '));
  for (const s of r.sections.filter((x) => !x.hidden)) {
    out.push('', s.title.trim().toUpperCase());
    if (s.kind === 'entries')
      s.entries.forEach((e, i) => {
        if (i > 0) out.push('');
        const l1 = [e.title, e.date].filter(has).map((x) => stripMarks(x.trim()));
        const l2 = [e.subtitle, e.location].filter(has).map((x) => stripMarks(x.trim()));
        if (l1.length) out.push(l1.join(' — '));
        if (l2.length) out.push(l2.join(' — '));
        e.bullets.filter((b) => has(b.text)).forEach((b) => out.push(`• ${stripMarks(b.text.trim())}`));
      });
    if (s.kind === 'skills')
      s.skills
        .filter((k) => has(k.label) || has(k.value))
        .forEach((k) => out.push(has(k.label) ? `${k.label.trim().replace(/:$/, '')}: ${stripMarks(k.value.trim())}` : stripMarks(k.value.trim())));
    if (s.kind === 'text' && has(s.text)) out.push(stripMarks(s.text.trim()));
    if (s.kind === 'list') s.items.filter((b) => has(b.text)).forEach((b) => out.push(`• ${stripMarks(b.text.trim())}`));
  }
  return out.join('\n') + '\n';
}

/** A real Word document mirroring the template: tab-stop dates, true bullet lists, ruled headings. */
export async function resumeToDocx(r: Resume): Promise<Blob> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    LevelFormat,
    Packer,
    Paragraph,
    Tab,
    TabStopType,
    TextRun,
  } = await import('docx');
  type Para = InstanceType<typeof Paragraph>;
  type Run = InstanceType<typeof TextRun>;

  const s = r.settings;
  const page = PAGE_SIZES[s.pageSize];
  const tw = (inch: number) => Math.round(inch * 1440);
  const pt = (v: number) => Math.round(v * 20);
  const half = (v: number) => Math.round(v * 2);
  const contentW = tw(page.w - s.margins.left - s.margins.right);
  const rail = tw(1.2 + 0.16);
  const left = s.datePosition === 'left';
  const accent = s.accent.replace('#', '');
  const tpl = r.template;
  const muted = tpl === 'modern' || tpl === 'minimal';

  const runs = (text: string, opts: { bold?: boolean; italics?: boolean; color?: string } = {}): Run[] =>
    text
      .trim()
      .split(/(\*\*[^*]+\*\*)/g)
      .filter(Boolean)
      .map((p) =>
        p.length > 4 && p.startsWith('**') && p.endsWith('**')
          ? new TextRun({ text: p.slice(2, -2), ...opts, bold: true })
          : new TextRun({ text: p, ...opts }),
      );

  const children: Para[] = [];
  const centered = tpl === 'classic';

  if (has(r.name))
    children.push(
      new Paragraph({
        alignment: centered ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 40 },
        children: [new TextRun({ text: r.name.trim(), bold: true, size: half(s.nameSize), color: tpl === 'modern' ? accent : undefined })],
      }),
    );

  const contacts = r.contacts.map((c) => c.text.trim()).filter(Boolean);
  if (contacts.length) {
    const sep = ` ${TEMPLATES[tpl].separator} `;
    const kids: (Run | InstanceType<typeof ExternalHyperlink>)[] = [];
    contacts.forEach((c, i) => {
      if (i > 0) kids.push(new TextRun({ text: sep, color: '555555' }));
      const href = contactHref(c);
      kids.push(href ? new ExternalHyperlink({ link: href, children: [new TextRun({ text: c })] }) : new TextRun({ text: c }));
    });
    children.push(
      new Paragraph({
        alignment: centered ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: kids,
        border: tpl === 'rail' ? { bottom: { style: BorderStyle.SINGLE, size: 12, color: accent, space: 4 } } : undefined,
      }),
    );
  }

  const indent = left ? { left: rail } : undefined;
  const bulletRef = left ? 'bullets-rail' : 'bullets';
  const bulletPara = (text: string, last: boolean) =>
    new Paragraph({ numbering: { reference: bulletRef, level: 0 }, spacing: { after: last ? 0 : pt(s.bulletGap) }, children: runs(text) });

  for (const sec of r.sections.filter((x) => !x.hidden)) {
    const caps = tpl !== 'classic';
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: pt(s.sectionGap), after: pt(s.sectionGap * 0.3 + 2) },
        border:
          tpl === 'minimal'
            ? undefined
            : { bottom: { style: BorderStyle.SINGLE, size: tpl === 'modern' ? 10 : tpl === 'rail' ? 4 : 6, color: tpl === 'rail' ? '9A9A9A' : accent, space: 1 } },
        children: [
          new TextRun({
            text: sec.title.trim(),
            bold: true,
            size: half(s.headingSize),
            color: accent,
            smallCaps: !caps,
            allCaps: caps,
            characterSpacing: caps ? 20 : 10,
          }),
        ],
      }),
    );

    if (sec.kind === 'entries') {
      sec.entries.forEach((e, i) => {
        const before = i > 0 ? pt(s.entryGap) : 0;
        const bullets = e.bullets.filter((b) => has(b.text));
        const subColor = muted ? '3A3A3A' : undefined;
        if (left) {
          const lines: [string, Run[]][] = [];
          if (has(e.title) || has(e.date)) lines.push([e.date.trim(), runs(e.title, { bold: true })]);
          if (has(e.subtitle) || has(e.location)) lines.push([e.location.trim(), runs(e.subtitle, { italics: !muted, color: subColor })]);
          lines.forEach(([side, main], k) =>
            children.push(
              new Paragraph({
                keepNext: true,
                spacing: { before: k === 0 ? before : 0 },
                indent: { left: rail, hanging: rail },
                tabStops: [{ type: TabStopType.LEFT, position: rail }],
                children: [new TextRun({ text: side, bold: k === 0 }), new TextRun({ children: [new Tab()] }), ...main],
              }),
            ),
          );
        } else {
          if (has(e.title) || has(e.date))
            children.push(
              new Paragraph({
                keepNext: true,
                spacing: { before },
                tabStops: [{ type: TabStopType.RIGHT, position: contentW }],
                children: [...runs(e.title, { bold: true }), ...(has(e.date) ? [new TextRun({ children: [new Tab(), e.date.trim()] })] : [])],
              }),
            );
          if (has(e.subtitle) || has(e.location))
            children.push(
              new Paragraph({
                keepNext: bullets.length > 0,
                tabStops: [{ type: TabStopType.RIGHT, position: contentW }],
                children: [
                  ...runs(e.subtitle, { italics: !muted, color: subColor }),
                  ...(has(e.location) ? [new TextRun({ children: [new Tab(), e.location.trim()], italics: !muted, color: subColor })] : []),
                ],
              }),
            );
        }
        bullets.forEach((b, k) => children.push(bulletPara(b.text, k === bullets.length - 1)));
      });
    }
    if (sec.kind === 'skills')
      sec.skills
        .filter((k) => has(k.label) || has(k.value))
        .forEach((k) =>
          children.push(
            new Paragraph({
              indent,
              spacing: { after: pt(s.bulletGap) },
              children: [...(has(k.label) ? [new TextRun({ text: `${k.label.trim().replace(/:$/, '')}: `, bold: true })] : []), ...runs(k.value)],
            }),
          ),
        );
    if (sec.kind === 'text' && has(sec.text)) children.push(new Paragraph({ indent, children: runs(sec.text) }));
    if (sec.kind === 'list') {
      const items = sec.items.filter((b) => has(b.text));
      items.forEach((b, k) => children.push(bulletPara(b.text, k === items.length - 1)));
    }
  }

  const bulletLevel = (leftIndent: number) => [
    {
      level: 0,
      format: LevelFormat.BULLET,
      text: '•',
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: leftIndent, hanging: 230 } } },
    },
  ];

  const doc = new Document({
    creator: r.name.trim() || 'Resume Maker',
    title: `${r.name.trim()} Resume`.trim(),
    styles: {
      default: {
        document: {
          run: { font: FONTS[s.fontFamily].docx, size: half(s.fontSize) },
          paragraph: { spacing: { line: Math.round((240 * s.lineHeight) / 1.17) } },
        },
      },
    },
    numbering: {
      config: [
        { reference: 'bullets', levels: bulletLevel(300) },
        { reference: 'bullets-rail', levels: bulletLevel(rail + 300) },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: tw(page.w), height: tw(page.h) },
            margin: { top: tw(s.margins.top), right: tw(s.margins.right), bottom: tw(s.margins.bottom), left: tw(s.margins.left) },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBlob(doc);
}
