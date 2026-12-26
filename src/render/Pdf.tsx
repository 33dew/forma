import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Block, FormaDocument, TableBlock } from '../core/types';
import { evalCondition, type Ctx } from '../core/resolve';
import { BlockList, BlockView, RenderProvider, TableView, brandVars, spacing, tableItems, useRender, type RenderOptions } from './Blocks';

export const PAGE_SIZES = { A4: { w: 794, h: 1123 }, Letter: { w: 816, h: 1056 } };
const FOOT_GAP = 14;

type Piece =
  | { kind: 'block'; idx: number }
  | { kind: 'table'; idx: number; from: number; to: number; header: boolean; footer: boolean; carry: number | null; first: boolean; last: boolean };

interface Layout {
  pages: Piece[][];
}

interface Measure {
  header: number;
  headerNext: number;
  footer: number;
  flows: { h: number; table?: { pad: number; padBottom: number; thead: number; rows: number[]; tfoot: number; carry: number } }[];
}

function paginate(doc: FormaDocument, ctx: Ctx, m: Measure): Layout {
  const size = PAGE_SIZES[doc.page.size];
  const content = size.h - doc.page.margin * 2;
  const avail = (p: number) => content - (p === 0 ? m.header : m.headerNext) - m.footer - FOOT_GAP;
  const pages: Piece[][] = [];
  let cur: Piece[] = [];
  let used = 0;
  const flush = () => {
    pages.push(cur);
    cur = [];
    used = 0;
  };
  doc.body.forEach((b, i) => {
    const f = m.flows[i];
    if (!f) return;
    if (b.type === 'table' && f.table && f.table.rows.length) {
      const t = f.table;
      const n = t.rows.length;
      const items = tableItems(b, ctx);
      let r = 0;
      let first = true;
      let guard = 0;
      while (r < n && guard++ < 500) {
        const showHead = first || b.repeatHeader;
        const head = showHead ? t.thead : 0;
        const pad = first ? t.pad : 0;
        const space = avail(pages.length) - used - pad - head;
        let k = r;
        let h = 0;
        while (k < n) {
          const tail = k + 1 < n ? (b.carryOver ? t.carry : 0) : t.tfoot + t.padBottom;
          if (h + t.rows[k] + tail <= space) {
            h += t.rows[k];
            k++;
          } else break;
        }
        const minRows = Math.min(Math.max(1, b.minRows), n - r);
        if ((k === r || k - r < minRows) && cur.length) {
          flush();
          continue;
        }
        if (k === r) k = r + 1;
        const carry = k < n && b.carryOver ? items.slice(0, k).reduce((a: number, it) => a + Number((it as Record<string, unknown>)?.[b.carryOver!] ?? 0), 0) : null;
        cur.push({ kind: 'table', idx: i, from: r, to: k, header: showHead, footer: k === n, carry, first, last: k === n });
        used += pad + head + h + (k < n ? (carry != null ? t.carry : 0) : t.tfoot + t.padBottom);
        r = k;
        first = false;
        if (r < n) flush();
      }
      return;
    }
    if (used + f.h > avail(pages.length) && cur.length) flush();
    cur.push({ kind: 'block', idx: i });
    used += f.h;
  });
  if (cur.length || !pages.length) flush();
  return { pages };
}

function measureAll(root: HTMLElement, doc: FormaDocument): Measure {
  const h = (sel: string) => (root.querySelector(sel) as HTMLElement | null)?.offsetHeight ?? 0;
  const flows: Measure['flows'] = doc.body.map((b, i) => {
    const el = root.querySelector(`[data-flow="${i}"]`) as HTMLElement | null;
    if (!el) return { h: 0 };
    if (b.type === 'table') {
      const rows = [...el.querySelectorAll('tr[data-row]')].map((r) => (r as HTMLElement).offsetHeight);
      const s = spacing(b);
      return {
        h: el.offsetHeight,
        table: {
          pad: Number(s.paddingTop ?? 0),
          padBottom: Number(s.paddingBottom ?? 0),
          thead: (el.querySelector('thead') as HTMLElement | null)?.offsetHeight ?? 0,
          rows,
          tfoot: (el.querySelector('[data-tfoot]') as HTMLElement | null)?.offsetHeight ?? 0,
          carry: (el.querySelector('[data-carry]') as HTMLElement | null)?.offsetHeight ?? 0,
        },
      };
    }
    return { h: el.offsetHeight };
  });
  return { header: h('[data-m="header"]'), headerNext: h('[data-m="headerNext"]'), footer: h('[data-m="footer"]'), flows };
}

function TablePiece({ block, ctx, piece }: { block: TableBlock; ctx: Ctx; piece: Extract<Piece, { kind: 'table' }> }) {
  const opts = useRender();
  const s = spacing(block);
  const style = { paddingTop: piece.first ? s.paddingTop : undefined, paddingBottom: piece.last ? s.paddingBottom : undefined };
  const inner = <TableView block={block} ctx={ctx} slice={{ from: piece.from, to: piece.to, header: piece.header, footer: piece.footer, carry: piece.carry }} />;
  if (opts.mode === 'edit' && opts.deco) {
    const W = opts.deco.Wrap;
    return (
      <W block={block} ctx={ctx} hidden={false} style={style} className="bk bk-table" >
        {inner}
      </W>
    );
  }
  return (
    <div className="bk bk-table" style={style}>
      {inner}
    </div>
  );
}

export interface PdfProps {
  doc: FormaDocument;
  ctx: Ctx;
  options: RenderOptions;
  paginate: boolean;
  pageOverlay?: (page: HTMLDivElement | null, index: number) => ReactNode;
  onLayout?: (pages: number) => void;
  regionLabels?: boolean;
}

