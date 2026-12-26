import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Block, Inline } from '../core/types';
import { blockLabel, locate } from '../core/tree';
import { resolveFx, resolveVar, walk } from '../core/resolve';
import { Icon } from './Icon';
import { CATALOG, type CatalogItem } from './catalog';
import { fieldOptions } from './MiniInline';
import { editorApi } from './inline';
import { insertNode } from './LeftPanel';
import { useCtx } from './Canvas';
import { exportJson, printPdf } from './actions';
import { activeDataset, getState, insertBlock, select, setUi, startEditing, update, useStore } from './store';

type Entry =
  | { kind: 'block'; id: string; group: string; label: string; icon: string; hint: string; item: CatalogItem; right?: string; disabled?: boolean }
  | { kind: 'var'; id: string; group: string; label: string; node: Inline; right?: string; fx: boolean }
  | { kind: 'action'; id: string; group: string; label: string; icon: string; run: () => void; right?: string }
  | { kind: 'layer'; id: string; group: string; label: string; icon: string; blockId: string; right?: string };

function match(q: string, ...xs: (string | undefined)[]) {
  if (!q) return true;
  const hay = xs.filter(Boolean).join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

export function Palette() {
  const pal = useStore((s) => s.ui.palette)!;
  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const ctx = useCtx();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const query = pal.mode === 'cmdk' ? q : pal.query;

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    const showBlocks = pal.mode !== 'vars';
    if (showBlocks) {
      for (const c of CATALOG) {
        if (!match(query, c.label, c.keywords)) continue;
        const disabled = !c.targets.includes(doc.target);
        out.push({
          kind: 'block',
          id: `b:${c.id}`,
          group: disabled ? 'Tylko w innych dokumentach' : c.group === 'Układ' ? 'Bloki' : c.group,
          label: c.label,
          icon: c.icon,
          hint: c.hint,
          item: c,
          right: disabled ? c.targets.map((t) => (t === 'web' ? 'Web' : t === 'email' ? 'Email' : 'PDF')).join(', ') : c.id === 'loop' ? 'items[]' : undefined,
          disabled,
        });
      }
    }
    const opts = fieldOptions(doc);
    for (const o of opts) {
      if (!match(query, o.label, o.value)) continue;
      const right = o.node.t === 'var' ? resolveVar(ctx, o.value) : o.node.t === 'fx' ? resolveFx(ctx, o.value) : o.group;
      out.push({ kind: 'var', id: `v:${o.value}`, group: 'Zmienne', label: o.label, node: o.node, right: right || o.group, fx: o.node.t === 'fx' });
    }
    if (pal.mode === 'cmdk') {
      const actions: Omit<Extract<Entry, { kind: 'action' }>, 'kind' | 'group' | 'id'>[] = [
        { label: ui.vals ? 'Ukryj prawdziwe wartości' : 'Pokaż prawdziwe wartości', icon: 'eye', run: () => setUi({ vals: !getState().ui.vals }), right: 'V' },
        { label: 'Tryb podglądu', icon: 'page', run: () => setUi({ mode: 'preview' }), right: '⌘↵' },
        { label: 'Tryb split', icon: 'panr', run: () => setUi({ mode: 'split' }) },
        { label: 'Tryb edycji', icon: 'text', run: () => setUi({ mode: 'edit' }) },
        { label: ui.theme === 'dark' ? 'Jasny motyw' : 'Ciemny motyw', icon: 'theme', run: () => setUi({ theme: getState().ui.theme === 'dark' ? 'light' : 'dark' }) },
        { label: 'Pobierz PDF', icon: 'download', run: printPdf, right: '⌘P' },
        { label: 'Eksportuj szablon JSON', icon: 'file', run: exportJson },
        { label: 'Nowe pole wyliczane', icon: 'fx', run: () => setUi({ formula: { id: null } }) },
        { label: 'Edytuj dane aktywnego zestawu', icon: 'data', run: () => setUi({ datasetEditor: getState().ui.datasetId }) },
        ...doc.datasets.map((d) => ({ label: `Zestaw danych: ${d.name}`, icon: 'data', run: () => setUi({ datasetId: d.id, vals: true }), right: d.id === activeDataset()?.id ? 'aktywny' : undefined })),
      ];
      actions.forEach((a, i) => match(query, a.label) && out.push({ kind: 'action', id: `a:${i}`, group: 'Akcje', ...a }));
      if (query) {
        walk([...doc.page.header, ...doc.body, ...doc.page.footer], (b: Block) => {
          const label = blockLabel(b);
          if (match(query, label)) out.push({ kind: 'layer', id: `l:${b.id}`, group: 'Warstwy', label, icon: 'layers', blockId: b.id, right: 'przejdź' });
        });
      }
    }
    const order = ['Bloki', 'Logika', 'Zmienne', 'Akcje', 'Warstwy', 'Tylko w innych dokumentach'];
    return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group)).slice(0, 80);
  }, [query, doc, ctx, pal.mode, ui.vals, ui.theme]);

  const selectable = entries.filter((e) => !(e.kind === 'block' && e.disabled));
  const current = selectable[Math.min(idx, selectable.length - 1)];

  useEffect(() => setIdx(0), [query]);

  const close = () => setUi({ palette: null });

  const run = (e: Entry | undefined) => {
    if (!e) return;
    const st = getState();
    const p = st.ui.palette;
    if (!p) return;
    if (e.kind === 'action') {
      close();
      e.run();
      return;
    }
    if (e.kind === 'layer') {
      close();
      select(e.blockId);
      document.querySelector(`[data-bid="${e.blockId}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (p.mode === 'slash') {
      const target = locate(st.doc, p.blockId);
      if (e.kind === 'block' && e.item.create) {
        const nb = e.item.create(st.doc);
        close();
        startEditing(null);
        update((d) => {
          const l = locate(d, p.blockId);
          if (l) l.list.splice(l.index, 1, nb);
        });
        select(nb.id);
        if (nb.type === 'text') startEditing(nb.id);
        return;
      }
      if (e.kind === 'var' && target) {
        close();
        update((d) => {
          const l = locate(d, p.blockId);
          if (l && l.block.type === 'text') l.block.content = [e.node];
        });
        startEditing(null);
        startEditing(p.blockId);
      }
      return;
    }
    if (p.mode === 'vars' && e.kind === 'var') {
      close();
      editorApi.get()?.insert([e.node], p.query.length + 2);
      return;
    }
    if (e.kind === 'block' && e.item.create) {
      close();
      const nb = e.item.create(st.doc);
      const sel = st.selectedId ? locate(st.doc, st.selectedId) : null;
      insertBlock(nb, st.selectedId, sel?.block.type === 'section' ? 'inside' : 'after');
      if (nb.type === 'text') startEditing(nb.id);
      requestAnimationFrame(() => document.querySelector(`[data-bid="${nb.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    if (e.kind === 'var') {
      close();
      insertNode(e.node, e.label);
    }
  };

  const onKey = (ev: KeyboardEvent | React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(ev.key)) ev.stopPropagation();
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setIdx((i) => Math.min(i + 1, selectable.length - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (ev.key === 'Enter' || ev.key === 'Tab') {
      ev.preventDefault();
      run(current);
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  };

  useEffect(() => {
    if (pal.mode === 'cmdk') return;
    const h = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  });

  useLayoutEffect(() => {
    listRef.current?.querySelector('.mi.sel')?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  const groups = [...new Set(entries.map((e) => e.group))];
  const preview = current;

  const body = (
    <div className="palette" onMouseDown={(e) => pal.mode !== 'cmdk' && e.preventDefault()}>
      {pal.mode === 'cmdk' && (
        <div className="pin">
          <Icon n="search" />
          <input autoFocus placeholder="Szukaj bloków, pól, akcji i warstw" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
          <span className="kbd">esc</span>
        </div>
      )}
      <div className="pbody">
        <div className="plist" ref={listRef}>
          {entries.length === 0 && <div className="mh">Nic nie pasuje do „{query}”</div>}
          {groups.map((g) => (
            <div key={g}>
              <div className="mh">{g}</div>
              {entries
                .filter((e) => e.group === g)
                .map((e) => {
                  const sel = e === current;
                  const dis = e.kind === 'block' && e.disabled;
                  return (
                    <button
                      key={e.id}
                      className={`mi${sel ? ' sel' : ''}${dis ? ' dis' : ''}`}
                      onMouseEnter={() => !dis && setIdx(selectable.indexOf(e))}
                      onClick={() => !dis && run(e)}
                    >
                      {e.kind === 'var' ? (
                        <span className={`chip${e.fx ? ' f' : ''}`} style={{ cursor: 'pointer' }}>
                          {e.label}
                        </span>
                      ) : (
                        <>
                          <Icon n={e.icon} />
                          {e.label}
                        </>
                      )}
                      <span className="sp">
                        {e.right && <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.right}</span>}
                        {sel && <span className="kbd">↵</span>}
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
        <div className="pprev">
          {preview?.kind === 'block' ? (
            <>
              {preview.item.preview && <div className="prev-card" dangerouslySetInnerHTML={{ __html: preview.item.preview }} />}
              <h4>{preview.label}</h4>
              <p className="hint">{preview.hint}</p>
              <div className="tchips">
                {(['pdf', 'email', 'web'] as const).map((t) => (
                  <span key={t} className={preview.item.targets.includes(t) ? '' : 'off'}>
                    {t === 'pdf' ? 'PDF' : t === 'email' ? 'Email' : 'Web'}
                  </span>
                ))}
              </div>
            </>
          ) : preview?.kind === 'var' ? (
            <>
              <div className="prev-card">
                <span className={`pill${preview.fx ? ' pf' : ''}`}>{preview.label}</span>
                <div style={{ marginTop: 10, color: '#626979' }}>W danych „{activeDataset()?.name}”:</div>
                <div style={{ fontWeight: 600 }}>{preview.right || '—'}</div>
              </div>
              <h4>{preview.label}</h4>
              <p className="hint">{preview.fx ? 'Pole wyliczane. Wartość liczy się z danych.' : 'Pole z danych. W gotowym dokumencie pojawi się jego wartość.'}</p>
            </>
          ) : preview?.kind === 'action' ? (
            <>
              <h4>{preview.label}</h4>
              <p className="hint">Akcja edytora.</p>
            </>
          ) : preview?.kind === 'layer' ? (
            <>
              <h4>{preview.label}</h4>
              <p className="hint">Zaznacz tę warstwę na płótnie.</p>
            </>
          ) : null}
          <div className="pfoot">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span>
            wybór
            <span className="kbd">esc</span>
            zamknij
          </div>
        </div>
      </div>
    </div>
  );

  if (pal.mode === 'cmdk') {
    return (
      <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
        {body}
      </div>
    );
  }
  const x = Math.min(pal.x, window.innerWidth - 660);
  const y = Math.min(pal.y, window.innerHeight - 330);
  return (
    <div className="slash" style={{ left: Math.max(8, x), top: Math.max(8, y) }}>
      {body}
    </div>
  );
}
