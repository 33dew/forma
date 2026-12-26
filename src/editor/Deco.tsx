import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Block, TextBlock, TextVariant } from '../core/types';
import { conditionSummary, evalSource, type Ctx } from '../core/resolve';
import { InlineView, useRender, type Decorations } from '../render/Blocks';
import { TYPE_ICON, TYPE_LABEL, blockLabel } from '../core/tree';
import { text, t } from '../core/build';
import { Icon } from './Icon';
import { editorApi, fromDom, normalize, plainText, toHtml } from './inline';
import { deleteBlock, duplicateBlock, getState, insertBlock, select, setUi, shift, startEditing, updateBlock, useStore } from './store';

export const VARIANTS: { id: TextVariant; label: string }[] = [
  { id: 'title', label: 'Tytuł' },
  { id: 'h2', label: 'Nagłówek' },
  { id: 'h3', label: 'Podtytuł' },
  { id: 'body', label: 'Treść' },
  { id: 'strong', label: 'Treść, pogrubiona' },
  { id: 'label', label: 'Etykieta' },
  { id: 'small', label: 'Drobny druk' },
  { id: 'amount', label: 'Kwota' },
];

function Toolbar({ block, below }: { block: Block; below: boolean }) {
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const openTab = (tab: 'content' | 'style' | 'data' | 'cond') => setUi({ inspectorTab: tab, right: true });
  const hasCond = !!block.condition?.rules.length;
  return (
    <div className={`ftb${below ? ' below' : ''}`} onMouseDown={stop} onDoubleClick={stop}>
      <span className="bt" style={{ cursor: 'default' }}>
        <Icon n={TYPE_ICON[block.type]} />
        {block.type === 'text' ? (
          <select
            value={block.variant}
            onChange={(e) => updateBlock<TextBlock>(block.id, (b) => void (b.variant = e.target.value as TextVariant))}
            aria-label="Styl tekstu"
          >
            {VARIANTS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        ) : (
          TYPE_LABEL[block.type]
        )}
      </span>
      <span className="vr" />
      {block.type === 'table' && (
        <button className="bt loop" onClick={() => openTab('data')} title="Źródło pętli">
          <Icon n="loop" />
          <span className="mono">{block.source.length > 18 ? `${block.source.slice(0, 18)}…` : block.source}</span>
        </button>
      )}
      <button className={`bt${hasCond ? ' cond' : ''}`} onClick={() => openTab('cond')} title="Pokaż, jeśli…">
        <Icon n="cond" />
        Warunek
      </button>
      {(block.type === 'table' || block.type === 'columns') && (
        <button className="bt" onClick={() => openTab('content')}>
          <Icon n="cols" />
          Kolumny
        </button>
      )}
      {block.type === 'text' && (
        <button className="bt" onClick={() => startEditing(block.id)} title="Edytuj tekst (Enter)">
          <Icon n="text" />
          Edytuj
        </button>
      )}
      <span className="vr" />
      <button className="ib" onClick={() => shift(block.id, -1)} title="W górę (⌥↑)">
        <Icon n="up" />
      </button>
      <button className="ib" onClick={() => shift(block.id, 1)} title="W dół (⌥↓)">
        <Icon n="down" />
      </button>
      <button className="ib" onClick={() => duplicateBlock(block.id)} title="Duplikuj (⌘D)">
        <Icon n="copy" />
      </button>
      <button className="ib" onClick={() => deleteBlock(block.id)} title="Usuń (⌫)">
        <Icon n="trash" />
      </button>
    </div>
  );
}

function gutterInfo(block: Block, ctx: Ctx, hidden: boolean) {
  if (block.type === 'table') {
    const n = evalSource(ctx, block.source).length;
    return { kind: 'loop', label: `${blockLabel(block)} × ${n}`, hidden: false };
  }
  if (block.condition?.rules.length) {
    return { kind: 'cond', label: `Jeśli ${conditionSummary(ctx, block.condition)}`, hidden };
  }
  return null;
}

function Wrap({ block, ctx, hidden, children, style, className }: { block: Block; ctx: Ctx; hidden: boolean; children: ReactNode; style?: CSSProperties; className?: string }) {
  const selected = useStore((s) => s.selectedId === block.id);
  const editing = useStore((s) => s.ui.editingId === block.id);
  const interactive = useRender().deco != null;
  const ref = useRef<HTMLDivElement>(null);
  const below = useRef(false);
  if (selected && ref.current) {
    const page = ref.current.closest('.page') as HTMLElement | null;
    let top = 0;
    let el: HTMLElement | null = ref.current;
    while (el && el !== page) {
      top += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    below.current = top < 60;
  }
  const g = gutterInfo(block, ctx, hidden);
  return (
    <div
      ref={ref}
      data-bid={block.id}
      data-gut={g?.kind}
      data-gut-label={g?.label}
      data-gut-hidden={g?.hidden ? '1' : undefined}
      className={`${className ?? ''} ed-wrap${selected ? ' is-sel' : ''}${editing ? ' is-edit' : ''}${hidden ? ' is-hidden' : ''}`}
      style={style}
      onMouseDown={(e) => {
        if (!interactive) return;
        if (editing) {
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        if (getState().ui.editingId) startEditing(null);
        select(block.id);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (block.type === 'text') startEditing(block.id);
      }}
    >
      {hidden && <span className="hid-note">ukryte w tych danych</span>}
      {children}
      {selected && !editing && (
        <>
          <span className="hdl" style={{ left: -9, top: -9 }} />
          <span className="hdl" style={{ right: -9, top: -9 }} />
          <span className="hdl" style={{ left: -9, bottom: -9 }} />
          <span className="hdl" style={{ right: -9, bottom: -9 }} />
          <Toolbar block={block} below={below.current} />
        </>
      )}
    </div>
  );
}

function TextEdit({ block, ctx }: { block: TextBlock; ctx: Ctx }) {
  const editing = useStore((s) => s.ui.editingId === block.id);
  const vals = useRender().vals;
  const ref = useRef<HTMLDivElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!editing || !el) return;
    el.innerHTML = toHtml(block.content, ctxRef.current, vals);
    el.focus();
    const sel = window.getSelection();
    if (sel) {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    editorApi.set({
      blockId: block.id,
      focus: () => el.focus(),
      insert: (nodes, deleteBefore = 0) => {
        el.focus();
        const s = window.getSelection();
        if (!s || !s.rangeCount || !el.contains(s.anchorNode)) {
          const r = document.createRange();
          r.selectNodeContents(el);
          r.collapse(false);
          s?.removeAllRanges();
          s?.addRange(r);
        }
        const range = window.getSelection()!.getRangeAt(0);
        if (deleteBefore && range.startContainer.nodeType === Node.TEXT_NODE) {
          const start = Math.max(0, range.startOffset - deleteBefore);
          range.setStart(range.startContainer, start);
          range.deleteContents();
        }
        const frag = document.createRange().createContextualFragment(toHtml(nodes, ctxRef.current, vals));
        const last = frag.lastChild;
        range.insertNode(frag);
        if (last) {
          const after = document.createTextNode('​');
          last.parentNode?.insertBefore(after, last.nextSibling);
          const r = document.createRange();
          r.setStartAfter(after);
          r.collapse(true);
          window.getSelection()!.removeAllRanges();
          window.getSelection()!.addRange(r);
        }
        commit();
      },
    });
    return () => {
      const api = editorApi.get();
      if (api?.blockId === block.id) editorApi.set(null);
    };
  }, [editing]);

  const commit = () => {
    const el = ref.current;
    if (!el) return;
    const content = fromDom(el);
    updateBlock<TextBlock>(block.id, (b) => void (b.content = content), `text:${block.id}`);
    detectTriggers(content);
  };

  const detectTriggers = (content: ReturnType<typeof fromDom>) => {
    const el = ref.current!;
    const st = getState().ui.palette;
    const plain = plainText(content);
    const rect = el.getBoundingClientRect();
    const slash = /^\/([^\s/]*)$/.exec(plain);
    if (slash) {
      setUi({ palette: { mode: 'slash', x: rect.left, y: rect.bottom + 6, blockId: block.id, query: slash[1] } });
      return;
    }
    const s = window.getSelection();
    let before = '';
    if (s && s.rangeCount && s.anchorNode?.nodeType === Node.TEXT_NODE) before = (s.anchorNode.textContent ?? '').slice(0, s.anchorOffset);
    const vars = /\{\{([^{}]*)$/.exec(before);
    if (vars) {
      const r = s!.getRangeAt(0).getBoundingClientRect();
      setUi({ palette: { mode: 'vars', x: r.left || rect.left, y: (r.bottom || rect.bottom) + 6, blockId: block.id, query: vars[1] } });
      return;
    }
    if (st && st.mode !== 'cmdk') setUi({ palette: null });
  };

  useEffect(() => {
    if (!editing) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      if (target.closest('.pop, .slash, .palette, .leftp, .rightp, .modal')) return;
      startEditing(null);
    };
    document.addEventListener('mousedown', onDocDown, true);
    return () => document.removeEventListener('mousedown', onDocDown, true);
  }, [editing]);

  if (!editing) {
    const empty = !block.content.some((n) => n.t !== 'text' || n.v);
    return (
      <div key="view" className={`tx tx-${block.variant} ed-text`}>
        {empty ? <span className="ph">Pusty tekst. Kliknij dwa razy albo wpisz „/”</span> : <InlineView content={block.content} ctx={ctx} />}
      </div>
    );
  }

  return (
    <div
      key="edit"
      ref={ref}
      className={`tx tx-${block.variant} ed-text`}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      onInput={commit}
      onPaste={(e) => {
        e.preventDefault();
        const txt = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, txt);
      }}
      onKeyDown={(e) => {
        const pal = getState().ui.palette;
        if (pal && pal.mode !== 'cmdk' && ['ArrowUp', 'ArrowDown', 'Enter', 'Tab'].includes(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          if (pal) setUi({ palette: null });
          else startEditing(null);
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          document.execCommand('bold');
          return;
        }
        if (e.key === 'Enter' && e.shiftKey) {
          e.preventDefault();
          document.execCommand('insertText', false, '\n');
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const nb = text(block.variant === 'label' || block.variant === 'title' ? 'body' : block.variant, [t('')]);
          startEditing(null);
          insertBlock(nb, block.id, 'after');
          startEditing(nb.id);
          return;
        }
        if (e.key === 'Backspace') {
          const content = normalize(fromDom(ref.current!));
          if (content.length === 1 && content[0].t === 'text' && content[0].v === '') {
            e.preventDefault();
            startEditing(null);
            deleteBlock(block.id);
          }
        }
      }}
      data-ph="Wpisz tekst, „/” wstawia blok, „{{” pole"
    />
  );
}

export const editorDecorations: Decorations = {
  Wrap,
  Text: TextEdit,
};

export const previewDecorations = undefined;
