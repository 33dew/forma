import { useMemo, useState } from 'react';
import type { Block, Inline, SchemaField } from '../core/types';
import { REGIONS, TYPE_ICON, blockLabel, childLists, locate, regionList, type DropPos, type Region } from '../core/tree';
import { evalCondition, evalSource, resolveFx, type Ctx } from '../core/resolve';
import { text, t } from '../core/build';
import { Icon } from './Icon';
import { useCtx } from './Canvas';
import { DRAG_MIME, dragState, editorApi, type DragPayload } from './inline';
import { tableFromArray } from './catalog';
import { getState, insertBlock, move, select, setUi, update, updateBlock, useStore } from './store';
import { useLint } from './EmailCanvas';
import type { EmailIssue } from '../core/emailLint';
import { BrandPanel } from './BrandPanel';

const TYPE_NAMES: Record<string, string> = {
  text: 'tekst',
  date: 'data',
  number: 'liczba',
  money: 'kwota',
  percent: 'procent',
  nip: 'NIP',
  address: 'adres',
  iban: 'rachunek',
  object: 'grupa',
  array: 'tablica',
};

let dragBlockId: string | null = null;

function LayerRow({ block, depth, ctx, region, issues }: { block: Block; depth: number; ctx: Ctx; region: Region; issues?: EmailIssue[] }) {
  const mine = issues?.filter((i) => i.blockId === block.id) ?? [];
  const selected = useStore((s) => s.selectedId === block.id);
  const [open, setOpen] = useState(true);
  const [drop, setDrop] = useState<DropPos | null>(null);
  const [renaming, setRenaming] = useState(false);
  const kids = childLists(block).flat();
  const container = block.type === 'section' || block.type === 'columns';
  const hidden = !evalCondition(ctx, block.condition);
  const loopN = block.type === 'table' ? evalSource(ctx, block.source).length : null;
  const usesFx = block.type === 'text' && block.content.some((n) => n.t === 'fx');
  return (
    <>
      <div
        className={`tr${selected ? ' sel' : ''}${hidden ? ' off' : ''}${drop ? ` drop-${drop}` : ''}`}
        style={{ paddingLeft: 6 + depth * 16 }}
        draggable={!renaming}
        onDragStart={(e) => {
          dragBlockId = block.id;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', block.id);
        }}
        onDragEnd={() => (dragBlockId = null)}
        onDragOver={(e) => {
          if (!dragBlockId || dragBlockId === block.id) return;
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          const y = (e.clientY - r.top) / r.height;
          setDrop(container && y > 0.3 && y < 0.7 ? 'inside' : y < 0.5 ? 'before' : 'after');
        }}
        onDragLeave={() => setDrop(null)}
        onDrop={(e) => {
          e.preventDefault();
          if (dragBlockId && drop) move(dragBlockId, block.id, drop);
          setDrop(null);
          dragBlockId = null;
        }}
        onClick={() => select(block.id)}
        onDoubleClick={() => setRenaming(true)}
        data-region={region}
      >
        <span className={`tw${open ? ' open' : ''}`} onClick={(e) => (e.stopPropagation(), setOpen(!open))} style={{ visibility: kids.length ? 'visible' : 'hidden' }}>
          <Icon n="chev" s />
        </span>
        <Icon n={block.condition?.rules.length ? 'cond' : TYPE_ICON[block.type]} />
        {renaming ? (
          <input
            className="rename"
            autoFocus
            defaultValue={blockLabel(block)}
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              const v = e.target.value.trim();
              updateBlock(block.id, (b) => void (b.name = v || undefined));
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setRenaming(false);
            }}
          />
        ) : (
          <span className="lbl">{blockLabel(block)}</span>
        )}
        <span className="sp">
          {loopN != null && (
            <span className="tag tl" style={{ height: 18 }}>
              <Icon n="loop" s />
              {loopN}
            </span>
          )}
          {usesFx && <Icon n="fx" s />}
          {mine.length > 0 && (
            <span className={`lay-warn${mine.some((i) => i.severity === 'err') ? ' err' : ''}`} title={mine.map((i) => i.title).join('\n')}>
              <Icon n="warn" s />
            </span>
          )}
          {hidden && <Icon n="eyeoff" s />}
        </span>
      </div>
      {open && kids.map((k) => <LayerRow key={k.id} block={k} depth={depth + 1} ctx={ctx} region={region} issues={issues} />)}
    </>
  );
}

