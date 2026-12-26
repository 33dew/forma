import { useSyncExternalStore } from 'react';
import type { Block, FormaDocument, Target } from '../core/types';
import { invoiceTemplate } from '../data/invoice';
import { emailInvoiceTemplate } from '../data/emailInvoice';
import { webCafeTemplate } from '../data/webCafe';
import type { Bp } from '../core/web';
import { cloneBlock } from '../core/build';
import { locate, moveBlock, placeBlock, removeBlock, type DropPos } from '../core/tree';

export type Mode = 'edit' | 'preview' | 'split';
export type LeftTab = 'layers' | 'data' | 'brand';
export type InspectorTab = 'content' | 'style' | 'data' | 'cond' | 'compat';
export type MailClient = 'gmail' | 'outlook' | 'apple' | 'ios';

export type PaletteState =
  | { mode: 'cmdk' }
  | { mode: 'slash'; x: number; y: number; blockId: string; query: string }
  | { mode: 'vars'; x: number; y: number; blockId: string; query: string };

export interface UiState {
  mode: Mode;
  vals: boolean;
  theme: 'light' | 'dark';
  datasetId: string;
  zoom: number;
  leftTab: LeftTab;
  inspectorTab: InspectorTab;
  left: boolean;
  right: boolean;
  palette: PaletteState | null;
  formula: { id: string | null; scope?: string } | null;
  datasetEditor: string | null;
  drag: { label: string; x: number; y: number } | null;
  editingId: string | null;
  saved: boolean;
  printing: boolean;
  toast: string | null;
  target: Target;
  client: MailClient;
  mailDark: boolean;
  mailSettings: boolean;
  bp: Bp;
}

export interface State {
  doc: FormaDocument;
  selectedId: string | null;
  ui: UiState;
  past: FormaDocument[];
  future: FormaDocument[];
  lastKey: string | null;
  lastAt: number;
}

const UI_STORAGE = 'forma.ui.v1';
const storageKey = (t: Target) => (t === 'pdf' ? 'forma.doc.v1' : `forma.doc.${t}.v1`);

export function templateFor(t: Target): FormaDocument {
  return t === 'email' ? emailInvoiceTemplate() : t === 'web' ? webCafeTemplate() : invoiceTemplate();
}

function loadDoc(t: Target): FormaDocument {
  try {
    const raw = localStorage.getItem(storageKey(t));
    if (raw) {
      const d = JSON.parse(raw) as FormaDocument;
      if (d && d.body && d.page && d.schema && (d.target ?? 'pdf') === t) return d;
    }
  } catch {
  }
  return templateFor(t);
}

function savedTarget(): Target {
  try {
    const t = JSON.parse(localStorage.getItem(UI_STORAGE) ?? '{}').target;
    return t === 'email' || t === 'web' ? t : 'pdf';
  } catch {
    return 'pdf';
  }
}

function loadUi(doc: FormaDocument): UiState {
  let saved: Partial<UiState> = {};
  try {
    saved = JSON.parse(localStorage.getItem(UI_STORAGE) ?? '{}');
  } catch {
  }
  const prefersDark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    mode: 'edit',
    vals: saved.vals ?? false,
    theme: saved.theme ?? (prefersDark ? 'dark' : 'light'),
    datasetId: doc.datasets.some((d) => d.id === saved.datasetId) ? saved.datasetId! : doc.datasets[0]?.id ?? '',
    zoom: saved.zoom ?? 0.84,
    leftTab: saved.leftTab ?? 'layers',
    inspectorTab: 'content',
    left: saved.left ?? true,
    right: saved.right ?? true,
    palette: null,
    formula: null,
    datasetEditor: null,
    drag: null,
    editingId: null,
    saved: true,
    printing: false,
    toast: null,
    target: doc.target,
    client: saved.client ?? 'outlook',
    mailDark: saved.mailDark ?? false,
    mailSettings: false,
    bp: saved.bp ?? 'desktop',
  };
}

const initialDoc = loadDoc(savedTarget());
let state: State = {
  doc: initialDoc,
  selectedId: null,
  ui: loadUi(initialDoc),
  past: [],
  future: [],
  lastKey: null,
  lastAt: 0,
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getState() {
  return state;
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  emit();
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(storageKey(state.doc.target), JSON.stringify(state.doc));
  } catch {
  }
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveNow();
    setUi({ saved: true });
  }, 500);
}

