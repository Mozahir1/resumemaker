import { memo } from 'react';
import { Link2, RotateCcw, Unlink2, Wand2 } from 'lucide-react';
import { ACCENTS, FONTS, PAGE_SIZES, TEMPLATES, defaultSettings } from '../defaults';
import { ResumePage } from '../render/ResumePage';
import type { FontId, Margins, PageSize, Resume, Settings, TemplateId, Update } from '../types';

interface Props {
  resume: Resume;
  update: Update;
  onFit: () => void;
  fill: number | null;
}

const decimals = (step: number) => (String(step).split('.')[1] ?? '').length;

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const d = decimals(step);
  return (
    <div className="slider">
      <div className="slider-top">
        <span>{label}</span>
        <span className="slider-val">
          <input
            type="number"
            value={Number(value.toFixed(Math.max(d, 2)))}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
          />
          <span className="unit">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(parseFloat(e.target.value).toFixed(d)))}
      />
    </div>
  );
}

const Thumb = memo(function Thumb({ resume }: { resume: Resume }) {
  const scale = 132 / (PAGE_SIZES[resume.settings.pageSize].w * 96);
  return (
    <div className="tpl-thumb" inert style={{ height: PAGE_SIZES[resume.settings.pageSize].h * 96 * scale }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <ResumePage resume={resume} />
      </div>
    </div>
  );
});

export function DesignPanel({ resume, update, onFit, fill }: Props) {
  const s = resume.settings;
  const set = (patch: Partial<Settings>, key?: string) => update((d) => void Object.assign(d.settings, patch), key);
  const setMargin = (side: keyof Margins | 'all' | 'vertical' | 'horizontal', v: number) =>
    update((d) => {
      const m = d.settings.margins;
      if (side === 'all') m.top = m.right = m.bottom = m.left = v;
      else if (side === 'vertical') m.top = m.bottom = v;
      else if (side === 'horizontal') m.left = m.right = v;
      else m[side] = v;
    }, `margin:${side}`);

  const applyTemplate = (id: TemplateId) =>
    update((d) => {
      d.template = id;
      Object.assign(d.settings, TEMPLATES[id].defaults);
    });

  return (
    <div className="panel-scroll">
      <div className="card">
        <div className="card-head">
          <span className="card-title">Template</span>
        </div>
        <div className="card-body">
          <div className="tpl-grid">
            {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
              <button
                type="button"
                key={id}
                className={`tpl-card${resume.template === id ? ' active' : ''}`}
                onClick={() => applyTemplate(id)}
              >
                <Thumb
                  resume={
                    id === resume.template ? resume : { ...resume, template: id, settings: { ...s, ...TEMPLATES[id].defaults } }
                  }
                />
                <span className="tpl-name">{TEMPLATES[id].label}</span>
                <span className="tpl-desc">{TEMPLATES[id].description}</span>
              </button>
            ))}
          </div>
          <p className="hint">Every template is single-column with real text and standard headings, so ATS parsers read it cleanly.</p>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Fit</span>
          {fill !== null && (
            <span className={`fill-pill ${fill > 1.001 ? 'over' : fill > 0.9 ? 'good' : 'low'}`}>
              {fill > 1.001 ? `${Math.ceil(fill)} pages` : `${Math.round(fill * 100)}% of page`}
            </span>
          )}
        </div>
        <div className="card-body">
          <button type="button" className="btn primary block" onClick={onFit}>
            <Wand2 size={16} /> Fit to one page
          </button>
          <p className="hint">Grows or shrinks spacing and text so your content fills exactly one page. Margins aren’t touched.</p>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Margins</span>
          <button
            type="button"
            className={`chip${s.marginsLinked ? ' on' : ''}`}
            onClick={() =>
              update((d) => {
                d.settings.marginsLinked = !d.settings.marginsLinked;
                if (d.settings.marginsLinked) {
                  const m = d.settings.margins;
                  m.right = m.bottom = m.left = m.top;
                }
              })
            }
            title="Link all four margins"
          >
            {s.marginsLinked ? <Link2 size={14} /> : <Unlink2 size={14} />} {s.marginsLinked ? 'Linked' : 'Separate'}
          </button>
        </div>
        <div className="card-body">
          {s.marginsLinked ? (
            <Slider label="All sides" value={s.margins.top} min={0.25} max={1.5} step={0.05} unit="in" onChange={(v) => setMargin('all', v)} />
          ) : (
            <div className="grid2">
              <Slider label="Top" value={s.margins.top} min={0.25} max={1.5} step={0.05} unit="in" onChange={(v) => setMargin('top', v)} />
              <Slider label="Bottom" value={s.margins.bottom} min={0.25} max={1.5} step={0.05} unit="in" onChange={(v) => setMargin('bottom', v)} />
              <Slider label="Left" value={s.margins.left} min={0.25} max={1.5} step={0.05} unit="in" onChange={(v) => setMargin('left', v)} />
              <Slider label="Right" value={s.margins.right} min={0.25} max={1.5} step={0.05} unit="in" onChange={(v) => setMargin('right', v)} />
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Spacing</span>
        </div>
        <div className="card-body">
          <Slider label="Between sections" value={s.sectionGap} min={0} max={30} step={0.5} unit="pt" onChange={(v) => set({ sectionGap: v }, 'sectionGap')} />
          <Slider label="Between entries" value={s.entryGap} min={0} max={24} step={0.5} unit="pt" onChange={(v) => set({ entryGap: v }, 'entryGap')} />
          <Slider label="Between bullets" value={s.bulletGap} min={0} max={8} step={0.25} unit="pt" onChange={(v) => set({ bulletGap: v }, 'bulletGap')} />
          <Slider label="Line height" value={s.lineHeight} min={1} max={1.6} step={0.01} unit="×" onChange={(v) => set({ lineHeight: v }, 'lineHeight')} />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Text</span>
        </div>
        <div className="card-body">
          <label className="field">
            <span className="field-label">Font</span>
            <select className="input" value={s.fontFamily} onChange={(e) => set({ fontFamily: e.target.value as FontId })}>
              {(['Serif', 'Sans-serif'] as const).map((g) => (
                <optgroup key={g} label={g}>
                  {(Object.keys(FONTS) as FontId[])
                    .filter((f) => FONTS[f].group === g)
                    .map((f) => (
                      <option key={f} value={f}>
                        {FONTS[f].label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <Slider label="Body size" value={s.fontSize} min={8} max={13} step={0.1} unit="pt" onChange={(v) => set({ fontSize: v }, 'fontSize')} />
          <Slider label="Name size" value={s.nameSize} min={14} max={36} step={0.5} unit="pt" onChange={(v) => set({ nameSize: v }, 'nameSize')} />
          <Slider label="Heading size" value={s.headingSize} min={8} max={18} step={0.1} unit="pt" onChange={(v) => set({ headingSize: v }, 'headingSize')} />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Layout</span>
        </div>
        <div className="card-body">
          <div className="field">
            <span className="field-label">Dates &amp; locations</span>
            <div className="segmented">
              <button type="button" className={s.datePosition === 'right' ? 'on' : ''} onClick={() => set({ datePosition: 'right' })}>
                Right edge
              </button>
              <button type="button" className={s.datePosition === 'left' ? 'on' : ''} onClick={() => set({ datePosition: 'left' })}>
                Left column
              </button>
            </div>
          </div>
          <div className="field">
            <span className="field-label">Page size</span>
            <div className="segmented">
              {(Object.keys(PAGE_SIZES) as PageSize[]).map((p) => (
                <button type="button" key={p} className={s.pageSize === p ? 'on' : ''} onClick={() => set({ pageSize: p })}>
                  {PAGE_SIZES[p].label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Accent color</span>
            <div className="swatches">
              {ACCENTS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`swatch${s.accent.toLowerCase() === c ? ' on' : ''}`}
                  style={{ background: c }}
                  title={c}
                  onClick={() => set({ accent: c })}
                />
              ))}
              <input type="color" className="swatch-custom" value={s.accent} onChange={(e) => set({ accent: e.target.value }, 'accent')} title="Custom color" />
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn ghost block"
        onClick={() =>
          update((d) => {
            d.settings = { ...defaultSettings(d.template), pageSize: d.settings.pageSize };
          })
        }
      >
        <RotateCcw size={15} /> Reset design to template defaults
      </button>
    </div>
  );
}
