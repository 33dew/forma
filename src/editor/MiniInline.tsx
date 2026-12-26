import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormaDocument, Inline } from '../core/types';
import type { Ctx } from '../core/resolve';
import { DRAG_MIME, fromDom, toHtml, type DragPayload } from './inline';
import { Icon } from './Icon';

export interface FieldOption {
  value: string;
  label: string;
  group: string;
  node: Inline;
}

export function fieldOptions(doc: FormaDocument, alias?: string, source?: string): FieldOption[] {
  const out: FieldOption[] = [];
  const visit = (fs: FormaDocument['schema'], prefix: string, group: string) => {
    for (const f of fs) {
      const p = prefix ? `${prefix}.${f.key}` : f.key;
      if (f.type === 'object') visit(f.children ?? [], p, f.label);
      else if (f.type === 'array') {
        if (alias && source === p) visit(f.children ?? [], alias, `W pętli: ${f.label}`);
      } else out.push({ value: p, label: f.label, group, node: { t: 'var', path: p } });
    }
  };
  if (alias) out.push({ value: 'index', label: 'Lp. (numer wiersza)', group: 'W pętli', node: { t: 'var', path: 'index' } });
  visit(doc.schema, '', 'Pola');
  for (const c of doc.computed) {
    if (c.scope && (!alias || c.scope !== source)) continue;
    out.push({ value: c.id, label: c.label, group: 'Wyliczane', node: { t: 'fx', id: c.id } });
  }
  out.push({ value: '__page', label: 'Numer strony', group: 'Strona', node: { t: 'page' } });
  out.push({ value: '__pages', label: 'Liczba stron', group: 'Strona', node: { t: 'pages' } });
  return out;
}

export function FieldSelect({
  options,
  value,
  onChange,
  placeholder = 'Wybierz pole',
  className = 'fd',
}: {
  options: FieldOption[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const groups = [...new Set(options.map((o) => o.group))];
  const known = options.some((o) => o.value === value);
  return (
    <select className={className} value={value} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">{placeholder}</option>}
      {value && !known && <option value={value}>{value}</option>}
      {groups.map((g) => (
        <optgroup key={g} label={g}>
          {options
            .filter((o) => o.group === g && !o.value.startsWith('__'))
            .map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

export function MiniInline({
  content,
  ctx,
  onChange,
  options,
  placeholder,
}: {
  content: Inline[];
  ctx: Ctx;
  onChange: (c: Inline[]) => void;
  options: FieldOption[];
  placeholder?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  const [picking, setPicking] = useState(false);
  const sig = JSON.stringify(content);

  useLayoutEffect(() => {
    if (!ref.current || focused.current) return;
    ref.current.innerHTML = toHtml(content, ctx, false);
  }, [sig]);

  useEffect(() => {
    if (!picking) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.mini-pick')) setPicking(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [picking]);

  const commit = () => ref.current && onChange(fromDom(ref.current));

  const insertNode = (node: Inline) => {
    const el = ref.current;
    if (!el) return;
    const sel = window.getSelection();
    const html = toHtml([node], ctx, false);
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      const r = sel.getRangeAt(0);
      r.collapse(false);
      r.insertNode(r.createContextualFragment(html));
    } else el.insertAdjacentHTML('beforeend', html);
    commit();
  };

  return (
    <div className="cellbox" style={{ position: 'relative' }}>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        style={{ flex: 1, minWidth: 40, outline: 'none', background: 'transparent', fontFamily: 'Inter, sans-serif', fontSize: 12, lineHeight: '20px' }}
        data-ph={placeholder}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onInput={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
        }}
        onDragOver={(e) => e.dataTransfer.types.includes(DRAG_MIME) && e.preventDefault()}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData(DRAG_MIME);
          if (!raw) return;
          e.preventDefault();
          e.stopPropagation();
          const p = JSON.parse(raw) as DragPayload;
          if (p.node) {
            ref.current?.focus();
            insertNode(p.node);
          }
        }}
      />
      <button className="ib mini-pick" style={{ width: 22, height: 22 }} title="Wstaw pole" onMouseDown={(e) => e.preventDefault()} onClick={() => setPicking(!picking)}>
        <Icon n="data" s />
      </button>
      {picking && (
        <div className="pop mini-pick" style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, maxHeight: 260, overflow: 'auto', zIndex: 50 }}>
          {[...new Set(options.map((o) => o.group))].map((g) => (
            <div key={g}>
              <div className="mh">{g}</div>
              {options
                .filter((o) => o.group === g)
                .map((o) => (
                  <button
                    key={o.value}
                    className="mi"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      insertNode(o.node);
                      setPicking(false);
                    }}
                  >
                    <span className={`chip${o.node.t === 'fx' ? ' f' : ''}`} style={{ cursor: 'pointer' }}>
                      {o.label}
                    </span>
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
