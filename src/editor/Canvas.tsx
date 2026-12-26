import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Block, TextBlock } from '../core/types';
import { createCtx, type Ctx } from '../core/resolve';
import { PdfDocument } from '../render/Pdf';
import { text, t } from '../core/build';
import { locate, placeBlock, setInlineLabeler } from '../core/tree';
import { inlineLabel } from '../render/Blocks';
import { Icon } from './Icon';
import { ClientBar, EditMail, EmailCanvas } from './EmailCanvas';
import { BpBar, WebFrames, WebPreview, webFit } from './WebCanvas';
import { editorDecorations } from './Deco';
import { DRAG_MIME, dragState, dropIndexFromPoint, insertAt, type DragPayload } from './inline';
import { tableFromArray } from './catalog';
import { plural } from '../core/format';
import { activeDataset, getState, select, setUi, startEditing, toast, update, useStore } from './store';

export function useCtx(): Ctx {
  const doc = useStore((s) => s.doc);
  const ds = useStore((s) => activeDataset(s));
  return useMemo(() => {
    const ctx = createCtx(doc, ds?.data ?? {});
    setInlineLabeler((n) => {
      const l = inlineLabel(ctx, n);
      if (n.t !== 'var' || l !== n.path) return l;
      const rest = n.path.split('.').slice(1).join('.');
      return ctx.fields.find((f) => f.path.endsWith(`[].${rest}`))?.label ?? l;
    });
    return ctx;
  }, [doc, ds]);
}

