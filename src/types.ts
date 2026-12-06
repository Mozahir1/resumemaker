export type TemplateId = 'classic' | 'modern' | 'rail' | 'minimal';
export type PageSize = 'letter' | 'a4';
export type SectionKind = 'entries' | 'skills' | 'text' | 'list';
export type FontId =
  | 'garamond'
  | 'sourceSerif'
  | 'times'
  | 'georgia'
  | 'lato'
  | 'sourceSans'
  | 'inter'
  | 'arial';

export interface Margins {
  top: number; // inches
  right: number;
  bottom: number;
  left: number;
}

export interface Settings {
  pageSize: PageSize;
  margins: Margins;
  marginsLinked: boolean;
  fontFamily: FontId;
  fontSize: number; // pt
  nameSize: number; // pt
  headingSize: number; // pt
  lineHeight: number; // unitless
  sectionGap: number; // pt
  entryGap: number; // pt
  bulletGap: number; // pt
  accent: string;
  datePosition: 'right' | 'left';
}

export interface Bullet {
  id: string;
  text: string;
}

export interface Entry {
  id: string;
  title: string; // bold heading (company, school, project)
  subtitle: string; // italic line (role, degree)
  date: string;
  location: string;
  bullets: Bullet[];
}

export interface SkillRow {
  id: string;
  label: string;
  value: string;
}

export interface Section {
  id: string;
  title: string;
  kind: SectionKind;
  hidden: boolean;
  entries: Entry[];
  skills: SkillRow[];
  text: string;
  items: Bullet[];
}

export interface Contact {
  id: string;
  text: string;
}

export interface Resume {
  id: string;
  docName: string;
  updatedAt: number;
  template: TemplateId;
  settings: Settings;
  name: string;
  contacts: Contact[];
  sections: Section[];
}

/** Mutator passed to every editor. `key` lets rapid typing in one field collapse into a single undo step. */
export type Update = (fn: (draft: Resume) => void, key?: string) => void;
