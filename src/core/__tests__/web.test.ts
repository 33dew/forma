import { describe, expect, it } from 'vitest';
import { webCafeTemplate } from '../../data/webCafe';
import { createCtx, walk } from '../resolve';
import { effStyle, mediaCss, overrideCount, resetBp, setStyle } from '../web';
import { exportWebHtml } from '../../render/Web';
import type { Block } from '../types';

const doc = webCafeTemplate();
const find = (name: string) => {
  let out: Block | undefined;
  walk(doc.body, (b) => {
    if (b.name === name) out = b;
  });
  return out!;
};

describe('web', () => {
  it('cascades desktop, tablet, mobile', () => {
    const h = find('Nagłówek');
    expect(effStyle(h.style, 'desktop').fontSize).toBeUndefined();
    expect(effStyle(h.style, 'tablet').fontSize).toBe(48);
    expect(effStyle(h.style, 'mobile').fontSize).toBe(40);
    expect(effStyle(h.style, 'tablet').maxWidth).toBe(660);
    expect(effStyle(h.style, 'mobile').maxWidth).toBe(0);
  });
  it('writes and resets overrides per breakpoint', () => {
    const b = structuredClone(find('Opis'));
    setStyle(b, 'tablet', { marginTop: 10 });
    expect(b.style?.marginTop).toBe(24);
    expect(effStyle(b.style, 'mobile').marginTop).toBe(16);
    expect(effStyle(b.style, 'tablet').marginTop).toBe(10);
    resetBp(b, 'tablet');
    expect(b.style?.bp?.tablet).toBeUndefined();
    expect(effStyle(b.style, 'tablet').marginTop).toBe(24);
    setStyle(b, 'desktop', { color: undefined });
    expect(b.style?.color).toBeUndefined();
  });
  it('counts overrides', () => {
    expect(overrideCount(doc, 'desktop')).toBe(0);
    expect(overrideCount(doc, 'tablet')).toBeGreaterThan(0);
    expect(overrideCount(doc, 'mobile')).toBeGreaterThan(0);
  });
  it('builds media queries', () => {
    const css = mediaCss(doc);
    const h = find('Nagłówek');
    expect(css).toContain('@media (max-width:1279px)');
    expect(css).toContain('@media (max-width:767px)');
    expect(css).toContain(`[data-bid="${h.id}"]{--fs:40px!important;--lh:44px!important;max-width:none!important}`);
    expect(css).toContain('.web .nav-links{display:none!important}');
    expect(css).toContain('grid-template-columns:repeat(1,minmax(0,1fr))!important');
  });
  it('exports a page with data', () => {
    const html = exportWebHtml(doc, createCtx(doc, doc.datasets[0].data));
    expect(html).toContain('<meta name="viewport"');
    expect(html).toContain('Kawa dla kawiarni, palona w Gdyni');
    expect(html).toContain('Kolumbia Huila');
    expect(html).toContain('82,00 zł / kg');
    expect(html).toContain('background-color:#CBDCCC');
    expect(html).toContain(`data-bid="${find('Nagłówek').id}"`);
    const empty = exportWebHtml(doc, createCtx(doc, doc.datasets[2].data));
    expect(empty).not.toContain('class="grid"');
  });
});
