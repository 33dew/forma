import { useEffect, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useCtx } from './Canvas';
import { LeftPanel } from './LeftPanel';
import { Inspector } from './Inspector';
import { Breadcrumbs, TopBar, ZoomBar } from './TopBar';
import { Palette } from './Palette';
import { FormulaEditor } from './FormulaEditor';
import { DatasetEditor } from './DatasetEditor';
import { PdfDocument } from '../render/Pdf';
import { locate } from '../core/tree';
import { printPdf } from './actions';
import { deleteBlock, duplicateBlock, getState, redo, select, setUi, shift, startEditing, undo, useStore } from './store';

function PrintRoot() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const options = useMemo(() => ({ mode: 'view' as const, vals: true }), []);
  useLayoutEffect(() => {
    const done = () => setUi({ printing: false });
    const t = setTimeout(() => {
      window.addEventListener('afterprint', done, { once: true });
      document.fonts.ready.then(() => window.print());
    }, 60);
    return () => clearTimeout(t);
  }, []);
  return createPortal(
    <div className="print-root">
      <PdfDocument doc={doc} ctx={ctx} options={options} paginate />
    </div>,
    document.body,
  );
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
}

export function App() {
  const ui = useStore((s) => s.ui);

  useEffect(() => {
    document.documentElement.dataset.theme = ui.theme;
  }, [ui.theme]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const st = getState();
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setUi({ palette: st.ui.palette ? null : { mode: 'cmdk' } });
        return;
      }
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        printPdf();
        return;
      }
      if (mod && e.key === '\\') {
        e.preventDefault();
        const open = st.ui.left || st.ui.right;
        setUi({ left: !open, right: !open });
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setUi({ zoom: Math.min(2, Math.round((st.ui.zoom + 0.1) * 100) / 100) });
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setUi({ zoom: Math.max(0.3, Math.round((st.ui.zoom - 0.1) * 100) / 100) });
        return;
      }
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        setUi({ mode: st.ui.mode === 'preview' ? 'edit' : 'preview' });
        return;
      }
      if (isTyping(e) || st.ui.palette || st.ui.formula || st.ui.datasetEditor) return;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key.toLowerCase() === 'v' && !mod && !e.altKey) {
        setUi({ vals: !st.ui.vals });
        return;
      }
      const sel = st.selectedId;
      if (!sel) {
        if (e.key === '/' && !mod) {
          e.preventDefault();
          setUi({ palette: { mode: 'cmdk' } });
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateBlock(sel);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        deleteBlock(sel);
        return;
      }
      if (e.key === 'Escape') {
        const l = locate(st.doc, sel);
        select(l?.ancestors[l.ancestors.length - 1]?.id ?? null);
        return;
      }
      if (e.key === 'Enter') {
        const l = locate(st.doc, sel);
        if (l?.block.type === 'text') {
          e.preventDefault();
          startEditing(sel);
        }
        return;
      }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        shift(sel, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const l = locate(st.doc, sel);
        if (!l) return;
        const next = l.list[l.index + (e.key === 'ArrowUp' ? -1 : 1)];
        if (next) {
          e.preventDefault();
          select(next.id);
        }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className="app" data-theme={ui.theme}>
      <Canvas />
      <TopBar />
      {ui.left && (ui.mode === 'edit' || (ui.mode === 'split' && ui.target !== 'email')) && <LeftPanel />}
      {ui.right && ui.mode === 'edit' && <Inspector />}
      {(ui.mode === 'edit' || (ui.mode === 'split' && ui.target !== 'email')) && <Breadcrumbs />}
      <ZoomBar />
      {ui.palette && <Palette />}
      {ui.formula && <FormulaEditor />}
      {ui.datasetEditor && <DatasetEditor />}
      {ui.drag && (
        <div className="drag-hint" style={{ left: ui.drag.x + 18, top: ui.drag.y + 22 }}>
          <b>Wstaw w tekst</b>
          <span>
            <span className="kbd">⌥</span> zamień całość
          </span>
          <span>
            <span className="kbd">⇧</span> dodaj etykietę
          </span>
        </div>
      )}
      {ui.toast && <div className="toast">{ui.toast}</div>}
      {ui.printing && <PrintRoot />}
    </div>
  );
}
