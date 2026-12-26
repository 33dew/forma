import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import type { Block, Brand, ButtonBlock, ColumnsBlock, ImageBlock, Inline, LogoBlock, NavBlock, QrBlock, SectionBlock, TableBlock, TextBlock } from '../core/types';
import { withBp, type Bp } from '../core/web';
import { evalCondition, evalSource, labelForPath, resolveFx, resolveInline, resolveVar, tryEval, withItem, type Ctx } from '../core/resolve';
import { formatByType, formatNumber, plural } from '../core/format';
import { truthy } from '../core/expr';

export interface Decorations {
  Wrap: (p: { block: Block; ctx: Ctx; hidden: boolean; children: ReactNode; style?: CSSProperties; className?: string }) => ReactNode;
  Text: (p: { block: TextBlock; ctx: Ctx }) => ReactNode;
}

export interface RenderOptions {
  mode: 'edit' | 'view';
  vals: boolean;
  deco?: Decorations;
  bp?: Bp;
}

const RenderCtx = createContext<RenderOptions>({ mode: 'view', vals: true });
export const RenderProvider = RenderCtx.Provider;
export const useRender = () => useContext(RenderCtx);

export function brandVars(b: Brand): CSSProperties {
  return {
    ['--b-primary' as string]: b.primary,
    ['--b-accent' as string]: b.accent,
    ['--b-ink' as string]: b.ink,
    ['--b-muted' as string]: b.muted,
    ['--b-line' as string]: b.line,
    ['--b-font' as string]: `'${b.font}', 'Instrument Sans', Inter, sans-serif`,
  };
}

export function inlineLabel(ctx: Ctx, n: Inline): string {
  switch (n.t) {
    case 'text':
      return n.v;
    case 'var':
      if (n.path === 'index') return '#';
      return labelForPath(ctx, n.path);
    case 'fx':
      return ctx.computed.get(n.id)?.label ?? n.id;
    case 'expr':
      return n.label;
    case 'page':
      return 'Nr strony';
    case 'pages':
      return 'Liczba stron';
  }
}

export function inlineValue(ctx: Ctx, n: Inline): string {
  switch (n.t) {
    case 'text':
      return n.v;
    case 'var':
      return resolveVar(ctx, n.path);
    case 'fx':
      return resolveFx(ctx, n.id);
    case 'expr': {
      const r = tryEval(n.src, ctx.scope);
      return r.ok ? formatByType(r.value, n.fmt) : '';
    }
    case 'page':
      return String(ctx.page ?? 1);
    case 'pages':
      return String(ctx.pages ?? 1);
  }
}

export function pillClass(n: Inline) {
  return n.t === 'fx' || n.t === 'expr' ? 'pill pf' : n.t === 'page' || n.t === 'pages' ? 'pill pp' : 'pill pv';
}

const isBold = (n: Inline) => 'b' in n && !!n.b;

export function InlineView({ content, ctx }: { content: Inline[]; ctx: Ctx }) {
  const { mode, vals } = useRender();
  if (mode === 'view') {
    if (!content.some(isBold)) return <>{resolveInline(ctx, content)}</>;
    return (
      <>
        {content.map((n, i) => {
          const v = inlineValue(ctx, n);
          return isBold(n) ? <strong key={i}>{v}</strong> : <span key={i}>{v}</span>;
        })}
      </>
    );
  }
  return (
    <>
      {content.map((n, i) => {
        let el;
        if (n.t === 'text') el = <span key={i} data-i={i}>{n.v}</span>;
        else {
          const value = vals ? inlineValue(ctx, n) : '';
          const label = inlineLabel(ctx, n);
          el = (
            <span key={i} data-i={i} className={`${pillClass(n)}${vals ? ' val' : ''}${vals && !value ? ' empty' : ''}`} title={label}>
              {vals ? value || label : label}
            </span>
          );
        }
        return isBold(n) ? <strong key={i}>{el}</strong> : el;
      })}
    </>
  );
}

