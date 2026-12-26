import type { Block, ColumnsBlock, FieldType, Inline, SectionBlock, TableBlock, TableColumn, TextBlock, TextVariant } from './types';

let counter = 0;
export const uid = (p = 'b') => `${p}${Date.now().toString(36).slice(-4)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const t = (v: string): Inline => ({ t: 'text', v });
export const v = (path: string): Inline => ({ t: 'var', path });
export const fx = (id: string): Inline => ({ t: 'fx', id });
export const ex = (src: string, label: string, fmt?: FieldType): Inline => ({ t: 'expr', src, label, fmt });

export const text = (variant: TextVariant, content: Inline[], extra: Partial<TextBlock> = {}): TextBlock => ({
  id: uid(),
  type: 'text',
  variant,
  content,
  ...extra,
});

export const section = (name: string, children: Block[], extra: Partial<SectionBlock> = {}): SectionBlock => ({
  id: uid(),
  type: 'section',
  name,
  children,
  ...extra,
});

export const columns = (name: string, cols: Block[][], widths?: number[], extra: Partial<ColumnsBlock> = {}): ColumnsBlock => ({
  id: uid(),
  type: 'columns',
  name,
  widths: widths ?? cols.map(() => 1),
  columns: cols,
  ...extra,
});

export const col = (header: string, cell: Inline[], align: TableColumn['align'] = 'left', width = 1): TableColumn => ({
  id: uid('c'),
  header,
  cell,
  align,
  width,
});

export const table = (name: string, source: string, itemName: string, cols: TableColumn[], extra: Partial<TableBlock> = {}): TableBlock => ({
  id: uid(),
  type: 'table',
  name,
  source,
  itemName,
  columns: cols,
  repeatHeader: true,
  noSplitRow: true,
  minRows: 3,
  whenEmpty: 'hide',
  rowLine: true,
  ...extra,
});

export function cloneBlock<T extends Block>(b: T): T {
  const c = JSON.parse(JSON.stringify(b)) as T;
  const reid = (x: Block) => {
    x.id = uid();
    if (x.type === 'section') x.children.forEach(reid);
    if (x.type === 'columns') x.columns.forEach((cl) => cl.forEach(reid));
    if (x.type === 'table') x.columns.forEach((cl) => (cl.id = uid('c')));
    x.condition?.alt?.forEach(reid);
  };
  reid(c);
  return c;
}
