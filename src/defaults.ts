import type {
  Bullet,
  Entry,
  FontId,
  PageSize,
  Resume,
  Section,
  SectionKind,
  Settings,
  SkillRow,
  TemplateId,
} from './types';

export const uid = () => Math.random().toString(36).slice(2, 10);

export const PAGE_SIZES: Record<PageSize, { label: string; w: number; h: number; css: string }> = {
  letter: { label: 'US Letter', w: 8.5, h: 11, css: 'letter' },
  a4: { label: 'A4', w: 8.27, h: 11.69, css: 'A4' },
};

/** `docx` is the closest font a recruiter's copy of Word will actually have. */
export const FONTS: Record<FontId, { label: string; css: string; docx: string; group: 'Serif' | 'Sans-serif' }> = {
  garamond: { label: 'EB Garamond', css: "'EB Garamond', Garamond, 'Times New Roman', serif", docx: 'Garamond', group: 'Serif' },
  sourceSerif: { label: 'Source Serif', css: "'Source Serif 4', Georgia, serif", docx: 'Georgia', group: 'Serif' },
  times: { label: 'Times New Roman', css: "'Times New Roman', Times, serif", docx: 'Times New Roman', group: 'Serif' },
  georgia: { label: 'Georgia', css: 'Georgia, serif', docx: 'Georgia', group: 'Serif' },
  lato: { label: 'Lato', css: "'Lato', Calibri, Arial, sans-serif", docx: 'Calibri', group: 'Sans-serif' },
  sourceSans: { label: 'Source Sans', css: "'Source Sans 3', Calibri, Arial, sans-serif", docx: 'Calibri', group: 'Sans-serif' },
  inter: { label: 'Inter', css: "'Inter', Arial, sans-serif", docx: 'Arial', group: 'Sans-serif' },
  arial: { label: 'Arial', css: 'Arial, Helvetica, sans-serif', docx: 'Arial', group: 'Sans-serif' },
};

const BASE_SETTINGS: Settings = {
  pageSize: 'letter',
  margins: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
  marginsLinked: false,
  fontFamily: 'garamond',
  fontSize: 11,
  nameSize: 24,
  headingSize: 12,
  lineHeight: 1.2,
  sectionGap: 10,
  entryGap: 6,
  bulletGap: 1,
  accent: '#111111',
  datePosition: 'right',
};

export interface TemplateDef {
  label: string;
  description: string;
  separator: string;
  defaults: Partial<Settings>;
}

/** Templates only change styling. Content and your spacing tweaks carry over when you switch. */
export const TEMPLATES: Record<TemplateId, TemplateDef> = {
  classic: {
    label: 'Classic',
    description: 'Centered header, ruled small-caps headings, serif. The safe, timeless choice.',
    separator: '|',
    defaults: { fontFamily: 'garamond', accent: '#111111', datePosition: 'right', fontSize: 11, nameSize: 24, headingSize: 12.5 },
  },
  modern: {
    label: 'Modern',
    description: 'Left-aligned, colored name and headings, clean sans-serif.',
    separator: '•',
    defaults: { fontFamily: 'lato', accent: '#1f4e79', datePosition: 'right', fontSize: 10, nameSize: 25, headingSize: 10.5 },
  },
  rail: {
    label: 'Left Rail',
    description: 'Dates and locations in a left column so timelines scan quickly.',
    separator: '|',
    defaults: { fontFamily: 'sourceSans', accent: '#111111', datePosition: 'left', fontSize: 10.5, nameSize: 24, headingSize: 11 },
  },
  minimal: {
    label: 'Minimal',
    description: 'Quiet, airy headings with no rules. Great for dense resumes.',
    separator: '·',
    defaults: { fontFamily: 'inter', accent: '#444444', datePosition: 'right', fontSize: 9.5, nameSize: 22, headingSize: 9 },
  },
};

export function defaultSettings(template: TemplateId): Settings {
  return { ...BASE_SETTINGS, margins: { ...BASE_SETTINGS.margins }, ...TEMPLATES[template].defaults };
}

export const ACCENTS = ['#111111', '#444444', '#1f4e79', '#0f5c5c', '#5b2a86', '#8a1c1c', '#2d5016'];

export const bullet = (text = ''): Bullet => ({ id: uid(), text });

