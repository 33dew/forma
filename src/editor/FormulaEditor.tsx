import { useMemo, useRef, useState } from 'react';
import type { ComputedField, FormatStep, FormaDocument } from '../core/types';
import { FUNCTIONS, parse, tokensForDisplay } from '../core/expr';
import { createCtx, flattenSchema, fxUsage, tryEval } from '../core/resolve';
import { STEP_LABELS, applySteps, describeStep, formatByType, plural } from '../core/format';
import { Icon } from './Icon';
import { activeDataset, getState, setUi, toast, update, useStore } from './store';

const NEW_STEPS: FormatStep[] = [
  { kind: 'round', digits: 2 },
  { kind: 'money', currency: 'PLN' },
  { kind: 'number', digits: 2 },
  { kind: 'percent' },
  { kind: 'date', style: 'short' },
  { kind: 'words', currency: 'PLN' },
  { kind: 'upper' },
];

function slug(label: string, doc: FormaDocument) {
  const base =
    label
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/ł/g, 'l')
      .replace(/Ł/g, 'L')
      .replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
      .replace(/^[A-Z]/, (c) => c.toLowerCase()) || 'pole';
  let id = /^[0-9]/.test(base) ? `f${base}` : base;
  let i = 2;
  while (doc.computed.some((c) => c.id === id)) id = `${base}${i++}`;
  return id;
}

function stepResults(raw: unknown, steps: FormatStep[]): string[] {
  const out: string[] = [];
  let cur = raw;
  for (const s of steps) {
    cur = applySteps(cur, [s]);
    out.push(typeof cur === 'number' ? String(cur).replace('.', ',') : String(cur ?? ''));
  }
  return out;
}