function EmailLayers() {
  const doc = useStore((s) => s.doc);
  const settings = useStore((s) => s.ui.mailSettings && !s.selectedId);
  const ctx = useCtx();
  const lint = useLint(doc);
  const issues = doc.target === 'email' ? lint : [];
  return (
    <div className="tree">
      {doc.target === 'email' && (
      <div className={`tr${settings ? ' sel' : ''}`} style={{ paddingLeft: 6 }} onClick={() => (select(null), setUi({ mailSettings: true, inspectorTab: 'content', right: true }))}>
        <span className="tw" style={{ visibility: 'hidden' }}>
          <Icon n="chev" s />
        </span>
        <Icon n="text" />
        <span className="lbl">Temat i podgląd</span>
        <span className="sp">
          {issues.some((i) => i.id === 'subject' || i.id === 'preheader') && (
            <span className="lay-warn">
              <Icon n="warn" s />
            </span>
          )}
        </span>
      </div>
      )}
      {doc.body.map((b) => (
        <LayerRow key={b.id} block={b} depth={0} ctx={ctx} region="body" issues={issues} />
      ))}
    </div>
  );
}

function Layers() {
  const doc = useStore((s) => s.doc);
  if (doc.target !== 'pdf') return <EmailLayers />;
  return <PdfLayers />;
}

function PdfLayers() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const [closed, setClosed] = useState<Record<string, boolean>>({ headerNext: true });
  return (
    <div className="tree">
      {REGIONS.map((r) => {
        const list = regionList(doc, r.id);
        const isOpen = !closed[r.id];
        return (
          <div key={r.id}>
            <div
              className="tr region"
              onClick={() => setClosed({ ...closed, [r.id]: isOpen })}
              onDragOver={(e) => dragBlockId && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = dragBlockId;
                if (!id) return;
                update((d) => {
                  const l = locate(d, id);
                  if (!l) return;
                  l.list.splice(l.index, 1);
                  regionList(d, r.id).push(l.block);
                });
              }}
            >
              <span className={`tw${isOpen ? ' open' : ''}`}>
                <Icon n="chev" s />
              </span>
              <span className="lbl">{r.label}</span>
              <span className="sp">{list.length || ''}</span>
            </div>
            {isOpen && list.map((b) => <LayerRow key={b.id} block={b} depth={1} ctx={ctx} region={r.id} />)}
          </div>
        );
      })}
    </div>
  );
}

function startDrag(e: React.DragEvent, p: DragPayload) {
  dragState.set(p);
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(p));
  const ghost = document.createElement('div');
  ghost.textContent = p.label;
  ghost.style.cssText =
    'position:fixed;top:-100px;left:0;padding:4px 10px;border-radius:6px;background:#0A5F53;color:#fff;font:600 13px Inter,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)';
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 10, 12);
  setTimeout(() => ghost.remove(), 0);
}

export function insertNode(node: Inline, label: string) {
  const api = editorApi.get();
  if (api) {
    api.insert([node]);
    return;
  }
  const { selectedId, doc } = getState();
  const sel = selectedId ? locate(doc, selectedId) : null;
  if (sel?.block.type === 'text') {
    updateBlock(sel.block.id, (b) => {
      if (b.type === 'text') b.content = [...b.content, { t: 'text', v: ' ' }, node];
    });
    return;
  }
  insertBlock(text('body', [t(`${label}: `), node]), selectedId, sel && sel.block.type === 'section' ? 'inside' : 'after');
}

function FieldRows({ fields, prefix, depth, ctx, q }: { fields: SchemaField[]; prefix: string; depth: number; ctx: Ctx; q: string }) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <>
      {fields.map((f) => {
        const path = prefix ? `${prefix}.${f.key}` : f.key;
        const match = (x: SchemaField): boolean => !q || x.label.toLowerCase().includes(q) || x.key.toLowerCase().includes(q) || !!x.children?.some(match);
        if (!match(f)) return null;
        if (f.type === 'object' || f.type === 'array') {
          const isOpen = !closed[path] || !!q;
          const n = f.type === 'array' ? evalSource(ctx, path).length : null;
          return (
            <div key={path}>
              <div className="dgrp" style={{ paddingLeft: 4 + depth * 14 }}>
                <button className={`tw${isOpen ? ' open' : ''}`} onClick={() => setClosed({ ...closed, [path]: isOpen })} style={{ display: 'inline-flex' }}>
                  <Icon n="chev" s />
                </button>
                {f.type === 'array' ? (
                  <span
                    className="mono"
                    draggable
                    style={{ cursor: 'grab' }}
                    title="Przeciągnij na płótno, aby utworzyć tabelę"
                    onDragStart={(e) => startDrag(e, { kind: 'array', path, label: f.label })}
                    onDragEnd={() => setUi({ drag: null })}
                    onClick={() => {
                      const tb = tableFromArray(path, f);
                      insertBlock(tb, getState().selectedId);
                    }}
                  >
                    {f.key}[]
                  </span>
                ) : (
                  <span className="mono">{f.key}</span>
                )}
                {n != null && (
                  <span className="tag tl" style={{ marginLeft: 'auto' }}>
                    <Icon n="loop" s />
                    {n}
                  </span>
                )}
              </div>
              {isOpen && f.children && (
                <FieldRows fields={f.children} prefix={f.type === 'array' ? 'item' : path} depth={depth + 1} ctx={ctx} q={q} />
              )}
            </div>
          );
        }
        const node: Inline = { t: 'var', path };
        return (
          <div className="drow" key={path} style={{ paddingLeft: 22 + depth * 14 }}>
            <span
              className="chip"
              draggable
              onDragStart={(e) => startDrag(e, { kind: 'inline', node, label: f.label, type: f.type })}
              onDragEnd={() => setUi({ drag: null })}
              onClick={() => insertNode(node, f.label)}
              title={`${path} · kliknij, aby wstawić, albo przeciągnij`}
            >
              {f.label}
            </span>
            <span className="ty">{TYPE_NAMES[f.type]}</span>
          </div>
        );
      })}
    </>
  );
}