export function switchTarget(t: Target) {
  if (t === state.doc.target) return;
  saveNow();
  const doc = loadDoc(t);
  const ds = doc.datasets.some((d) => d.id === state.ui.datasetId) ? state.ui.datasetId : doc.datasets[0]?.id ?? '';
  state = { ...state, doc, past: [], future: [], selectedId: null, lastKey: null, ui: { ...state.ui, target: t, datasetId: ds, editingId: null, inspectorTab: 'content', saved: true, mailSettings: false } };
  emit();
  persistUi();
}

function persistUi() {
  try {
    const { vals, theme, datasetId, zoom, leftTab, left, right, target, client, mailDark, bp } = state.ui;
    localStorage.setItem(UI_STORAGE, JSON.stringify({ vals, theme, datasetId, zoom, leftTab, left, right, target, client, mailDark, bp }));
  } catch {
  }
}

export function setUi(patch: Partial<UiState>) {
  state = { ...state, ui: { ...state.ui, ...patch } };
  emit();
  persistUi();
}

export function update(mut: (d: FormaDocument) => void, key?: string) {
  const now = Date.now();
  const coalesce = key != null && key === state.lastKey && now - state.lastAt < 1200;
  const draft = structuredClone(state.doc);
  mut(draft);
  set({
    doc: draft,
    past: coalesce ? state.past : [...state.past.slice(-99), state.doc],
    future: [],
    lastKey: key ?? null,
    lastAt: now,
    ui: { ...state.ui, saved: false },
  });
  scheduleSave();
}

export function undo() {
  const prev = state.past[state.past.length - 1];
  if (!prev) return;
  set({ doc: prev, past: state.past.slice(0, -1), future: [state.doc, ...state.future], lastKey: null });
  fixSelection();
  scheduleSave();
}

export function redo() {
  const next = state.future[0];
  if (!next) return;
  set({ doc: next, future: state.future.slice(1), past: [...state.past, state.doc], lastKey: null });
  fixSelection();
  scheduleSave();
}

function fixSelection() {
  if (state.selectedId && !locate(state.doc, state.selectedId)) set({ selectedId: null });
}

export function select(id: string | null) {
  if (state.selectedId === id) return;
  set({ selectedId: id, ui: { ...state.ui, editingId: state.ui.editingId === id ? id : null } });
}

export function startEditing(id: string | null) {
  set({ selectedId: id ?? state.selectedId, ui: { ...state.ui, editingId: id } });
}

export function updateBlock<T extends Block>(id: string, mut: (b: T) => void, key?: string) {
  update((d) => {
    const l = locate(d, id);
    if (l) mut(l.block as T);
  }, key);
}

export function deleteBlock(id: string) {
  const l = locate(state.doc, id);
  if (!l) return;
  const sibling = l.list[l.index + 1] ?? l.list[l.index - 1] ?? l.ancestors[l.ancestors.length - 1];
  update((d) => {
    removeBlock(d, id);
  });
  set({ selectedId: sibling?.id ?? null, ui: { ...state.ui, editingId: null } });
}

export function duplicateBlock(id: string) {
  const l = locate(state.doc, id);
  if (!l) return;
  const copy = cloneBlock(l.block);
  update((d) => {
    placeBlock(d, copy, id, 'after');
  });
  select(copy.id);
}

export function insertBlock(b: Block, targetId: string | null, pos: DropPos = 'after') {
  update((d) => {
    if (!targetId) d.body.push(b);
    else placeBlock(d, b, targetId, pos);
  });
  set({ selectedId: b.id });
}

export function move(id: string, targetId: string, pos: DropPos) {
  update((d) => {
    moveBlock(d, id, targetId, pos);
  });
}

export function shift(id: string, dir: -1 | 1) {
  const l = locate(state.doc, id);
  if (!l) return;
  const j = l.index + dir;
  if (j < 0 || j >= l.list.length) return;
  update((d) => {
    const ll = locate(d, id)!;
    const [b] = ll.list.splice(ll.index, 1);
    ll.list.splice(j, 0, b);
  });
}

export function replaceDoc(doc: FormaDocument) {
  if ((doc.target ?? 'pdf') !== state.doc.target) {
    saveNow();
    set({ doc, past: [], future: [], selectedId: null });
    setUi({ datasetId: doc.datasets[0]?.id ?? '', target: doc.target });
    scheduleSave();
    return;
  }
  set({ doc, past: [...state.past, state.doc], future: [], selectedId: null });
  setUi({ datasetId: doc.datasets[0]?.id ?? '' });
  scheduleSave();
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  clearTimeout(toastTimer);
  setUi({ toast: msg });
  toastTimer = setTimeout(() => setUi({ toast: null }), 2600);
}

export function activeDataset(s: State = state) {
  return s.doc.datasets.find((d) => d.id === s.ui.datasetId) ?? s.doc.datasets[0];
}
