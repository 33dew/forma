import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { copyEmailHtml, copyWebHtml, downloadEmailHtml, downloadWebHtml, exportHtml, exportJson, importJson, printPdf } from './actions';
import { locate, blockLabel } from '../core/tree';
import { replaceDoc, redo, select, setUi, switchTarget, templateFor, toast, undo, update, useStore, type Mode } from './store';

function Menu({ button, children, align = 'left' }: { button: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest('.pop') && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const toggle = () => {
    const r = (ref.current!.firstElementChild ?? ref.current!).getBoundingClientRect();
    setPos({ x: align === 'right' ? window.innerWidth - r.right : r.left, y: r.bottom + 8 });
    setOpen(!open);
  };
  return (
    <div ref={ref} style={{ display: 'contents' }}>
      {button(open, toggle)}
      {open && (
        <div className="pop" style={{ top: pos.y, ...(align === 'right' ? { right: pos.x } : { left: pos.x }) }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const dataset = doc.datasets.find((d) => d.id === ui.datasetId) ?? doc.datasets[0];

  const setMode = (mode: Mode) => setUi({ mode });

  return (
    <>
      <div className="top-l isl bar">
        <button className="ib" title="Panel warstw (⌘\)" onClick={() => setUi({ left: !ui.left })}>
          <Icon n="panl" />
        </button>
        <input className="doc-title" value={doc.title} onChange={(e) => update((d) => void (d.title = e.target.value), 'title')} aria-label="Nazwa szablonu" />
        <Menu
          button={(_, toggle) => (
            <button className="ib" onClick={toggle} title="Szablon">
              <Icon n="chev" />
            </button>
          )}
        >
          {(close) => (
            <>
              <button className="mi" onClick={() => (close(), importJson())}>
                <Icon n="upload" />
                Wczytaj szablon JSON
              </button>
              <button className="mi" onClick={() => (close(), exportJson())}>
                <Icon n="download" />
                Eksportuj szablon JSON
              </button>
              <div className="msep" />
              <button
                className="mi"
                onClick={() => {
                  close();
                  if (confirm('Przywrócić przykładowy szablon? Bieżące zmiany zostaną zastąpione (można cofnąć ⌘Z).')) {
                    replaceDoc(templateFor(doc.target));
                    toast('Przywrócono przykładowy szablon');
                  }
                }}
              >
                <Icon n="reset" />
                {doc.target === 'email' ? 'Przywróć przykładowy mail' : doc.target === 'web' ? 'Przywróć przykładową stronę' : 'Przywróć przykładową fakturę'}
              </button>
            </>
          )}
        </Menu>
        <span className="saved">{ui.saved ? 'Zapisano' : 'Zapisywanie…'}</span>
      </div>

      <div className="top-c isl bar">
        <div className="seg">
          <button className={doc.target === 'web' ? 'sel' : ''} onClick={() => switchTarget('web')}>
            <Icon n="globe" s />
            Web
          </button>
          <button className={doc.target === 'email' ? 'sel' : ''} onClick={() => switchTarget('email')}>
            <Icon n="mail" s />
            Email
          </button>
          <button className={doc.target === 'pdf' ? 'sel' : ''} onClick={() => switchTarget('pdf')}>
            <Icon n="page" s />
            PDF
          </button>
        </div>
        <span className="vr" />
        <div className="seg">
          {(['edit', 'preview', 'split'] as Mode[]).map((m) => (
            <button key={m} className={ui.mode === m ? 'sel' : ''} onClick={() => setMode(m)}>
              {m === 'edit' ? 'Edycja' : m === 'preview' ? 'Podgląd' : 'Split'}
            </button>
          ))}
        </div>
      </div>

      <div className="top-r isl bar">
        <button className="bt" onClick={() => setUi({ vals: !ui.vals })} role="switch" aria-checked={ui.vals} title="Pokaż prawdziwe wartości (V)">
          <span className={`sw${ui.vals ? ' y' : ''}`} />
          Wartości
        </button>
        <Menu
          align="right"
          button={(_, toggle) => (
            <button className="bt" onClick={toggle} title="Zestaw danych">
              <Icon n="data" />
              <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{dataset?.name}</span>
              <Icon n="chev" s />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="mh">Zestawy danych</div>
              {doc.datasets.map((d) => (
                <button
                  key={d.id}
                  className={`mi${d.id === dataset?.id ? ' sel' : ''}`}
                  onClick={() => {
                    setUi({ datasetId: d.id });
                    close();
                  }}
                >
                  <Icon n={d.id === dataset?.id ? 'check' : 'data'} />
                  {d.name}
                </button>
              ))}
              <div className="msep" />
              <button className="mi" onClick={() => (close(), setUi({ datasetEditor: dataset?.id ?? null }))}>
                <Icon n="text" />
                Edytuj dane (JSON)
              </button>
              <button className="mi" onClick={() => (close(), setUi({ datasetEditor: '__new' }))}>
                <Icon n="plus" />
                Nowy zestaw
              </button>
            </>
          )}
        </Menu>
        <span className="vr" />
        <button className="ib" onClick={undo} disabled={!canUndo} title="Cofnij (⌘Z)">
          <Icon n="undo" />
        </button>
        <button className="ib" onClick={redo} disabled={!canRedo} title="Ponów (⇧⌘Z)">
          <Icon n="redo" />
        </button>
        <button className="ib" onClick={() => setUi({ theme: ui.theme === 'dark' ? 'light' : 'dark' })} title="Motyw jasny lub ciemny">
          <Icon n="theme" />
        </button>
        <button className="ib" onClick={() => setUi({ right: !ui.right })} title="Inspektor">
          <Icon n="panr" />
        </button>
        <Menu
          align="right"
          button={(_, toggle) => (
            <button className="bt pri" onClick={toggle}>
              Publikuj
            </button>
          )}
        >
          {(close) => (
            <>
              {doc.target === 'web' ? (
                <>
                  <button className="mi" onClick={() => (close(), downloadWebHtml())}>
                    <Icon n="download" />
                    Pobierz stronę HTML
                    <span className="sp">⌘P</span>
                  </button>
                  <button className="mi" onClick={() => (close(), copyWebHtml())}>
                    <Icon n="text" />
                    Kopiuj HTML strony
                  </button>
                </>
              ) : doc.target === 'email' ? (
                <>
                  <button className="mi" onClick={() => (close(), copyEmailHtml())}>
                    <Icon n="text" />
                    Kopiuj HTML maila
                  </button>
                  <button className="mi" onClick={() => (close(), downloadEmailHtml())}>
                    <Icon n="download" />
                    Pobierz HTML maila
                    <span className="sp">⌘P</span>
                  </button>
                </>
              ) : (
                <>
              <button className="mi" onClick={() => (close(), printPdf())}>
                <Icon n="printer" />
                Pobierz PDF
                <span className="sp">⌘P</span>
              </button>
              <button
                className="mi"
                onClick={() => {
                  close();
                  setUi({ printing: true });
                  setTimeout(() => {
                    exportHtml();
                    setUi({ printing: false });
                  }, 120);
                }}
              >
                <Icon n="file" />
                Eksportuj HTML stron
              </button>
                </>
              )}
              <button className="mi" onClick={() => (close(), exportJson())}>
                <Icon n="download" />
                Eksportuj szablon JSON
              </button>
            </>
          )}
        </Menu>
      </div>
    </>
  );
}

export function Breadcrumbs() {
  const doc = useStore((s) => s.doc);
  const selectedId = useStore((s) => s.selectedId);
  const l = selectedId ? locate(doc, selectedId) : null;
  const region = l ? { header: 'Nagłówek', headerNext: 'Nagłówek, kolejne', body: 'Treść', footer: 'Stopka' }[l.region] : null;
  return (
    <div className="bot-l isl bar" style={{ paddingRight: 10 }}>
      <button className="bt" onClick={() => select(null)}>
        {doc.target === 'email' ? 'Mail' : doc.target === 'web' ? 'Strona' : 'Dokument'}
      </button>
      {l && (
        <>
          {doc.target === 'pdf' && (
            <>
              <Icon n="right" s />
              <span className="bt" style={{ color: 'var(--mut)' }}>
                {region}
              </span>
            </>
          )}
          {l.ancestors.map((a) => (
            <span key={a.id} style={{ display: 'contents' }}>
              <Icon n="right" s />
              <button className="bt" style={{ color: 'var(--mut)' }} onClick={() => select(a.id)}>
                {blockLabel(a)}
              </button>
            </span>
          ))}
          <Icon n="right" s />
          <span className="bt" style={{ fontWeight: 600 }}>
            {blockLabel(l.block)}
          </span>
        </>
      )}
    </div>
  );
}

export function ZoomBar() {
  const zoom = useStore((s) => s.ui.zoom);
  const set = (z: number) => setUi({ zoom: Math.round(Math.max(0.3, Math.min(2, z)) * 100) / 100 });
  return (
    <div className="bot-r isl bar">
      <button className="bt" onClick={() => setUi({ palette: { mode: 'cmdk' } })}>
        Szukaj i wstaw <span className="kbd">⌘K</span>
      </button>
      <span className="vr" />
      <button className="ib" onClick={() => set(zoom - 0.1)} title="Pomniejsz (⌘−)">
        <Icon n="minus" />
      </button>
      <button className="bt" style={{ minWidth: 48, justifyContent: 'center' }} onClick={() => set(1)} title="100%">
        {Math.round(zoom * 100)}%
      </button>
      <button className="ib" onClick={() => set(zoom + 0.1)} title="Powiększ (⌘+)">
        <Icon n="plus" />
      </button>
    </div>
  );
}
