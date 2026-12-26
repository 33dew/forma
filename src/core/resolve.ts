import type { Block, ComputedField, CondRule, Condition, FormaDocument, Inline, SchemaField, TableBlock } from './types';
import { evaluate, isEmpty, lazyScope, objectScope, parse, type Node, type Scope } from './expr';
import { applySteps, formatByType } from './format';

export interface FieldInfo {
  path: string;
  label: string;
  type: SchemaField['type'];
  depth: number;
  arrayPath?: string;
  isArray: boolean;
}

export function flattenSchema(schema: SchemaField[], prefix = '', depth = 0, arrayPath?: string, out: FieldInfo[] = []): FieldInfo[] {
  for (const f of schema) {
    const path = arrayPath ? f.key : prefix ? `${prefix}.${f.key}` : f.key;
    const full = arrayPath ? `${arrayPath}[].${f.key}` : path;
    out.push({ path: full, label: f.label, type: f.type, depth, arrayPath, isArray: f.type === 'array' });
    if (f.children) {
      if (f.type === 'array') flattenSchema(f.children, '', depth + 1, path, out);
      else flattenSchema(f.children, path, depth + 1, arrayPath, out);
    }
  }
  return out;
}

const parseCache = new Map<string, Node | Error>();

export function parseCached(src: string): Node {
  let n = parseCache.get(src);
  if (!n) {
    try {
      n = parse(src);
    } catch (e) {
      n = e as Error;
    }
    parseCache.set(src, n);
  }
  if (n instanceof Error) throw n;
  return n;
}

export function tryEval(src: string, scope: Scope): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: evaluate(parseCached(src), scope) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export interface Ctx {
  doc: FormaDocument;
  data: Record<string, unknown>;
  scope: Scope;
  aliases: Record<string, string>;
  fields: FieldInfo[];
  computed: Map<string, ComputedField>;
  page?: number;
  pages?: number;
  index?: number;
}

function clone<T>(x: T): T {
  return x == null ? x : JSON.parse(JSON.stringify(x));
}

function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj);
}

export function createCtx(doc: FormaDocument, rawData: Record<string, unknown>): Ctx {
  const data = clone(rawData) ?? {};
  const computed = new Map(doc.computed.map((c) => [c.id, c]));
  const base = objectScope(data);
  for (const c of doc.computed) {
    if (!c.scope) continue;
    const list = getPath(data, c.scope);
    if (!Array.isArray(list)) continue;
    list.forEach((item, i) => {
      if (!item || typeof item !== 'object') return;
      const s = objectScope(item as Record<string, unknown>, objectScope({ index: i + 1 }, base), 'item');
      const r = tryEval(c.expr, s);
      (item as Record<string, unknown>)[c.id] = r.ok ? r.value : null;
    });
  }
  const memo = new Map<string, unknown>();
  const busy = new Set<string>();
  const globals = doc.computed.filter((c) => !c.scope);
  const ids = new Set(globals.map((c) => c.id));
  const scope: Scope = lazyScope(
    (name) => {
      if (memo.has(name)) return memo.get(name);
      if (busy.has(name)) return null;
      busy.add(name);
      const r = tryEval(computed.get(name)!.expr, scope);
      busy.delete(name);
      const v = r.ok ? r.value : null;
      memo.set(name, v);
      return v;
    },
    (name) => ids.has(name),
    base,
  );
  return { doc, data, scope, aliases: {}, fields: flattenSchema(doc.schema), computed };
}

export function withItem(ctx: Ctx, table: Pick<TableBlock, 'itemName' | 'source'>, item: unknown, index: number): Ctx {
  const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item };
  const scope = objectScope(obj, objectScope({ index: index + 1 }, ctx.scope), table.itemName);
  return { ...ctx, scope, aliases: { ...ctx.aliases, [table.itemName]: table.source }, index };
}

export function fieldFor(ctx: Pick<Ctx, 'fields' | 'aliases'>, path: string): FieldInfo | undefined {
  const [head, ...rest] = path.split('.');
  if (ctx.aliases[head] && rest.length) {
    return ctx.fields.find((f) => f.path === `${ctx.aliases[head]}[].${rest.join('.')}`);
  }
  return ctx.fields.find((f) => f.path === path);
}

export function labelForPath(ctx: Pick<Ctx, 'fields' | 'aliases' | 'computed'>, path: string): string {
  const f = fieldFor(ctx, path);
  if (f) return f.label;
  const c = ctx.computed.get(path);
  if (c) return c.label;
  if (path.endsWith('.key')) return 'Stawka';
  return path;
}

