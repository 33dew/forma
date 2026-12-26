import type { Inline } from '../core/types';
import type { Ctx } from '../core/resolve';
import { inlineLabel, inlineValue, pillClass } from '../render/Blocks';

export function normalize(content: Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const n of content) {
    const last = out[out.length - 1];
    if (n.t === 'text') {
      if (!n.v) continue;
      if (last?.t === 'text' && !!last.b === !!n.b) out[out.length - 1] = n.b ? { t: 'text', v: last.v + n.v, b: true } : { t: 'text', v: last.v + n.v };
      else out.push(n.b ? { t: 'text', v: n.v, b: true } : { t: 'text', v: n.v });
    } else out.push(n);
  }
  return out.length ? out : [{ t: 'text', v: '' }];
}

export function insertAt(content: Inline[], index: number, offset: number, nodes: Inline[]): Inline[] {
  const out = [...content];
  const target = out[index];
  if (!target) return normalize([...out, ...nodes]);
  if (target.t === 'text') {
    const a = target.v.slice(0, offset);
    const b = target.v.slice(offset);
    const bold = target.b ? { b: true as const } : {};
    out.splice(index, 1, { t: 'text', v: a, ...bold }, ...nodes, { t: 'text', v: b, ...bold });
  } else {
    out.splice(offset > 0 ? index + 1 : index, 0, ...nodes);
  }
  return normalize(out);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function pillHtml(n: Inline, ctx: Ctx, vals: boolean): string {
  const label = inlineLabel(ctx, n);
  const value = vals ? inlineValue(ctx, n) : '';
  const cls = `${pillClass(n)}${vals ? ' val' : ''}${vals && !value ? ' empty' : ''}`;
  return `<span class="${cls}" contenteditable="false" data-node="${esc(JSON.stringify(n))}" title="${esc(label)}">${esc(vals ? value || label : label)}</span>`;
}

export function toHtml(content: Inline[], ctx: Ctx, vals: boolean): string {
  return content
    .map((n) => {
      const h = n.t === 'text' ? esc(n.v) : pillHtml(n, ctx, vals);
      return 'b' in n && n.b ? `<strong>${h}</strong>` : h;
    })
    .join('');
}

export function fromDom(el: HTMLElement): Inline[] {
  const out: Inline[] = [];
  const visit = (node: Node, bold: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const v = (node.textContent ?? '').replace(/​/g, '');
      out.push(bold ? { t: 'text', v, b: true } : { t: 'text', v });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.dataset.node) {
      try {
        const n = JSON.parse(node.dataset.node) as Inline & { b?: boolean };
        if (bold) n.b = true;
        else delete n.b;
        out.push(n as Inline);
      } catch {
      }
      return;
    }
    const w = node.style.fontWeight;
    const b = node.tagName === 'B' || node.tagName === 'STRONG' ? true : w === 'normal' || w === '400' ? false : w && Number(w) >= 600 ? true : w === 'bold' ? true : bold;
    if (node.tagName === 'BR') {
      out.push({ t: 'text', v: '\n' });
      return;
    }
    const block = node.tagName === 'DIV' || node.tagName === 'P';
    if (block && out.length) out.push({ t: 'text', v: '\n' });
    node.childNodes.forEach((c) => visit(c, b));
  };
  el.childNodes.forEach((c) => visit(c, false));
  const n = normalize(out);
  const last = n[n.length - 1];
  if (last?.t === 'text' && last.v.endsWith('\n')) n[n.length - 1] = { t: 'text', v: last.v.replace(/\n+$/, '') };
  return normalize(n);
}

export function plainText(content: Inline[]): string {
  return content.map((n) => (n.t === 'text' ? n.v : '￼')).join('');
}

export function dropIndexFromPoint(container: HTMLElement, x: number, y: number): { index: number; offset: number } | null {
  type CaretDoc = Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  const d = document as CaretDoc;
  let node: Node | null = null;
  let offset = 0;
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    if (p) {
      node = p.offsetNode;
      offset = p.offset;
    }
  } else if (d.caretRangeFromPoint) {
    const r = d.caretRangeFromPoint(x, y);
    if (r) {
      node = r.startContainer;
      offset = r.startOffset;
    }
  }
  if (!node || !container.contains(node)) return null;
  const el = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement))?.closest('[data-i]') as HTMLElement | null;
  if (!el) return null;
  const index = Number(el.dataset.i);
  if (el.classList.contains('pill')) {
    const rect = el.getBoundingClientRect();
    return { index, offset: x > rect.left + rect.width / 2 ? 1 : 0 };
  }
  return { index, offset: node.nodeType === Node.TEXT_NODE ? offset : 0 };
}

export interface EditorApi {
  blockId: string;
  insert: (nodes: Inline[], deleteBefore?: number) => void;
  focus: () => void;
}

let active: EditorApi | null = null;
export const editorApi = {
  get: () => active,
  set: (a: EditorApi | null) => {
    active = a;
  },
};

export const DRAG_MIME = 'application/x-forma';
export interface DragPayload {
  kind: 'inline' | 'array';
  node?: Inline;
  path?: string;
  label: string;
  type?: string;
}
let currentDrag: DragPayload | null = null;
export const dragState = {
  get: () => currentDrag,
  set: (p: DragPayload | null) => {
    currentDrag = p;
  },
};
