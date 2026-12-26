import { useMemo, useState } from 'react';
import type { SchemaField } from '../core/types';
import { uid } from '../core/build';
import { Icon } from './Icon';
import { activeDataset, getState, setUi, toast, update, useStore } from './store';

function guessType(key: string, v: unknown): SchemaField['type'] {
  if (Array.isArray(v)) return 'array';
  if (v && typeof v === 'object') return 'object';
  if (typeof v === 'number') return /price|cena|amount|kwota|total|net|gross/i.test(key) ? 'money' : /vat|rate|stawka|pct|percent/i.test(key) ? 'percent' : 'number';
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return 'date';
    if (/nip/i.test(key)) return 'nip';
    if (/address|adres/i.test(key)) return 'address';
  }
  return 'text';
}

function humanize(key: string) {
  const s = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function mergeSchema(schema: SchemaField[], data: unknown): { schema: SchemaField[]; added: number } {
  let added = 0;
  const merge = (fields: SchemaField[], obj: Record<string, unknown>): SchemaField[] => {
    const out = [...fields];
    for (const [k, v] of Object.entries(obj)) {
      let f = out.find((x) => x.key === k);
      if (!f) {
        f = { key: k, label: humanize(k), type: guessType(k, v) };
        out.push(f);
        added++;
      }
      if (f.type === 'object' && v && typeof v === 'object' && !Array.isArray(v)) f.children = merge(f.children ?? [], v as Record<string, unknown>);
      if (f.type === 'array' && Array.isArray(v)) {
        const sample = Object.assign({}, ...v.filter((x) => x && typeof x === 'object'));
        f.children = merge(f.children ?? [], sample);
      }
    }
    return out;
  };
  const next = merge(structuredClone(schema), (data ?? {}) as Record<string, unknown>);
  return { schema: next, added };
}

export function DatasetEditor() {
  const id = useStore((s) => s.ui.datasetEditor)!;
  const doc = useStore((s) => s.doc);
  const isNew = id === '__new';
  const base = isNew ? activeDataset() : doc.datasets.find((d) => d.id === id);
  const [name, setName] = useState(isNew ? `${base?.name ?? 'Zestaw'} (kopia)` : base?.name ?? '');
  const [raw, setRaw] = useState(() => JSON.stringify(base?.data ?? {}, null, 2));
  const parsed = useMemo(() => {
    try {
      const v = JSON.parse(raw);
      if (!v || typeof v !== 'object' || Array.isArray(v)) return { error: 'Dane muszą być obiektem JSON' };
      return { value: v as Record<string, unknown> };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [raw]);
  const preview = parsed.value ? mergeSchema(doc.schema, parsed.value) : null;

  const save = () => {
    if (!parsed.value) return;
    const newId = isNew ? uid('ds') : id;
    update((d) => {
      if (isNew) d.datasets.push({ id: newId, name: name || 'Nowy zestaw', data: parsed.value! });
      else {
        const ds = d.datasets.find((x) => x.id === id);
        if (ds) {
          ds.name = name || ds.name;
          ds.data = parsed.value!;
        }
      }
      if (preview?.added) d.schema = preview.schema;
    });
    setUi({ datasetEditor: null, datasetId: newId });
    toast(preview?.added ? `Zapisano dane, nowe pola w schemacie: ${preview.added}` : 'Zapisano dane');
  };

  const remove = () => {
    if (isNew || getState().doc.datasets.length <= 1) return;
    update((d) => void (d.datasets = d.datasets.filter((x) => x.id !== id)));
    setUi({ datasetEditor: null, datasetId: getState().doc.datasets[0].id });
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setUi({ datasetEditor: null })}>
      <div className="modal" role="dialog" aria-label="Zestaw danych" onKeyDown={(e) => e.key === 'Escape' && setUi({ datasetEditor: null })}>
        <div className="modal-h">
          <Icon n="data" />
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nazwa zestawu" />
          <span className="ty">Zestaw danych, JSON</span>
        </div>
        <div className="modal-b">
          <div className="sec">
            <textarea className="fd mono" style={{ minHeight: 360, fontSize: 12, lineHeight: '18px' }} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />
            {parsed.error ? (
              <span className="hint err">{parsed.error}</span>
            ) : preview?.added ? (
              <span className="hint">W danych są pola spoza schematu. Po zapisaniu dodam ich {preview.added} do panelu Dane.</span>
            ) : (
              <span className="hint ok">Dane pasują do schematu szablonu.</span>
            )}
          </div>
        </div>
        <div className="modal-f">
          {!isNew && doc.datasets.length > 1 && (
            <button className="bt danger" onClick={remove}>
              Usuń zestaw
            </button>
          )}
          <button className="bt" style={{ marginLeft: 'auto' }} onClick={() => setUi({ datasetEditor: null })}>
            Anuluj
          </button>
          <button className="bt pri" style={{ marginLeft: 0 }} onClick={save} disabled={!parsed.value}>
            {isNew ? 'Dodaj zestaw' : 'Zapisz'}
          </button>
        </div>
      </div>
    </div>
  );
}