export function newEntry(partial: Partial<Entry> = {}): Entry {
  return { id: uid(), title: '', subtitle: '', date: '', location: '', bullets: [bullet()], ...partial };
}

export const skillRow = (label = '', value = ''): SkillRow => ({ id: uid(), label, value });

export function newSection(kind: SectionKind, title: string): Section {
  return {
    id: uid(),
    title,
    kind,
    hidden: false,
    entries: kind === 'entries' ? [newEntry()] : [],
    skills: kind === 'skills' ? [skillRow()] : [],
    text: '',
    items: kind === 'list' ? [bullet()] : [],
  };
}

export const SECTION_PRESETS: { title: string; kind: SectionKind; label?: string }[] = [
  { title: 'Education', kind: 'entries' },
  { title: 'Experience', kind: 'entries' },
  { title: 'Projects', kind: 'entries' },
  { title: 'Leadership & Activities', kind: 'entries' },
  { title: 'Skills', kind: 'skills' },
  { title: 'Summary', kind: 'text' },
  { title: 'Certifications', kind: 'list' },
  { title: 'Awards & Honors', kind: 'list' },
  { title: 'New Section', kind: 'entries', label: 'Custom — entries with bullets' },
  { title: 'New Section', kind: 'list', label: 'Custom — bullet list' },
  { title: 'New Section', kind: 'skills', label: 'Custom — label: value rows' },
  { title: 'New Section', kind: 'text', label: 'Custom — paragraph' },
];

export const KIND_LABELS: Record<SectionKind, string> = {
  entries: 'Entries',
  list: 'Bullet list',
  skills: 'Label: value',
  text: 'Paragraph',
};

export function placeholdersFor(sectionTitle: string) {
  const t = sectionTitle.toLowerCase();
  if (/educ|school|academ/.test(t))
    return { title: 'University name', subtitle: 'Degree, major — GPA (optional)', date: 'Aug 2021 – May 2025', location: 'City, ST', noun: 'school' };
  if (/project/.test(t))
    return { title: 'Project name | Tools used', subtitle: 'Role or one-line description (optional)', date: 'Jan 2024', location: 'Link (optional)', noun: 'project' };
  if (/lead|activit|volunt|involve|organi/.test(t))
    return { title: 'Organization', subtitle: 'Your role', date: 'Sep 2022 – Present', location: 'City, ST', noun: 'activity' };
  if (/exper|work|employ|intern|history/.test(t))
    return { title: 'Company', subtitle: 'Job title', date: 'Jun 2024 – Aug 2024', location: 'City, ST', noun: 'job' };
  return { title: 'Heading', subtitle: 'Subheading', date: 'Date', location: 'Location', noun: 'entry' };
}

export const CONTACT_PLACEHOLDERS = ['(555) 123-4567', 'you@email.com', 'linkedin.com/in/you', 'github.com/you or website', 'City, ST'];

export function blankResume(): Resume {
  return {
    id: uid(),
    docName: 'Untitled resume',
    updatedAt: Date.now(),
    template: 'classic',
    settings: defaultSettings('classic'),
    name: '',
    contacts: CONTACT_PLACEHOLDERS.slice(0, 4).map(() => ({ id: uid(), text: '' })),
    sections: [
      newSection('entries', 'Education'),
      newSection('entries', 'Experience'),
      newSection('entries', 'Projects'),
      newSection('skills', 'Skills'),
    ],
  };
}