export function FormulaEditor() {
  const doc = useStore((s) => s.doc);
  const state = useStore((s) => s.ui.formula)!;
  const existing = state.id ? doc.computed.find((c) => c.id === state.id) : undefined;
  const [draft, setDraft] = useState<ComputedField>(
    () =>
      existing ?? {
        id: '',
        label: state.scope ? 'Nowe pole w wierszu' : 'Nowe pole',
        expr: state.scope ? 'item.' : 'suma(items, net)',
        scope: state.scope,
        steps: [],
      },
  );
  const taRef = useRef<HTMLTextAreaElement>(null);

  const fields = useMemo(() => flattenSchema(doc.schema), [doc.schema]);
  const computedIds = new Set(doc.computed.map((c) => c.id));
  const arrayPaths = new Set(fields.filter((f) => f.isArray).map((f) => f.path));
  const knownIds = new Set([
    ...fields.filter((f) => !f.arrayPath).map((f) => f.path),
    ...computedIds,
    ...(draft.scope ? ['item', 'index', ...fields.filter((f) => f.arrayPath === draft.scope).map((f) => `item.${f.path.split('.').pop()}`)] : []),
  ]);

  const parsed = useMemo(() => {
    try {
      parse(draft.expr);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }, [draft.expr]);

  const evalIn = (data: Record<string, unknown>) => {
    const tmp: FormaDocument = {
      ...doc,
      computed: existing ? doc.computed.map((c) => (c.id === existing.id ? draft : c)) : [...doc.computed, { ...draft, id: draft.id || '__draft' }],
    };
    const ctx = createCtx(tmp, data);
    const id = draft.id || existing?.id || '__draft';
    if (draft.scope) {
      const list = tryEval(draft.scope, ctx.scope);
      const first = list.ok && Array.isArray(list.value) ? (list.value[0] as Record<string, unknown> | undefined) : undefined;
      return { ok: first != null && first[id] !== undefined, value: first?.[id] };
    }
    const r = tryEval(draft.expr, ctx.scope);
    return r.ok ? { ok: true, value: r.value } : { ok: false, value: undefined };
  };

  const current = activeDataset();
  const result = evalIn(current?.data ?? {});
  const okAll = doc.datasets.filter((d) => {
    const r = evalIn(d.data);
    return r.ok && r.value != null && !(typeof r.value === 'number' && isNaN(r.value));
  }).length;
  const steps = stepResults(result.value, draft.steps);
  const used = existing ? fxUsage(doc, existing.id) : 0;
  const unknown = tokensForDisplay(draft.expr).filter((tk) => tk.kind === 'id' && !isKnown(tk.text));

  function isKnown(id: string) {
    if (knownIds.has(id) || arrayPaths.has(id) || ['i', 'lub', 'and', 'or', 'true', 'false'].includes(id)) return true;
    const head = id.split('.')[0];
    if (['item', 'group'].includes(head)) return true;
    return fields.some((f) => f.path === id);
  }

  const insertToken = (s: string) => {
    const ta = taRef.current;
    const at = ta ? ta.selectionStart : draft.expr.length;
    const end = ta ? ta.selectionEnd : at;
    const expr = draft.expr.slice(0, at) + s + draft.expr.slice(end);
    setDraft({ ...draft, expr });
    requestAnimationFrame(() => {
      ta?.focus();
      ta?.setSelectionRange(at + s.length, at + s.length);
    });
  };

  const save = () => {
    if (parsed) return;
    const id = existing?.id ?? slug(draft.label, getState().doc);
    update((d) => {
      const i = d.computed.findIndex((c) => c.id === id);
      const next = { ...draft, id };
      if (i >= 0) d.computed[i] = next;
      else d.computed.push(next);
    });
    setUi({ formula: null });
    toast(existing ? 'Zapisano wzór' : `Dodano pole „${draft.label}”`);
  };

  const remove = () => {
    if (!existing) return;
    if (used > 0 && !confirm(`Pole jest użyte w ${used} ${plural(used, ['miejscu', 'miejscach', 'miejscach'])}. Usunąć mimo to?`)) return;
    update((d) => void (d.computed = d.computed.filter((c) => c.id !== existing.id)));
    setUi({ formula: null });
  };

  const suggestions = [
    ...(draft.scope ? fields.filter((f) => f.arrayPath === draft.scope).map((f) => ({ label: f.label, tok: `item.${f.path.split('.').pop()}`, cls: 'tv' })) : []),
    ...fields.filter((f) => f.isArray).map((f) => ({ label: `${f.path}[]`, tok: f.path, cls: 'tl' })),
    ...doc.computed.filter((c) => c.id !== existing?.id && (!c.scope || c.scope === draft.scope)).map((c) => ({ label: `ƒ ${c.label}`, tok: c.id, cls: 'tv' })),
    ...fields.filter((f) => !f.arrayPath && !f.isArray && (f.type === 'money' || f.type === 'number' || f.type === 'date')).map((f) => ({ label: f.label, tok: f.path, cls: 'tv' })),
  ];

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setUi({ formula: null })}>
      <div className="modal" role="dialog" aria-label="Pole wyliczane" onKeyDown={(e) => e.key === 'Escape' && setUi({ formula: null })}>
        <div className="modal-h">
          <Icon n="fx" />
          <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} aria-label="Nazwa pola" />
          <span className="ty">
            {draft.scope ? `w każdym wierszu ${draft.scope}` : 'Pole wyliczane'}
            {existing ? `, użyte w ${used} ${plural(used, ['miejscu', 'miejscach', 'miejscach'])}` : ''}
          </span>
        </div>
        <div className="modal-b">
          <div className="sec">
            <div className="sh">Wzór</div>
            <div className={`fx-wrap${parsed ? ' bad' : ''}`}>
              <pre className="fx-hl" aria-hidden="true">
                {tokensForDisplay(draft.expr).map((tk, i) => {
                  if (tk.kind === 'id') {
                    const cls = arrayPaths.has(tk.text) ? 't-ar' : computedIds.has(tk.text) ? 't-cf' : isKnown(tk.text) ? 't-id' : 't-unk';
                    return (
                      <span key={i} className={cls}>
                        {tk.text}
                      </span>
                    );
                  }
                  return (
                    <span key={i} className={`t-${tk.kind}`}>
                      {tk.text}
                    </span>
                  );
                })}
                {'​'}
              </pre>
              <textarea
                ref={taRef}
                className="fx-in"
                value={draft.expr}
                spellCheck={false}
                autoFocus
                onChange={(e) => setDraft({ ...draft, expr: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
                  else if (e.key === 'Enter') e.preventDefault();
                }}
                aria-label="Wzór"
              />
            </div>
            <div className="hint" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {parsed ? (
                <span className="hint err">{parsed}</span>
              ) : unknown.length ? (
                <span className="hint err">Nieznane pole: {unknown.map((u) => u.text).join(', ')}</span>
              ) : (
                <>
                  <span>Wynik dla „{current?.name}”:</span>
                  <b style={{ color: 'var(--ink)' }}>{result.ok ? formatByType(result.value) || '—' : '—'}</b>
                </>
              )}
              {draft.note && <span>· {draft.note}</span>}
            </div>
            <div className="suggest">
              {suggestions.map((s) => (
                <button key={s.tok + s.label} className={`tag ${s.cls}`} onClick={() => insertToken(s.tok)}>
                  {s.label}
                </button>
              ))}
            </div>
            <div className="suggest">
              {FUNCTIONS.map((f) => (
                <button key={f.name} className="tag tb" title={`${f.sig}: ${f.hint}`} onClick={() => insertToken(`${f.name}(`)}>
                  {f.name}()
                </button>
              ))}
            </div>
          </div>
          <div className="sec">
            <div className="sh">Formatowanie, krok po kroku</div>
            {draft.steps.length === 0 && <p className="hint">Bez kroków wartość pokaże się w formacie domyślnym, np. 1 234,50.</p>}
            {draft.steps.map((s, i) => (
              <div className="step" key={i}>
                <span style={{ color: 'var(--sub)', display: 'flex' }}>
                  <Icon n="grip" s />
                </span>
                <span className="nm">{STEP_LABELS[s.kind]}</span>
                <span className="desc">
                  {s.kind === 'round' || s.kind === 'number' ? (
                    <>
                      <input
                        className="fd xs"
                        type="number"
                        min={0}
                        max={6}
                        value={s.digits}
                        onChange={(e) => {
                          const steps = [...draft.steps];
                          steps[i] = { ...s, digits: Math.max(0, Math.min(6, Number(e.target.value) || 0)) };
                          setDraft({ ...draft, steps });
                        }}
                        style={{ width: 52 }}
                      />
                      {plural(s.digits, ['miejsce', 'miejsca', 'miejsc'])} po przecinku
                    </>
                  ) : s.kind === 'money' || s.kind === 'words' ? (
                    <>
                      <select
                        className="fd"
                        style={{ width: 80 }}
                        value={s.currency}
                        onChange={(e) => {
                          const steps = [...draft.steps];
                          steps[i] = { ...s, currency: e.target.value };
                          setDraft({ ...draft, steps });
                        }}
                      >
                        <option>PLN</option>
                        <option>EUR</option>
                        <option>USD</option>
                      </select>
                      {s.kind === 'words' ? 'po polsku, grosze jako ułamek' : 'zapis polski'}
                    </>
                  ) : s.kind === 'date' ? (
                    <select
                      className="fd"
                      style={{ width: 160 }}
                      value={s.style ?? 'short'}
                      onChange={(e) => {
                        const steps = [...draft.steps];
                        steps[i] = { kind: 'date', style: e.target.value as 'short' | 'long' };
                        setDraft({ ...draft, steps });
                      }}
                    >
                      <option value="short">18.12.2026</option>
                      <option value="long">18 grudnia 2026</option>
                    </select>
                  ) : (
                    describeStep(s)
                  )}
                </span>
                <span className="res" title={steps[i]}>
                  {steps[i] || '—'}
                </span>
                <span style={{ display: 'flex' }}>
                  <button
                    className="ib"
                    disabled={i === 0}
                    onClick={() => {
                      const st = [...draft.steps];
                      st.splice(i - 1, 0, st.splice(i, 1)[0]);
                      setDraft({ ...draft, steps: st });
                    }}
                    title="Wyżej"
                  >
                    <Icon n="up" s />
                  </button>
                  <button className="ib" onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, k) => k !== i) })} title="Usuń krok">
                    <Icon n="x" s />
                  </button>
                </span>
              </div>
            ))}
            <AddStep onAdd={(s) => setDraft({ ...draft, steps: [...draft.steps, s] })} />
          </div>
        </div>
        <div className="modal-f">
          {parsed ? (
            <span className="hint err">Popraw wzór, żeby zapisać</span>
          ) : okAll === doc.datasets.length ? (
            <span className="hint ok" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Icon n="check" />
              Wzór działa we wszystkich {doc.datasets.length} zestawach danych
            </span>
          ) : (
            <span className="hint err" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Icon n="warn" />
              Brak wyniku w {doc.datasets.length - okAll} z {doc.datasets.length} zestawów
            </span>
          )}
          {existing && (
            <button className="bt danger" onClick={remove} style={{ marginLeft: 'auto' }}>
              Usuń pole
            </button>
          )}
          <button className="bt" onClick={() => setUi({ formula: null })} style={existing ? undefined : { marginLeft: 'auto' }}>
            Anuluj
          </button>
          <button className="bt pri" onClick={save} disabled={!!parsed} style={{ marginLeft: 0 }}>
            Gotowe
          </button>
        </div>
      </div>
    </div>
  );
}

function AddStep({ onAdd }: { onAdd: (s: FormatStep) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button className="bt link" onClick={() => setOpen(!open)}>
        <Icon n="plus" />
        Dodaj krok
      </button>
      {open && (
        <div className="pop" style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4 }} onMouseLeave={() => setOpen(false)}>
          {NEW_STEPS.map((s) => (
            <button
              key={s.kind}
              className="mi"
              onClick={() => {
                onAdd(s);
                setOpen(false);
              }}
            >
              {STEP_LABELS[s.kind]}
              <span className="sp">{describeStep(s)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
