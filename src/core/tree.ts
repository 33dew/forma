import type { Block, FormaDocument, Inline } from './types';

export type Region = 'header' | 'headerNext' | 'body' | 'footer';

export function regionsFor(doc: FormaDocument) {
  return doc.target === 'pdf' ? REGIONS : REGIONS.filter((r) => r.id === 'body').map((r) => ({ ...r, label: doc.target === 'email' ? 'Mail' : 'Strona' }));
}

export const REGIONS: { id: Region; label: string }[] = [
  { id: 'header', label: 'Nagłówek strony' },
  { id: 'headerNext', label: 'Nagłówek, kolejne strony' },
  { id: 'body', label: 'Treść' },
  { id: 'footer', label: 'Stopka strony' },
];

export function regionList(doc: FormaDocument, r: Region): Block[] {
  return r === 'body' ? doc.body : doc.page[r];
}

export interface Located {
  block: Block;
  list: Block[];
  index: number;
  region: Region;
  ancestors: Block[];
}

export function locate(doc: FormaDocument, id: string): Located | null {
  for (const { id: region } of REGIONS) {
    const r = find(regionList(doc, region), id, region, []);
    if (r) return r;
  }
  return null;
}

function find(list: Block[], id: string, region: Region, ancestors: Block[]): Located | null {
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b.id === id) return { block: b, list, index: i, region, ancestors };
    for (const child of childLists(b)) {
      const r = find(child, id, region, [...ancestors, b]);
      if (r) return r;
    }
  }
  return null;
}

export function childLists(b: Block): Block[][] {
  const out: Block[][] = [];
  if (b.type === 'section') out.push(b.children);
  if (b.type === 'columns') out.push(...b.columns);
  if (b.condition?.alt) out.push(b.condition.alt);
  return out;
}

export function isAncestor(doc: FormaDocument, ancestorId: string, id: string): boolean {
  const l = locate(doc, id);
  return !!l?.ancestors.some((a) => a.id === ancestorId);
}

export function removeBlock(doc: FormaDocument, id: string): Block | null {
  const l = locate(doc, id);
  if (!l) return null;
  l.list.splice(l.index, 1);
  return l.block;
}

export type DropPos = 'before' | 'after' | 'inside';

export function moveBlock(doc: FormaDocument, id: string, targetId: string, pos: DropPos): boolean {
  if (id === targetId || isAncestor(doc, id, targetId)) return false;
  const b = removeBlock(doc, id);
  if (!b) return false;
  return placeBlock(doc, b, targetId, pos);
}

export function placeBlock(doc: FormaDocument, b: Block, targetId: string, pos: DropPos): boolean {
  const t = locate(doc, targetId);
  if (!t) {
    doc.body.push(b);
    return true;
  }
  if (pos === 'inside') {
    if (t.block.type === 'section') {
      t.block.children.push(b);
      return true;
    }
    if (t.block.type === 'columns') {
      t.block.columns[t.block.columns.length - 1].push(b);
      return true;
    }
    pos = 'after';
  }
  t.list.splice(pos === 'before' ? t.index : t.index + 1, 0, b);
  return true;
}

let labeler: ((x: Inline) => string) | null = null;
export function setInlineLabeler(fn: (x: Inline) => string) {
  labeler = fn;
}

export function blockLabel(b: Block): string {
  if (b.name) return b.name;
  switch (b.type) {
    case 'text': {
      const s = b.content
        .map((x) => (x.t === 'text' ? x.v : labeler ? labeler(x) : x.t === 'var' ? `{${x.path.split('.').pop()}}` : x.t === 'fx' ? `ƒ${x.id}` : ''))
        .join('')
        .trim();
      return s ? (s.length > 28 ? `${s.slice(0, 28)}…` : s) : 'Tekst';
    }
    case 'section':
      return b.repeat ? 'Karty z danych' : 'Sekcja';
    case 'columns':
      return 'Kolumny';
    case 'table':
      return 'Tabela';
    case 'logo':
      return 'Logo';
    case 'qr':
      return 'Kod QR';
    case 'divider':
      return 'Linia';
    case 'spacer':
      return 'Odstęp';
    case 'button':
      return 'Przycisk';
    case 'image':
      return 'Obraz';
    case 'nav':
      return 'Nawigacja';
  }
}

export const TYPE_LABEL: Record<Block['type'], string> = {
  text: 'Tekst',
  section: 'Sekcja',
  columns: 'Kolumny',
  table: 'Tabela',
  logo: 'Logo',
  qr: 'Kod QR',
  divider: 'Linia',
  spacer: 'Odstęp',
  button: 'Przycisk',
  image: 'Obraz',
  nav: 'Nawigacja',
};

export const TYPE_ICON: Record<Block['type'], string> = {
  text: 'text',
  section: 'box',
  columns: 'cols',
  table: 'table',
  logo: 'img',
  qr: 'qr',
  divider: 'divider',
  spacer: 'spacer',
  button: 'button',
  image: 'img',
  nav: 'alig',
};