export function evalSource(ctx: Ctx, source: string): unknown[] {
  const r = tryEval(source, ctx.scope);
  return r.ok && Array.isArray(r.value) ? r.value : [];
}

export function resolveVar(ctx: Ctx, path: string): string {
  const r = tryEval(path, ctx.scope);
  if (!r.ok) return '';
  const f = fieldFor(ctx, path);
  return formatByType(r.value, f?.type);
}

export function resolveFx(ctx: Ctx, id: string): string {
  const c = ctx.computed.get(id);
  if (!c) return '';
  const raw = ctx.scope.get(id);
  if (raw === undefined && c.scope) return '';
  const v = c.steps.length ? applySteps(raw, c.steps) : raw;
  return formatByType(v, typeof v === 'number' ? c.fmt ?? 'money' : 'text');
}

export function resolveInline(ctx: Ctx, content: Inline[]): string {
  return content
    .map((n) => {
      switch (n.t) {
        case 'text':
          return n.v;
        case 'var':
          return resolveVar(ctx, n.path);
        case 'fx':
          return resolveFx(ctx, n.id);
        case 'expr': {
          const r = tryEval(n.src, ctx.scope);
          return r.ok ? formatByType(r.value, n.fmt) : '';
        }
        case 'page':
          return String(ctx.page ?? 1);
        case 'pages':
          return String(ctx.pages ?? 1);
      }
    })
    .join('');
}

function cmpRule(ctx: Ctx, r: CondRule): boolean {
  const lv = tryEval(r.left, ctx.scope);
  const left = lv.ok ? lv.value : undefined;
  if (r.op === 'empty') return isEmpty(left);
  if (r.op === 'notEmpty') return !isEmpty(left);
  const rightRaw = r.right.trim();
  const asNum = Number(rightRaw.replace(/\s|zł/g, '').replace(',', '.'));
  const right: unknown = rightRaw !== '' && !isNaN(asNum) ? asNum : rightRaw;
  const ln = Number(left);
  switch (r.op) {
    case 'gt':
      return ln > Number(right);
    case 'gte':
      return ln >= Number(right);
    case 'lt':
      return ln < Number(right);
    case 'lte':
      return ln <= Number(right);
    case 'eq':
      return typeof right === 'number' ? ln === right : String(left ?? '') === right;
    case 'neq':
      return typeof right === 'number' ? ln !== right : String(left ?? '') !== right;
  }
}

export function evalCondition(ctx: Ctx, c: Condition | undefined): boolean {
  if (!c || !c.rules.length) return true;
  const results = c.rules.map((r) => cmpRule(ctx, r));
  return c.join === 'and' ? results.every(Boolean) : results.some(Boolean);
}

export function conditionSummary(ctx: Pick<Ctx, 'fields' | 'aliases' | 'computed'>, c: Condition): string {
  const OPS: Record<string, string> = { gt: '>', gte: '≥', lt: '<', lte: '≤', eq: '=', neq: '≠' };
  return c.rules
    .map((r) => {
      const l = labelForPath(ctx, r.left);
      if (r.op === 'empty') return `${l} puste`;
      if (r.op === 'notEmpty') return `jest ${l}`;
      return `${l} ${OPS[r.op]} ${r.right}`;
    })
    .join(c.join === 'and' ? ' i ' : ' lub ');
}

export function walk(blocks: Block[], fn: (b: Block, parent: Block[] , depth: number) => void, depth = 0) {
  for (const b of blocks) {
    fn(b, blocks, depth);
    if (b.type === 'section') walk(b.children, fn, depth + 1);
    if (b.type === 'columns') b.columns.forEach((col) => walk(col, fn, depth + 1));
    if (b.condition?.alt) walk(b.condition.alt, fn, depth + 1);
  }
}

export function fxUsage(doc: FormaDocument, id: string): number {
  let n = 0;
  const count = (c: Inline[]) => c.forEach((x) => x.t === 'fx' && x.id === id && n++);
  const all = [...doc.body, ...doc.page.header, ...doc.page.headerNext, ...doc.page.footer];
  walk(all, (b) => {
    if (b.type === 'text') count(b.content);
    if (b.type === 'logo') {
      count(b.title);
      count(b.subtitle);
    }
    if (b.type === 'table') {
      b.columns.forEach((c) => count(c.cell));
      if (b.footer) Object.values(b.footer.cells).forEach(count);
    }
    if (b.type === 'qr') {
      count(b.label);
      count(b.caption);
    }
  });
  doc.computed.forEach((c) => {
    if (new RegExp(`\\b${id}\\b`).test(c.expr) && c.id !== id) n++;
  });
  return n;
}