export function sampleResume(): Resume {
  const b = (...texts: string[]) => texts.map((t) => bullet(t));
  return {
    id: uid(),
    docName: 'Sample resume',
    updatedAt: Date.now(),
    template: 'classic',
    settings: defaultSettings('classic'),
    name: 'Jordan Rivera',
    contacts: ['(555) 123-4567', 'jordan.rivera@email.com', 'linkedin.com/in/jordanrivera', 'github.com/jrivera', 'Austin, TX'].map(
      (text) => ({ id: uid(), text }),
    ),
    sections: [
      {
        ...newSection('entries', 'Education'),
        entries: [
          newEntry({
            title: 'University of Texas at Austin',
            subtitle: 'B.S. Computer Science, Minor in Business — GPA 3.8/4.0',
            date: 'Aug 2021 – May 2025',
            location: 'Austin, TX',
            bullets: b('Relevant coursework: Data Structures, Algorithms, Databases, Operating Systems, Machine Learning'),
          }),
        ],
      },
      {
        ...newSection('entries', 'Experience'),
        entries: [
          newEntry({
            title: 'Cedar Analytics',
            subtitle: 'Software Engineering Intern',
            date: 'May 2024 – Aug 2024',
            location: 'Austin, TX',
            bullets: b(
              'Built a **real-time** dashboard in React and TypeScript used by 40+ analysts, cutting report prep time by 30%',
              'Designed REST endpoints in Node.js and PostgreSQL serving 2M requests per day with p95 latency under 120 ms',
              'Wrote integration tests that raised coverage from 54% to 81% and caught 3 regressions before release',
            ),
          }),
          newEntry({
            title: 'Harbor Health Lab, UT Austin',
            subtitle: 'Undergraduate Research Assistant',
            date: 'Sep 2023 – May 2024',
            location: 'Austin, TX',
            bullets: b(
              'Cleaned and analyzed 1.2M patient records in Python (pandas) to study readmission risk factors',
              'Trained a gradient-boosted model that improved readmission prediction AUC from 0.71 to 0.78',
            ),
          }),
        ],
      },
      {
        ...newSection('entries', 'Projects'),
        entries: [
          newEntry({
            title: 'Budget Buddy | React, Node.js, PostgreSQL',
            date: 'Jan 2024',
            bullets: b(
              'Shipped a personal finance app with bank CSV import and category rules, used by 300+ students',
              'Implemented a rules engine that auto-categorizes 92% of transactions without user input',
            ),
          }),
        ],
      },
      {
        ...newSection('skills', 'Skills'),
        skills: [
          skillRow('Languages', 'TypeScript, JavaScript, Python, Java, SQL, C'),
          skillRow('Frameworks', 'React, Node.js, Express, Flask, pandas, scikit-learn'),
          skillRow('Tools', 'Git, Docker, PostgreSQL, AWS (EC2, S3), Linux, Figma'),
        ],
      },
    ],
  };
}

const KINDS: SectionKind[] = ['entries', 'skills', 'text', 'list'];

/** Make any stored or imported JSON safe to use, filling in anything missing. */
export function normalizeResume(raw: unknown): Resume {
  const r = (raw ?? {}) as Record<string, any>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const tpl: TemplateId = r.template in TEMPLATES ? r.template : 'classic';
  const defs = defaultSettings(tpl);
  const settings: Settings = { ...defs, ...(r.settings ?? {}), margins: { ...defs.margins, ...(r.settings?.margins ?? {}) } };
  if (!(settings.fontFamily in FONTS)) settings.fontFamily = defs.fontFamily;
  if (!(settings.pageSize in PAGE_SIZES)) settings.pageSize = 'letter';
  const bullets = (arr: unknown): Bullet[] =>
    Array.isArray(arr) ? arr.map((x) => ({ id: str(x?.id) || uid(), text: typeof x === 'string' ? x : str(x?.text) })) : [];
  return {
    id: str(r.id) || uid(),
    docName: str(r.docName) || 'Imported resume',
    updatedAt: Number(r.updatedAt) || Date.now(),
    template: tpl,
    settings,
    name: str(r.name),
    contacts: Array.isArray(r.contacts)
      ? r.contacts.map((c: any) => ({ id: str(c?.id) || uid(), text: typeof c === 'string' ? c : str(c?.text) }))
      : [],
    sections: Array.isArray(r.sections)
      ? r.sections.map((s: any) => ({
          id: str(s?.id) || uid(),
          title: str(s?.title),
          kind: KINDS.includes(s?.kind) ? s.kind : 'entries',
          hidden: !!s?.hidden,
          entries: Array.isArray(s?.entries)
            ? s.entries.map((e: any) => ({
                id: str(e?.id) || uid(),
                title: str(e?.title),
                subtitle: str(e?.subtitle),
                date: str(e?.date),
                location: str(e?.location),
                bullets: bullets(e?.bullets),
              }))
            : [],
          skills: Array.isArray(s?.skills)
            ? s.skills.map((k: any) => ({ id: str(k?.id) || uid(), label: str(k?.label), value: str(k?.value) }))
            : [],
          text: str(s?.text),
          items: bullets(s?.items),
        }))
      : [],
  };
}