export function spacing(b: Block): CSSProperties {
  const s = b.style ?? {};
  return {
    paddingTop: s.marginTop || undefined,
    paddingBottom: s.marginBottom || undefined,
    textAlign: s.align,
    color: s.color,
    maxWidth: s.maxWidth || undefined,
    width: s.width && b.type !== 'image' ? s.width : undefined,
    flex: s.width && b.type !== 'image' ? 'none' : undefined,
    ['--fs' as string]: s.fontSize ? `${s.fontSize}px` : undefined,
    ['--lh' as string]: s.lineHeight ? `${s.lineHeight}px` : undefined,
    ['--fw' as string]: s.fontWeight || undefined,
  };
}

export function BlockView({ block: raw, ctx }: { block: Block; ctx: Ctx }) {
  const opts = useRender();
  const block = withBp(raw, opts.bp);
  const visible = evalCondition(ctx, block.condition) && !block.style?.hidden;
  if (!visible && (opts.mode === 'view' || (opts.bp && !opts.deco))) {
    if (block.condition?.otherwise === 'alt' && block.condition.alt?.length) return <BlockList blocks={block.condition.alt} ctx={ctx} />;
    return null;
  }
  const inner = <BlockInner block={block} ctx={ctx} />;
  if (opts.mode === 'edit' && opts.deco) {
    const W = opts.deco.Wrap;
    return (
      <W block={block} ctx={ctx} hidden={!visible} style={spacing(block)} className={`bk bk-${block.type}`}>
        {inner}
      </W>
    );
  }
  return (
    <div className={`bk bk-${block.type}`} style={spacing(block)} data-bid={opts.bp ? block.id : undefined}>
      {inner}
    </div>
  );
}

export function BlockList({ blocks, ctx }: { blocks: Block[]; ctx: Ctx }) {
  return (
    <>
      {blocks.map((b) => (
        <BlockView key={b.id} block={b} ctx={ctx} />
      ))}
    </>
  );
}

function BlockInner({ block, ctx }: { block: Block; ctx: Ctx }) {
  const opts = useRender();
  switch (block.type) {
    case 'text':
      if (opts.mode === 'edit' && opts.deco) {
        const T = opts.deco.Text;
        return <T block={block} ctx={ctx} />;
      }
      return (
        <div className={`tx tx-${block.variant}`}>
          <InlineView content={block.content} ctx={ctx} />
        </div>
      );
    case 'section':
      return <SectionView block={block} ctx={ctx} />;
    case 'columns':
      return <ColumnsView block={block} ctx={ctx} />;
    case 'table':
      return <TableView block={block} ctx={ctx} />;
    case 'logo':
      return <LogoView block={block} ctx={ctx} />;
    case 'qr':
      return <QrView block={block} ctx={ctx} />;
    case 'divider':
      return <div className="divider" />;
    case 'spacer':
      return <div className={`spacer${opts.mode === 'edit' ? ' ed' : ''}`} style={{ height: block.height }} />;
    case 'button':
      return <ButtonView block={block} ctx={ctx} />;
    case 'image':
      return <ImageView block={block} />;
    case 'nav':
      return <NavView block={block} ctx={ctx} />;
  }
}

