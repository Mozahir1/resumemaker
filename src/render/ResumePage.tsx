import { Fragment, forwardRef, type CSSProperties, type MouseEvent, type Ref } from 'react';
import { FONTS, PAGE_SIZES, TEMPLATES } from '../defaults';
import type { Entry, Resume, Section, Settings } from '../types';
import { contactHref } from '../util';

export function resumeVars(s: Settings): Record<string, string> {
  const page = PAGE_SIZES[s.pageSize];
  return {
    '--font': FONTS[s.fontFamily].css,
    '--fs': `${s.fontSize}pt`,
    '--name-fs': `${s.nameSize}pt`,
    '--head-fs': `${s.headingSize}pt`,
    '--lh': String(s.lineHeight),
    '--sec-gap': `${s.sectionGap}pt`,
    '--entry-gap': `${s.entryGap}pt`,
    '--bullet-gap': `${s.bulletGap}pt`,
    '--accent': s.accent,
    '--mt': `${s.margins.top}in`,
    '--mr': `${s.margins.right}in`,
    '--mb': `${s.margins.bottom}in`,
    '--ml': `${s.margins.left}in`,
    '--page-w': `${page.w}in`,
    '--page-h': `${page.h}in`,
  };
}

/** `**bold**` is the only markup. Everything else is plain text. */
export function RichText({ text }: { text: string }) {
  const parts = text.trim().split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.length > 4 && p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

const has = (s: string) => s.trim().length > 0;

function EntryView({ e, left }: { e: Entry; left: boolean }) {
  const bullets = e.bullets.filter((b) => has(b.text));
  const list = bullets.length > 0 && (
    <ul className="rp-bullets">
      {bullets.map((b) => (
        <li key={b.id} data-f={`bullet:${b.id}`}>
          <span className="rp-dot">•</span>
          <RichText text={b.text} />
        </li>
      ))}
    </ul>
  );
  const title = has(e.title) && (
    <span className="rp-title" data-f={`entry:${e.id}:title`}>
      <RichText text={e.title} />
    </span>
  );
  const subtitle = has(e.subtitle) && (
    <span className="rp-subtitle" data-f={`entry:${e.id}:subtitle`}>
      <RichText text={e.subtitle} />
    </span>
  );
  const date = has(e.date) && (
    <span className="rp-date" data-f={`entry:${e.id}:date`}>
      {e.date.trim()}
    </span>
  );
  const loc = has(e.location) && (
    <span className="rp-loc" data-f={`entry:${e.id}:location`}>
      {e.location.trim()}
    </span>
  );

  if (left) {
    return (
      <div className="rp-entry">
        <div className="rp-side">
          {date}
          {loc}
        </div>
        <div className="rp-main">
          {title}
          {subtitle}
          {list}
        </div>
      </div>
    );
  }
  return (
    <div className="rp-entry">
      {(title || date) && (
        <div className="rp-row">
          {title || <span />}
          {date}
        </div>
      )}
      {(subtitle || loc) && (
        <div className="rp-row rp-row-sub">
          {subtitle || <span />}
          {loc}
        </div>
      )}
      {list}
    </div>
  );
}

function SectionView({ sec, left }: { sec: Section; left: boolean }) {
  return (
    <section className={`rp-section kind-${sec.kind}`}>
      <h2 className="rp-heading" data-f={`section:${sec.id}`}>
        {sec.title.trim()}
      </h2>
      {sec.kind === 'entries' && sec.entries.map((e) => <EntryView key={e.id} e={e} left={left} />)}
      {sec.kind === 'skills' && (
        <div className="rp-skills rp-indent">
          {sec.skills
            .filter((k) => has(k.label) || has(k.value))
            .map((k) => (
              <div className="rp-skill" key={k.id} data-f={`skill:${k.id}`}>
                {has(k.label) && <strong>{k.label.trim().replace(/:$/, '')}: </strong>}
                <RichText text={k.value} />
              </div>
            ))}
        </div>
      )}
      {sec.kind === 'text' && has(sec.text) && (
        <p className="rp-text rp-indent" data-f={`text:${sec.id}`}>
          <RichText text={sec.text} />
        </p>
      )}
      {sec.kind === 'list' && (
        <ul className="rp-bullets rp-indent">
          {sec.items
            .filter((b) => has(b.text))
            .map((b) => (
              <li key={b.id} data-f={`bullet:${b.id}`}>
                <span className="rp-dot">•</span>
                <RichText text={b.text} />
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}

interface Props {
  resume: Resume;
  contentRef?: Ref<HTMLDivElement>;
  onFieldClick?: (path: string) => void;
}

/** The resume itself. One renderer for preview, thumbnails and print, so the PDF matches the preview exactly. */
export const ResumePage = forwardRef<HTMLDivElement, Props>(function ResumePage({ resume, contentRef, onFieldClick }, ref) {
  const s = resume.settings;
  const sep = TEMPLATES[resume.template].separator;
  const contacts = resume.contacts.filter((c) => has(c.text));
  const left = s.datePosition === 'left';
  const onClick = onFieldClick
    ? (e: MouseEvent) => {
        const el = (e.target as HTMLElement).closest('[data-f]');
        if (el) onFieldClick(el.getAttribute('data-f')!);
      }
    : undefined;

  return (
    <div
      ref={ref}
      className={`resume-page tpl-${resume.template} dates-${s.datePosition}${onFieldClick ? ' is-clickable' : ''}`}
      style={resumeVars(s) as CSSProperties}
      onClick={onClick}
    >
      <div className="rp-content" ref={contentRef}>
        <header className="rp-header">
          {has(resume.name) && (
            <h1 className="rp-name" data-f="name">
              {resume.name.trim()}
            </h1>
          )}
          {contacts.length > 0 && (
            <div className="rp-contacts">
              {contacts.map((c, i) => {
                const href = contactHref(c.text);
                return (
                  <Fragment key={c.id}>
                    {i > 0 && <span className="rp-sep">{` ${sep} `}</span>}
                    <span className="rp-contact" data-f={`contact:${c.id}`}>
                      {href ? <a href={href}>{c.text.trim()}</a> : c.text.trim()}
                    </span>
                  </Fragment>
                );
              })}
            </div>
          )}
        </header>
        {resume.sections
          .filter((sec) => !sec.hidden)
          .map((sec) => (
            <SectionView key={sec.id} sec={sec} left={left} />
          ))}
      </div>
    </div>
  );
});
