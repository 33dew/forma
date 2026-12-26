import type { Block, BlockStyle, FormaDocument } from './types';
import { walk } from './resolve';

export type Bp = 'desktop' | 'tablet' | 'mobile';

export const BPS: { id: Bp; label: string; width: number; short: string; query?: string }[] = [
  { id: 'desktop', label: 'Desktop', short: 'Desk.', width: 1280 },
  { id: 'tablet', label: 'Tablet', short: 'Tablet', width: 810, query: '(max-width:1279px)' },
  { id: 'mobile', label: 'Mobile', short: 'Mobile', width: 390, query: '(max-width:767px)' },
];

export function effStyle(s: BlockStyle | undefined, bp: Bp | undefined): BlockStyle {
  if (!s) return {};
  const { bp: o, ...base } = s;
  if (!bp || bp === 'desktop' || !o) return base;
  const out: BlockStyle = { ...base, ...(o.tablet ?? {}) };
  return bp === 'mobile' ? { ...out, ...(o.mobile ?? {}) } : out;
}

export function withBp<T extends Block>(b: T, bp: Bp | undefined): T {
  if (!bp || bp === 'desktop' || !b.style?.bp) return b;
  return { ...b, style: effStyle(b.style, bp) };
}

export function overrides(b: Block, bp: Bp): string[] {
  if (bp === 'desktop') return [];
  return Object.keys(b.style?.bp?.[bp] ?? {});
}

export function overrideCount(doc: FormaDocument, bp: Bp): number {
  let n = 0;
  walk(doc.body, (b) => (n += overrides(b, bp).length));
  return n;
}

export function setStyle(b: Block, bp: Bp, patch: Partial<BlockStyle>) {
  const st: BlockStyle = { ...(b.style ?? {}) };
  if (bp === 'desktop') {
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete st[k as keyof BlockStyle];
      else (st as Record<string, unknown>)[k] = v;
    }
  } else {
    const layer: Record<string, unknown> = { ...(st.bp?.[bp] ?? {}) };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete layer[k];
      else layer[k] = v;
    }
    const bps = { ...(st.bp ?? {}), [bp]: layer };
    if (!Object.keys(layer).length) delete bps[bp];
    if (Object.keys(bps).length) st.bp = bps;
    else delete st.bp;
  }
  b.style = st;
}

export function resetBp(b: Block, bp: Bp) {
  if (bp === 'desktop' || !b.style?.bp) return;
  const bps = { ...b.style.bp };
  delete bps[bp];
  b.style = { ...b.style, bp: Object.keys(bps).length ? bps : undefined };
  if (!b.style.bp) delete b.style.bp;
}

const px = (v: number | undefined) => (v ? `${v}px` : '0');

function rules(id: string, o: Omit<BlockStyle, 'bp'>, isRepeat: boolean, kind: string): string {
  const w: string[] = [];
  const inner: string[] = [];
  const sel = `[data-bid="${id}"]`;
  if (o.fontSize !== undefined) w.push(`--fs:${o.fontSize}px`);
  if (o.lineHeight !== undefined) w.push(`--lh:${o.lineHeight}px`);
  if (o.fontWeight !== undefined) w.push(`--fw:${o.fontWeight}`);
  if (o.align !== undefined) w.push(`text-align:${o.align}`);
  if (o.color !== undefined) w.push(`color:${o.color}`);
  if (o.maxWidth !== undefined) w.push(`max-width:${o.maxWidth ? `${o.maxWidth}px` : 'none'}`);
  if (o.marginTop !== undefined) w.push(`padding-top:${px(o.marginTop)}`);
  if (o.marginBottom !== undefined) w.push(`padding-bottom:${px(o.marginBottom)}`);
  if (o.width !== undefined && kind !== 'image') w.push(`width:${o.width ? `${o.width}px` : 'auto'}`, `flex:${o.width ? 'none' : '1 1 auto'}`);
  if (o.hidden !== undefined) w.push(`display:${o.hidden ? 'none' : 'block'}`);
  if (o.padding !== undefined) inner.push(`padding:${px(o.padding)}`);
  if (o.padX !== undefined) inner.push(`padding-left:${px(o.padX)}`, `padding-right:${px(o.padX)}`);
  if (o.background !== undefined) inner.push(`background-color:${o.background}`);
  const card = o.direction !== undefined && isRepeat;
  if (o.direction !== undefined && !isRepeat) inner.push(`flex-direction:${o.direction}`, `align-items:${o.direction === 'row' ? 'flex-start' : 'stretch'}`);
  if (o.gap !== undefined) inner.push(`gap:${px(o.gap)}`);
  if (o.cols !== undefined) inner.push(`grid-template-columns:repeat(${o.cols},minmax(0,1fr))`);
  if (o.stack !== undefined && o.stack) inner.push('grid-template-columns:minmax(0,1fr)');
  if (o.height !== undefined) inner.push(`min-height:${px(o.height)}`);
  const imp = (l: string[]) => l.map((x) => `${x}!important`).join(';');
  let css = '';
  if (w.length) css += `${sel}{${imp(w)}}`;
  if (inner.length) css += `${sel}>.sect,${sel}>.cols,${sel}>.grid{${imp(inner)}}`;
  if (o.fullWidth !== undefined) css += `${sel} .btn{${o.fullWidth ? 'display:block!important;text-align:center!important' : 'display:inline-block!important'}}`;
  if (card) css += `${sel}>.grid>.card{flex-direction:${o.direction}!important;gap:${o.direction === 'row' ? '14px' : '0'}!important}`;
  if (o.width !== undefined && kind === 'image') css += `${sel} img{width:${o.width ? `${o.width}px` : 'auto'}!important}`;
  return css;
}

export function mediaCss(doc: FormaDocument): string {
  return BPS.filter((b) => b.query)
    .map((bp) => {
      const parts: string[] = [];
      walk(doc.body, (b) => {
        const o = b.style?.bp?.[bp.id as 'tablet' | 'mobile'];
        if (o && Object.keys(o).length) parts.push(rules(b.id, o, b.type === 'section' && !!b.repeat, b.type));
      });
      const base = bp.id === 'mobile' ? '.web .nav-links{display:none!important}.web .nav-menu{display:inline!important}' : '';
      return `@media ${bp.query}{${base}${parts.join('')}}`;
    })
    .join('\n');
}