export function PdfDocument({ doc, ctx, options, paginate: doPaginate, pageOverlay, onLayout, regionLabels }: PdfProps) {
  const size = PAGE_SIZES[doc.page.size];
  const margin = doc.page.margin;
  const measureRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    if (!doPaginate || !measureRef.current) return;
    const m = measureAll(measureRef.current, doc);
    const next = paginate(doc, ctx, m);
    setLayout((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });

  useLayoutEffect(() => {
    onLayout?.(doPaginate ? layout?.pages.length ?? 1 : 1);
  }, [layout, doPaginate, onLayout]);

  const style = { ...brandVars(doc.brand), width: size.w };
  const measureCtx: Ctx = { ...ctx, page: 1, pages: 9 };

  const measure = doPaginate && (
    <div className="measure paper" ref={measureRef} style={{ ...brandVars(doc.brand), width: size.w - margin * 2 }} aria-hidden="true">
      <RenderProvider value={{ ...options, deco: undefined }}>
        <div data-m="header">
          <BlockList blocks={doc.page.header} ctx={measureCtx} />
        </div>
        <div data-m="headerNext">
          <BlockList blocks={doc.page.headerNext} ctx={measureCtx} />
        </div>
        <div data-m="footer">
          <BlockList blocks={doc.page.footer} ctx={measureCtx} />
        </div>
        {doc.body.map((b, i) =>
          b.type === 'table' ? (
            <MeasureTable key={b.id} i={i} block={b} ctx={ctx} edit={options.mode === 'edit'} />
          ) : (
            <div key={b.id} data-flow={i}>
              <BlockView block={b} ctx={ctx} />
            </div>
          ),
        )}
      </RenderProvider>
    </div>
  );

  if (!doPaginate) {
    const pctx: Ctx = { ...ctx, page: 1, pages: 1 };
    return (
      <RenderProvider value={options}>
        <div className="pages" style={style}>
          <PageFrame size={size} margin={margin} index={0} overlay={pageOverlay} grow>
            <Region name="Nagłówek, pierwsza strona" show={regionLabels}>
              <BlockList blocks={doc.page.header} ctx={pctx} />
            </Region>
            <div className="pg-body">
              <BlockList blocks={doc.body} ctx={pctx} />
            </div>
            <Region name="Stopka, każda strona" show={regionLabels} foot>
              <BlockList blocks={doc.page.footer} ctx={pctx} />
            </Region>
          </PageFrame>
        </div>
      </RenderProvider>
    );
  }

  const pages = layout?.pages ?? [[]];
  return (
    <RenderProvider value={options}>
      {measure}
      <div className="pages" style={style}>
        {pages.map((pieces, p) => {
          const pctx: Ctx = { ...ctx, page: p + 1, pages: pages.length };
          return (
            <PageFrame key={p} size={size} margin={margin} index={p} overlay={pageOverlay} fixed>
              <Region name={p === 0 ? 'Nagłówek, pierwsza strona' : 'Nagłówek, kolejne strony'} show={regionLabels}>
                <BlockList blocks={p === 0 ? doc.page.header : doc.page.headerNext} ctx={pctx} />
              </Region>
              <div className="pg-body">
                {pieces.map((pc) => {
                  const b = doc.body[pc.idx];
                  if (!b) return null;
                  if (pc.kind === 'table' && b.type === 'table') return <TablePiece key={`${b.id}-${pc.from}`} block={b} ctx={pctx} piece={pc} />;
                  return <BlockView key={b.id} block={b} ctx={pctx} />;
                })}
              </div>
              <Region name="Stopka, każda strona" show={regionLabels} foot>
                <BlockList blocks={doc.page.footer} ctx={pctx} />
              </Region>
            </PageFrame>
          );
        })}
      </div>
    </RenderProvider>
  );
}

function MeasureTable({ i, block, ctx, edit }: { i: number; block: TableBlock; ctx: Ctx; edit: boolean }) {
  const visible = evalCondition(ctx, block.condition);
  if (!visible && !edit) return <div data-flow={i} />;
  const n = tableItems(block, ctx).length;
  return (
    <div data-flow={i} className="bk bk-table" style={spacing(block)}>
      <TableView block={block} ctx={ctx} slice={{ from: 0, to: n, header: true, footer: true, carry: 0, measure: true }} />
    </div>
  );
}

function Region({ name, show, foot, children }: { name: string; show?: boolean; foot?: boolean; children: ReactNode }) {
  return (
    <div className={`region${foot ? ' pg-foot' : ' pg-head'}${show ? ' labeled' : ''}`}>
      {show && <span className="region-tag">{name}</span>}
      {children}
    </div>
  );
}

function PageFrame({
  size,
  margin,
  index,
  overlay,
  grow,
  fixed,
  children,
}: {
  size: { w: number; h: number };
  margin: number;
  index: number;
  overlay?: PdfProps['pageOverlay'];
  grow?: boolean;
  fixed?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [, force] = useState(0);
  useLayoutEffect(() => {
    if (overlay) force((x) => x + 1);
  }, [overlay]);
  return (
    <div
      ref={ref}
      className={`paper page${fixed ? ' fixed' : ''}`}
      data-page={index}
      style={{ width: size.w, height: fixed ? size.h : undefined, minHeight: grow ? size.h : undefined, padding: margin }}
    >
      {children}
      {overlay?.(ref.current, index)}
    </div>
  );
}

export function blockIsTable(b: Block): b is TableBlock {
  return b.type === 'table';
}