function DataPanel() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const computed = useMemo(() => doc.computed.filter((c) => !query || c.label.toLowerCase().includes(query)), [doc.computed, query]);
  const dsId = useStore((s) => s.ui.datasetId);
  return (
    <>
      <div style={{ padding: '10px 12px 4px' }}>
        <label className="search">
          <Icon n="search" />
          <input placeholder="Szukaj pola" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <div style={{ padding: '2px 6px 8px' }}>
        <FieldRows fields={doc.schema} prefix="" depth={0} ctx={ctx} q={query} />
        <div className="dgrp" style={{ marginTop: 6 }}>
          <span style={{ width: 16 }} />
          Wyliczane
          <button className="ib" style={{ marginLeft: 'auto' }} title="Nowe pole wyliczane" onClick={() => setUi({ formula: { id: null } })}>
            <Icon n="plus" />
          </button>
        </div>
        {computed.map((c) => {
          const node: Inline = { t: 'fx', id: c.id };
          const value = c.scope ? `w pętli ${c.scope}` : resolveFx(ctx, c.id);
          return (
            <div className="drow" key={c.id}>
              <span
                className="chip f"
                draggable
                onDragStart={(e) => startDrag(e, { kind: 'inline', node, label: c.label })}
                onDragEnd={() => setUi({ drag: null })}
                onClick={() => insertNode(node, c.label)}
                title="Kliknij, aby wstawić, albo przeciągnij. Wartość po prawej otwiera wzór."
              >
                {c.label}
              </span>
              <button className="ty" style={{ cursor: 'pointer' }} onClick={() => setUi({ formula: { id: c.id } })} title="Edytuj wzór">
                {value || '—'}
              </button>
            </div>
          );
        })}
      </div>
      <div className="sec" style={{ borderTop: '1px solid var(--line)' }}>
        <div className="sh">
          Zestawy danych
          <button className="ib" title="Nowy zestaw (kopia aktywnego)" onClick={() => setUi({ datasetEditor: '__new' })}>
            <Icon n="plus" />
          </button>
        </div>
        {doc.datasets.map((d) => (
          <div key={d.id} className={`ds-row${d.id === dsId ? ' cur' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setUi({ datasetId: d.id })}>
            <Icon n="data" s />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
            <button className="bt link" style={{ marginLeft: 'auto' }} onClick={(e) => (e.stopPropagation(), setUi({ datasetEditor: d.id }))}>
              JSON
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

export function LeftPanel() {
  const tab = useStore((s) => s.ui.leftTab);
  return (
    <div className="leftp isl">
      <div className="tabs">
        <button className={tab === 'layers' ? 'sel' : ''} onClick={() => setUi({ leftTab: 'layers' })}>
          Warstwy
        </button>
        <button className={tab === 'data' ? 'sel' : ''} onClick={() => setUi({ leftTab: 'data' })}>
          Dane
        </button>
        <button className={tab === 'brand' ? 'sel' : ''} onClick={() => setUi({ leftTab: 'brand' })}>
          Marka
        </button>
        <button className="ib" title="Wstaw blok (⌘K)" onClick={() => setUi({ palette: { mode: 'cmdk' } })}>
          <Icon n="plus" />
        </button>
      </div>
      <div className="scroll">
        {tab === 'layers' && <Layers />}
        {tab === 'data' && <DataPanel />}
        {tab === 'brand' && <BrandPanel />}
      </div>
    </div>
  );
}
