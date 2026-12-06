import { useEffect, useRef, useState, type RefObject } from 'react';
import { Maximize, Wand2, ZoomIn, ZoomOut } from 'lucide-react';
import { PAGE_SIZES } from '../defaults';
import { ResumePage } from '../render/ResumePage';
import type { Resume } from '../types';
import { IconButton } from './primitives';

interface Props {
  resume: Resume;
  pageRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  contentH: number | null;
  onFieldClick: (path: string) => void;
  onFit: () => void;
}

export function Preview({ resume, pageRef, contentRef, contentH, onFieldClick, onFit }: Props) {
  const s = resume.settings;
  const page = PAGE_SIZES[s.pageSize];
  const pageW = page.w * 96;
  const pageH = page.h * 96;
  const avail = (page.h - s.margins.top - s.margins.bottom) * 96;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paneW, setPaneW] = useState(900);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPaneW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = Math.max(0.3, Math.min(1.3, (paneW - 56) / pageW));
  const scale = zoom === 'fit' ? fitScale : zoom;
  const fill = contentH === null ? null : contentH / avail;
  const pages = fill === null ? 1 : Math.max(1, Math.ceil(fill - 0.001));
  const shownH = Math.max(pageH, (contentH ?? 0) + (s.margins.top + s.margins.bottom) * 96);
  const breaks = Array.from({ length: pages - 1 }, (_, i) => s.margins.top * 96 + avail * (i + 1));

  return (
    <main className="preview">
      <div className="preview-bar">
        {fill !== null &&
          (fill > 1.001 ? (
            <span className="status over">Runs onto {pages} pages</span>
          ) : (
            <span className={`status ${fill > 0.9 ? 'good' : 'low'}`}>1 page · {Math.round(fill * 100)}% full</span>
          ))}
        <button type="button" className="btn ghost sm" onClick={onFit} title="Adjust spacing and text so it fills exactly one page">
          <Wand2 size={14} /> Fit to one page
        </button>
        <div className="spacer" />
        <span className="muted small bar-hint">Click any text to edit it</span>
        <div className="divider" />
        <IconButton label="Zoom out" onClick={() => setZoom(Math.max(0.3, +(scale - 0.1).toFixed(2)))}>
          <ZoomOut size={16} />
        </IconButton>
        <span className="zoom-val">{Math.round(scale * 100)}%</span>
        <IconButton label="Zoom in" onClick={() => setZoom(Math.min(2, +(scale + 0.1).toFixed(2)))}>
          <ZoomIn size={16} />
        </IconButton>
        <IconButton label="Fit width" className={zoom === 'fit' ? 'on' : ''} onClick={() => setZoom('fit')}>
          <Maximize size={15} />
        </IconButton>
      </div>
      <div className="preview-scroll" ref={scrollRef}>
        <div className="page-frame" style={{ width: pageW * scale, height: shownH * scale }}>
          <div className="page-scaler" style={{ transform: `scale(${scale})` }}>
            <ResumePage ref={pageRef} contentRef={contentRef} resume={resume} onFieldClick={onFieldClick} />
            {breaks.map((y, i) => (
              <div key={i} className="page-break" style={{ top: y }}>
                <span>page {i + 1} ends here</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