function NavView({ block, ctx }: { block: NavBlock; ctx: Ctx }) {
  const s = block.style ?? {};
  return (
    <div className="nav" style={{ padding: s.padX !== undefined ? `0 ${s.padX}px` : undefined, background: s.background, minHeight: s.height || undefined }}>
      <span className="nav-title">
        <InlineView content={block.title} ctx={ctx} />
      </span>
      <span className="nav-links">
        {block.links.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </span>
      <span className="nav-menu">Menu</span>
    </div>
  );
}

function ButtonView({ block, ctx }: { block: ButtonBlock; ctx: Ctx }) {
  const s = block.style ?? {};
  const outline = block.variant === 'outline';
  return (
    <div className="btn-row" style={{ textAlign: s.align ?? 'left' }}>
      <span
        className={`btn${block.full || s.fullWidth ? ' full' : ''}${block.vml ? ' vml' : ''}${outline ? ' outline' : ''}`}
        style={{ background: outline ? 'transparent' : s.background ?? 'var(--b-accent)', color: s.color ?? (outline ? 'inherit' : '#fff'), borderRadius: s.radius ?? 0 }}
      >
        <InlineView content={block.label} ctx={ctx} />
      </span>
    </div>
  );
}

function ImageView({ block }: { block: ImageBlock }) {
  const s = block.style ?? {};
  return (
    <div style={{ textAlign: s.align ?? 'left' }}>
      {block.src ? (
        <img className="img" src={block.src} alt={block.alt} style={{ width: s.width || block.width, maxWidth: '100%', borderRadius: s.radius, margin: s.align === 'center' ? '0 auto' : s.align === 'right' ? '0 0 0 auto' : undefined }} />
      ) : (
        <div className="img-ph" style={{ width: block.width, maxWidth: '100%' }}>
          Obraz
        </div>
      )}
    </div>
  );
}

function sectStyle(s: NonNullable<Block['style']>, bg: string | undefined): CSSProperties {
  return {
    padding: s.padding,
    paddingLeft: s.padX ?? undefined,
    paddingRight: s.padX ?? undefined,
    backgroundColor: bg,
    backgroundImage: s.backgroundImage ? `url("${s.backgroundImage}")` : undefined,
    borderRadius: s.radius,
    flexDirection: s.direction,
    alignItems: s.direction === 'row' ? 'flex-start' : undefined,
    gap: s.gap,
    minHeight: s.height || undefined,
  };
}

function RepeatView({ block, ctx }: { block: SectionBlock; ctx: Ctx }) {
  const opts = useRender();
  const rep = block.repeat!;
  const s = block.style ?? {};
  const items = evalSource(ctx, rep.source);
  if (!items.length) {
    if (opts.mode === 'view') return null;
    return <div className="ghost-empty">Brak elementów w „{rep.source}”. Karty będą ukryte.</div>;
  }
  const plain = { ...opts, deco: undefined };
  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${s.cols ?? 3}, minmax(0, 1fr))`, gap: s.gap ?? 20, padding: s.padding, paddingLeft: s.padX ?? undefined, paddingRight: s.padX ?? undefined, backgroundColor: s.background }}>
      {items.map((it, i) => {
        const ic = withItem(ctx, rep, it, i);
        const cell = (
          <div className="sect card" key={i} style={{ flexDirection: s.direction, gap: s.direction === 'row' ? 14 : undefined }}>
            <BlockList blocks={block.children} ctx={ic} />
          </div>
        );
        return i === 0 || !opts.deco ? cell : <RenderProvider key={i} value={plain}>{cell}</RenderProvider>;
      })}
    </div>
  );
}

function SectionView({ block, ctx }: { block: SectionBlock; ctx: Ctx }) {
  const s = block.style ?? {};
  const { mode } = useRender();
  if (block.repeat) return <RepeatView block={block} ctx={ctx} />;
  const dyn = block.bgFrom ? tryEval(block.bgFrom, ctx.scope) : null;
  const bg = dyn?.ok && typeof dyn.value === 'string' && dyn.value ? dyn.value : s.background;
  return (
    <div className={`sect bd-${s.border ?? 'none'}${s.backgroundImage ? ' has-bgi' : ''}`} style={sectStyle(s, bg)}>
      {block.children.length ? <BlockList blocks={block.children} ctx={ctx} /> : mode === 'edit' ? <div className="emptyzone">Pusta sekcja. Wstaw blok przez „/” albo przeciągnij pole z panelu Dane.</div> : null}
    </div>
  );
}

function ColumnsView({ block, ctx }: { block: ColumnsBlock; ctx: Ctx }) {
  const s = block.style ?? {};
  const { mode } = useRender();
  return (
    <div
      className={`cols bd-${s.border ?? 'none'}`}
      style={{ gridTemplateColumns: s.stack ? 'minmax(0, 1fr)' : block.widths.map((w) => `minmax(0, ${w}fr)`).join(' '), columnGap: s.gap ?? 24, rowGap: s.stack ? s.gap ?? 24 : undefined, padding: s.padding, paddingLeft: s.padX ?? undefined, paddingRight: s.padX ?? undefined, background: s.background }}
    >
      {block.columns.map((col, i) => (
        <div className="col" key={i}>
          {col.length ? <BlockList blocks={col} ctx={ctx} /> : mode === 'edit' ? <div className="emptyzone sm">Pusta kolumna</div> : null}
        </div>
      ))}
    </div>
  );
}

function LogoView({ block, ctx }: { block: LogoBlock; ctx: Ctx }) {
  return (
    <div className="logo">
      <div className="logo-mark">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <ellipse cx="16" cy="16" rx="7.5" ry="10" transform="rotate(20 16 16)" fill="#fff" />
          <path d="M13.5 7.5c3 3.5 1 7.5 3 10.5s2 4.5.5 7" stroke="var(--b-primary)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <div>
        <div className="logo-title">
          <InlineView content={block.title} ctx={ctx} />
        </div>
        <div className="logo-sub">
          <InlineView content={block.subtitle} ctx={ctx} />
        </div>
      </div>
    </div>
  );
}

function QrSvg({ value }: { value: string }) {
  const path = useMemo(() => {
    if (!value) return null;
    try {
      const q = qrcode(0, 'M');
      q.addData(value);
      q.make();
      const n = q.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      return { d, n };
    } catch {
      return null;
    }
  }, [value]);
  if (!path) return <div className="qr-ph">QR</div>;
  return (
    <svg className="qr-svg" viewBox={`-2 -2 ${path.n + 4} ${path.n + 4}`} shapeRendering="crispEdges" aria-label="Kod QR">
      <rect x="-2" y="-2" width={path.n + 4} height={path.n + 4} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}

function QrView({ block, ctx }: { block: QrBlock; ctx: Ctx }) {
  const { mode, vals } = useRender();
  const r = tryEval(block.value, ctx.scope);
  const value = r.ok ? String(r.value ?? '') : '';
  const showReal = mode === 'view' || vals;
  return (
    <div className="qr">
      {showReal ? <QrSvg value={value} /> : <div className="qr-ph">QR</div>}
      <div>
        <div className="tx tx-label">
          <InlineView content={block.label} ctx={ctx} />
        </div>
        <div className="tx tx-body">
          <InlineView content={[{ t: 'var', path: block.value }]} ctx={ctx} />
        </div>
        <div className="tx tx-small">
          <InlineView content={block.caption} ctx={ctx} />
        </div>
      </div>
    </div>
  );
}

export interface TableSlice {
  from: number;
  to: number;
  header: boolean;
  footer: boolean;
  carry?: number | null;
  measure?: boolean;
}

export function tableItems(block: TableBlock, ctx: Ctx): unknown[] {
  const all = tableItemsAll(block, ctx);
  return block.limit && block.limit > 0 ? all.slice(0, block.limit) : all;
}

export function tableMore(block: TableBlock, ctx: Ctx): number {
  if (!block.limit || block.limit <= 0) return 0;
  return Math.max(0, tableItemsAll(block, ctx).length - block.limit);
}

export function tableItemsAll(block: TableBlock, ctx: Ctx): unknown[] {
  const all = evalSource(ctx, block.source);
  const items = block.filter?.trim() ? all.filter((it, i) => {
        const r = tryEval(block.filter!, withItem(ctx, block, it, i).scope);
        return r.ok && truthy(r.value);
      }) : all;
  if (!block.sort) return items;
  const { by, dir } = block.sort;
  return [...items].sort((a, b) => {
    const av = (a as Record<string, unknown>)?.[by];
    const bv = (b as Record<string, unknown>)?.[by];
    const r = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'pl');
    return dir === 'asc' ? r : -r;
  });
}

export function TableView({ block, ctx, slice }: { block: TableBlock; ctx: Ctx; slice?: TableSlice }) {
  const { mode, vals } = useRender();
  const items = tableItems(block, ctx);
  const template = mode === 'edit' && !vals;
  const total = block.columns.reduce((a, c) => a + c.width, 0) || 1;
  const cols = (
    <colgroup>
      {block.columns.map((c) => (
        <col key={c.id} style={{ width: `${(c.width / total) * 100}%` }} />
      ))}
    </colgroup>
  );
  if (!template && !items.length && !slice?.measure) {
    if (mode === 'view') return null;
    return <div className="ghost-empty">Brak elementów w „{block.source}”. W gotowym dokumencie tabela będzie ukryta.</div>;
  }
  const from = slice?.from ?? 0;
  const to = slice?.to ?? items.length;
  const showHeader = (slice?.header ?? true) && !block.hideHeader;
  const showFooter = slice?.footer ?? true;
  const more = showFooter ? tableMore(block, ctx) : 0;
  const moreRow = more > 0 && (
    <tr className="more-row">
      <td colSpan={block.columns.length}>
        i jeszcze {more} {plural(more, ['pozycja', 'pozycje', 'pozycji'])}
      </td>
    </tr>
  );
  const headerRow = showHeader && (
    <thead data-thead="">
      <tr>
        {block.columns.map((c) => (
          <th key={c.id} style={{ textAlign: c.align }}>
            {c.header}
          </th>
        ))}
      </tr>
    </thead>
  );
  const footer = block.footer && showFooter && (
    <tr className="tfoot" data-tfoot="">
      {block.columns.map((c, i) => (
        <td key={c.id} style={{ textAlign: i === 0 ? 'left' : c.align }}>
          {i === 0 ? <b>{block.footer!.label}</b> : block.footer!.cells[String(i)] ? <InlineView content={block.footer!.cells[String(i)]} ctx={ctx} /> : null}
        </td>
      ))}
    </tr>
  );
  if (template) {
    const n = items.length;
    return (
      <table className={`inv${block.rowLine ? '' : ' noline'}`}>
        {cols}
        {headerRow}
        <tbody>
          <tr className="tpl-row">
            {block.columns.map((c) => (
              <td key={c.id} style={{ textAlign: c.align }}>
                <InlineView content={c.cell} ctx={withItem(ctx, block, items[0], 0)} />
              </td>
            ))}
          </tr>
          <tr className="loop-band">
            <td colSpan={block.columns.length}>
              <div className="loop-ghost" />
              <div className="loop-note">
                wiersz powtórzy się {n} {n === 1 ? 'raz' : 'razy'}, raz dla każdego elementu <span className="mono">{block.source}</span>
              </div>
            </td>
          </tr>
          {footer}
        </tbody>
      </table>
    );
  }
  const rows = items.slice(from, to);
  return (
    <table className={`inv${block.rowLine ? '' : ' noline'}`}>
      {cols}
      {headerRow}
      <tbody>
        {rows.map((it, k) => {
          const rc = withItem(ctx, block, it, from + k);
          return (
            <tr key={from + k} data-row={from + k}>
              {block.columns.map((c) => (
                <td key={c.id} style={{ textAlign: c.align }}>
                  <InlineView content={c.cell} ctx={rc} />
                </td>
              ))}
            </tr>
          );
        })}
        {moreRow}
        {footer}
        {slice?.carry != null && block.carryOver && (
          <tr className="carry" data-carry="">
            <td colSpan={block.columns.length}>
              <span>Do przeniesienia, {labelForPath(ctx, block.carryOver).toLowerCase()}</span>
              <b>{formatNumber(slice.carry, 2)}</b>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
