import { PAGE_SIZES } from '../defaults';
import { resumeVars } from '../render/ResumePage';
import type { Settings } from '../types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const floorTo = (v: number, step: number) => Number((Math.floor(v / step + 1e-9) * step).toFixed(2));

/**
 * Scale spacing strongly and type gently, keeping your proportions. k = 1 is unchanged.
 * Rounds down so the result is never taller than what was measured.
 */
export function scaleSettings(s: Settings, k: number): Settings {
  // Shrinking eats into type a little; growing is mostly whitespace so text never gets oversized.
  const f = k < 1 ? 1 + (k - 1) * 0.3 : 1 + (k - 1) * 0.1;
  const lh = k < 1 ? 1 + (k - 1) * 0.15 : 1 + (k - 1) * 0.06;
  const grow = (v: number, cap: number) => (k > 1 ? Math.max(v, Math.min(cap, v * f)) : v * f);
  return {
    ...s,
    fontSize: clamp(floorTo(grow(s.fontSize, 12), 0.1), 8, 13),
    nameSize: clamp(floorTo(grow(s.nameSize, 30), 0.5), 14, 36),
    headingSize: clamp(floorTo(grow(s.headingSize, 14), 0.1), 8, 18),
    lineHeight: clamp(floorTo(k > 1 ? Math.max(s.lineHeight, Math.min(1.4, s.lineHeight * lh)) : s.lineHeight * lh, 0.01), 1, 1.6),
    sectionGap: clamp(floorTo((s.sectionGap + 2) * k - 2, 0.5), 0, 28),
    entryGap: clamp(floorTo((s.entryGap + 2) * k - 2, 0.5), 0, 20),
    bulletGap: clamp(floorTo((s.bulletGap + 0.5) * k - 0.5, 0.25), 0, 6),
  };
}

export function availableHeightPx(s: Settings) {
  return (PAGE_SIZES[s.pageSize].h - s.margins.top - s.margins.bottom) * 96;
}

/**
 * Find the largest scale at which everything fits on one page, by trying sizes directly on the
 * preview's DOM (fast, no re-render), then hand back the settings to commit.
 */
export function fitToPage(
  page: HTMLElement,
  content: HTMLElement,
  s: Settings,
): { settings: Settings; ok: boolean; fill: number } {
  const avail = availableHeightPx(s) - 3;
  const original = page.getAttribute('style') ?? '';
  const measure = (cand: Settings) => {
    for (const [k, v] of Object.entries(resumeVars(cand))) page.style.setProperty(k, v);
    return content.offsetHeight;
  };
  try {
    let lo = 0.5;
    let hi = 3;
    const min = measure(scaleSettings(s, lo));
    if (min > avail) return { settings: scaleSettings(s, lo), ok: false, fill: min / avail };
    const max = measure(scaleSettings(s, hi));
    if (max <= avail) return { settings: scaleSettings(s, hi), ok: true, fill: max / avail };
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (measure(scaleSettings(s, mid)) <= avail) lo = mid;
      else hi = mid;
    }
    return { settings: scaleSettings(s, lo), ok: true, fill: measure(scaleSettings(s, lo)) / avail };
  } finally {
    page.setAttribute('style', original);
  }
}