function GutterOverlay({ page }: { page: HTMLDivElement | null }) {
  const [tags, setTags] = useState<{ id: string; kind: string; label: string; top: number; h: number; hidden: boolean }[]>([]);
  useLayoutEffect(() => {
    if (!page) return;
    const els = [...page.querySelectorAll<HTMLElement>('[data-gut]')];
    const next = els.map((el) => {
      let top = 0;
      let cur: HTMLElement | null = el;
      while (cur && cur !== page) {
        top += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0;
      return {
        id: el.dataset.bid!,
        kind: el.dataset.gut!,
        label: el.dataset.gutLabel ?? '',
        top: top + padTop,
        h: el.offsetHeight - padTop,
        hidden: el.dataset.gutHidden === '1',
      };
    });
    setTags((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });
  return (
    <div className="gutter">
      {tags.map((g) => (
        <div key={`${g.id}-${g.top}`} className={`gtag ${g.kind}`} style={{ top: g.top, height: Math.max(20, g.h) }}>
          <span
            className={`tag ${g.kind === 'loop' ? 'tl' : 'tc'}`}
            onMouseDown={(e) => {
              e.stopPropagation();
              select(g.id);
              setUi({ inspectorTab: g.kind === 'loop' ? 'data' : 'cond', right: true });
            }}
          >
            <Icon n={g.kind === 'loop' ? 'loop' : g.hidden ? 'eyeoff' : 'eye'} s />
            {g.label}
          </span>
          <span className="brk" />
        </div>
      ))}
    </div>
  );
}

function applyDrop(payload: DragPayload, e: React.DragEvent) {
  const el = (e.target as HTMLElement).closest('[data-bid]') as HTMLElement | null;
  const doc = getState().doc;
  const targetId = el?.dataset.bid ?? null;
  const target = targetId ? locate(doc, targetId)?.block : null;
  if (payload.kind === 'array' && payload.path) {
    const field = findArrayField(payload.path);
    if (!field) return;
    const tb = tableFromArray(payload.path, field);
    update((d) => {
      if (targetId) placeBlock(d, tb, targetId, 'after');
      else d.body.push(tb);
    });
    select(tb.id);
    toast(`Dodano tabelę z „${payload.label}”`);
    return;
  }
  if (!payload.node) return;
  const node = payload.node;
  if (target?.type === 'text' && el) {
    const textEl = el.querySelector('.ed-text') as HTMLElement | null;
    const pos = textEl ? dropIndexFromPoint(textEl, e.clientX, e.clientY) : null;
    update((d) => {
      const l = locate(d, target.id);
      if (!l || l.block.type !== 'text') return;
      const b = l.block as TextBlock;
      if (e.altKey) b.content = [node];
      else if (e.shiftKey) b.content = [...b.content, { t: 'text', v: ` ${payload.label}: ` }, node];
      else if (pos) b.content = insertAt(b.content, pos.index, pos.offset, [node]);
      else b.content = [...b.content, { t: 'text', v: ' ' }, node];
    });
    select(target.id);
    return;
  }
  const nb: Block = text('body', e.shiftKey ? [t(`${payload.label}: `), node] : [node]);
  update((d) => {
    if (targetId) placeBlock(d, nb, targetId, target?.type === 'section' ? 'inside' : 'after');
    else d.body.push(nb);
  });
  select(nb.id);
}

function findArrayField(path: string) {
  const doc = getState().doc;
  const parts = path.split('.');
  let list = doc.schema;
  let f = null;
  for (const p of parts) {
    f = list.find((x) => x.key === p) ?? null;
    if (!f) return null;
    list = f.children ?? [];
  }
  return f && f.type === 'array' ? f : null;
}

export function Canvas() {
  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const ctx = useCtx();
  const ref = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const hovRef = useRef<HTMLElement | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  useLayoutEffect(() => {
    const h = () => setVw(window.innerWidth);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  const overlay = useCallback((page: HTMLDivElement | null) => <GutterOverlay page={page} />, []);
  const editOptions = useMemo(() => ({ mode: 'edit' as const, vals: ui.vals, deco: editorDecorations }), [ui.vals]);
  const viewOptions = useMemo(() => ({ mode: 'view' as const, vals: true }), []);

  const setHover = (el: HTMLElement | null) => {
    if (hovRef.current === el) return;
    hovRef.current?.classList.remove('is-hov');
    hovRef.current = el;
    el?.classList.add('is-hov');
  };

  const email = doc.target === 'email';
  if (email && ui.mode !== 'edit') return <EmailCanvas />;
  const web = doc.target === 'web';
  if (web && ui.mode !== 'edit') return <WebPreview />;

  const stageClass = `stage${email ? ' mail-stage' : ''}${web ? ' web-stage' : ''}${ui.mode === 'preview' ? ' preview' : ''}${!ui.left || ui.mode === 'preview' ? ' noleft' : ''}${!ui.right || ui.mode !== 'edit' ? ' noright' : ''}${ui.mode === 'split' ? ' split' : ''}`;
  const pageW = doc.page.size === 'A4' ? 794 : 816;
  const editZoom = ui.mode === 'split' ? Math.min(ui.zoom, Math.max(0.3, (vw / 2 - (ui.left ? 300 : 70) - 40) / pageW)) : ui.zoom;
  const previewZoom = Math.min(ui.zoom, Math.max(0.3, (vw / 2 - 80) / pageW));
  const paginate = ui.vals || ui.mode === 'preview';

  const editor = (
    <div
      ref={ref}
      className={`canvas${ui.mode === 'split' ? ' split' : ''}`}
      tabIndex={-1}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('.page, .mail, .client-bar, .wframe, .wlabel')) return;
        if (getState().ui.editingId) startEditing(null);
        select(null);
        if (getState().ui.mailSettings) setUi({ mailSettings: false });
      }}
      onMouseOver={(e) => setHover((e.target as HTMLElement).closest('.ed-wrap') as HTMLElement | null)}
      onMouseLeave={() => setHover(null)}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        const p = dragState.get();
        setHover((e.target as HTMLElement).closest('.ed-wrap') as HTMLElement | null);
        if (p) setUi({ drag: { label: p.label, x: e.clientX, y: e.clientY } });
      }}
      onDragLeave={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node)) setUi({ drag: null });
      }}
      onDrop={(e) => {
        const raw = e.dataTransfer.getData(DRAG_MIME);
        setUi({ drag: null });
        setHover(null);
        if (!raw) return;
        e.preventDefault();
        applyDrop(JSON.parse(raw) as DragPayload, e);
      }}
    >
      <div className={stageClass}>
        <div className="zoomer" style={{ zoom: web ? Math.min(ui.zoom, webFit(vw, ui.left, ui.right)) : editZoom } as React.CSSProperties}>
          {web ? (
            <WebFrames doc={doc} ctx={ctx} />
          ) : email ? (
            <EditMail doc={doc} ctx={ctx} />
          ) : (
          <PdfDocument
            doc={doc}
            ctx={ctx}
            options={ui.mode === 'preview' ? viewOptions : editOptions}
            paginate={paginate}
            pageOverlay={ui.mode === 'preview' ? undefined : overlay}
            onLayout={setPages}
            regionLabels={ui.mode !== 'preview'}
          />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {editor}
      {ui.mode === 'split' && (
        <div className="canvas-r">
          <div className="split-tag tag tb">Podgląd z danymi: {activeDataset()?.name}</div>
          <div className="stage preview" style={{ paddingTop: 24 }}>
            <div className="zoomer" style={{ zoom: previewZoom } as React.CSSProperties}>
              <PdfDocument doc={doc} ctx={ctx} options={viewOptions} paginate />
            </div>
          </div>
        </div>
      )}
      {email && (
        <div className="bot-c top">
          <ClientBar />
        </div>
      )}
      {web && (
        <div className="bot-c top">
          <BpBar />
        </div>
      )}
      {!email && !web && paginate && ui.mode !== 'split' && (
        <div className="bot-c">
          <span className="pagechip">
            <Icon n="brk" />
            {pages} {plural(pages, ['strona', 'strony', 'stron'])}, podział automatyczny
          </span>
        </div>
      )}
    </>
  );
}
