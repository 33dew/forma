export type Node =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'path'; parts: (string | number)[] }
  | { k: 'un'; op: '-' | '!'; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; name: string; args: Node[] };

type Tok = { t: 'num' | 'str' | 'id' | 'op' | 'end'; v: string; pos: number };

export class ExprError extends Error {
  constructor(message: string, public pos: number) {
    super(message);
  }
}

const OPS = ['>=', '<=', '==', '!=', '&&', '||', '+', '-', '*', '/', '%', '(', ')', ',', '.', '[', ']', '>', '<', '!', '×', '÷'];

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      const m = /^[0-9]*[.,]?[0-9]+|^[0-9]+/.exec(src.slice(i))!;
      out.push({ t: 'num', v: m[0].replace(',', '.'), pos: i });
      i += m[0].length;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      let s = '';
      while (j < src.length && src[j] !== c) s += src[j++];
      if (j >= src.length) throw new ExprError('Niezamknięty tekst', i);
      out.push({ t: 'str', v: s, pos: i });
      i = j + 1;
      continue;
    }
    if (/[\p{L}_$]/u.test(c)) {
      const m = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i))!;
      const w = m[0];
      if (w === 'i' || w === 'and') out.push({ t: 'op', v: '&&', pos: i });
      else if (w === 'lub' || w === 'or') out.push({ t: 'op', v: '||', pos: i });
      else out.push({ t: 'id', v: w, pos: i });
      i += w.length;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExprError(`Nieznany znak „${c}”`, i);
    out.push({ t: 'op', v: op === '×' ? '*' : op === '÷' ? '/' : op, pos: i });
    i += op.length;
  }
  out.push({ t: 'end', v: '', pos: src.length });
  return out;
}

export function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => toks[p].t === 'op' && toks[p].v === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new ExprError(`Oczekiwano „${v}”`, toks[p].pos);
    p++;
  };
  const binary = (next: () => Node, ops: string[]) => (): Node => {
    let a = next();
    while (peek().t === 'op' && ops.includes(peek().v)) {
      const op = toks[p++].v;
      a = { k: 'bin', op, a, b: next() };
    }
    return a;
  };
  const primary = (): Node => {
    const tk = peek();
    if (tk.t === 'num') {
      p++;
      return { k: 'num', v: Number(tk.v) };
    }
    if (tk.t === 'str') {
      p++;
      return { k: 'str', v: tk.v };
    }
    if (isOp('(')) {
      p++;
      const e = orExpr();
      expect(')');
      return e;
    }
    if (tk.t === 'id') {
      p++;
      if (isOp('(')) {
        p++;
        const args: Node[] = [];
        if (!isOp(')')) {
          args.push(orExpr());
          while (isOp(',')) {
            p++;
            args.push(orExpr());
          }
        }
        expect(')');
        return { k: 'call', name: tk.v, args };
      }
      const parts: (string | number)[] = [tk.v];
      for (;;) {
        if (isOp('.')) {
          p++;
          const n = peek();
          if (n.t !== 'id') throw new ExprError('Oczekiwano nazwy pola', n.pos);
          parts.push(n.v);
          p++;
        } else if (isOp('[')) {
          p++;
          const n = peek();
          if (n.t !== 'num') throw new ExprError('Oczekiwano indeksu', n.pos);
          parts.push(Number(n.v));
          p++;
          expect(']');
        } else break;
      }
      return { k: 'path', parts };
    }
    if (tk.t === 'end') throw new ExprError('Niepełne wyrażenie', tk.pos);
    throw new ExprError(`Nieoczekiwane „${tk.v}”`, tk.pos);
  };
  const unary = (): Node => {
    if (isOp('-') || isOp('!')) {
      const op = toks[p++].v as '-' | '!';
      return { k: 'un', op, a: unary() };
    }
    return primary();
  };
  const mul = binary(unary, ['*', '/', '%']);
  const add = binary(mul, ['+', '-']);
  const cmp = binary(add, ['>', '<', '>=', '<=', '==', '!=']);
  const andExpr = binary(cmp, ['&&']);
  const orExpr = binary(andExpr, ['||']);
  const root = orExpr();
  if (peek().t !== 'end') throw new ExprError(`Nieoczekiwane „${peek().v}”`, peek().pos);
  return root;
}

export interface Scope {
  get(name: string): unknown;
  has(name: string): boolean;
}

export function objectScope(obj: Record<string, unknown>, parent?: Scope, alias?: string): Scope {
  return {
    has: (n) => n === alias || Object.prototype.hasOwnProperty.call(obj ?? {}, n) || (parent?.has(n) ?? false),
    get: (n) => {
      if (alias && n === alias) return obj;
      if (obj && Object.prototype.hasOwnProperty.call(obj, n)) return obj[n];
      return parent?.get(n);
    },
  };
}

export function lazyScope(resolve: (name: string) => unknown, has: (name: string) => boolean, parent?: Scope): Scope {
  return {
    has: (n) => has(n) || (parent?.has(n) ?? false),
    get: (n) => (has(n) ? resolve(n) : parent?.get(n)),
  };
}

export const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

const num = (x: unknown): number => {
  if (typeof x === 'number') return x;
  if (typeof x === 'string' && x.trim() !== '' && !isNaN(Number(x.replace(',', '.')))) return Number(x.replace(',', '.'));
  if (typeof x === 'boolean') return x ? 1 : 0;
  return 0;
};

const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

const itemScope = (item: unknown, parent: Scope) =>
  objectScope(item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item }, parent, 'item');

export function evaluate(node: Node, scope: Scope): unknown {
  switch (node.k) {
    case 'num':
    case 'str':
      return node.v;
    case 'path': {
      if (node.parts.length === 1 && (node.parts[0] === 'true' || node.parts[0] === 'false') && !scope.has(node.parts[0])) return node.parts[0] === 'true';
      let cur: unknown = scope.get(String(node.parts[0]));
      for (let i = 1; i < node.parts.length; i++) {
        if (cur == null) return undefined;
        const key = node.parts[i];
        if (key === 'length' && Array.isArray(cur)) cur = cur.length;
        else cur = (cur as Record<string | number, unknown>)[key];
      }
      return cur;
    }
    case 'un': {
      const a = evaluate(node.a, scope);
      return node.op === '-' ? -num(a) : !truthy(a);
    }
    case 'bin': {
      if (node.op === '&&') return truthy(evaluate(node.a, scope)) && truthy(evaluate(node.b, scope));
      if (node.op === '||') return truthy(evaluate(node.a, scope)) || truthy(evaluate(node.b, scope));
      const a = evaluate(node.a, scope);
      const b = evaluate(node.b, scope);
      switch (node.op) {
        case '+':
          return typeof a === 'string' || typeof b === 'string' ? `${a ?? ''}${b ?? ''}` : num(a) + num(b);
        case '-':
          return num(a) - num(b);
        case '*':
          return num(a) * num(b);
        case '/':
          return num(b) === 0 ? 0 : num(a) / num(b);
        case '%':
          return num(b) === 0 ? 0 : num(a) % num(b);
        case '>':
          return num(a) > num(b);
        case '<':
          return num(a) < num(b);
        case '>=':
          return num(a) >= num(b);
        case '<=':
          return num(a) <= num(b);
        case '==':
          return typeof a === 'number' || typeof b === 'number' ? num(a) === num(b) : String(a ?? '') === String(b ?? '');
        case '!=':
          return typeof a === 'number' || typeof b === 'number' ? num(a) !== num(b) : String(a ?? '') !== String(b ?? '');
      }
      throw new Error(node.op);
    }
    case 'call':
      return call(node, scope);
  }
}

function call(node: Extract<Node, { k: 'call' }>, scope: Scope): unknown {
  const [a0, a1, a2] = node.args;
  const name = node.name.toLowerCase();
  const perItem = (fn: (s: Scope, item: unknown) => unknown) => arr(evaluate(a0, scope)).map((it) => fn(itemScope(it, scope), it));
  switch (name) {
    case 'suma':
    case 'sum':
      return a1 ? perItem((s) => num(evaluate(a1, s))).reduce((x: number, y) => x + (y as number), 0) : arr(evaluate(a0, scope)).reduce((x: number, y) => x + num(y), 0);
    case 'liczba':
    case 'count':
      return a1 ? perItem((s) => truthy(evaluate(a1, s))).filter(Boolean).length : arr(evaluate(a0, scope)).length;
    case 'min':
    case 'max': {
      const vals = a1 ? (perItem((s) => num(evaluate(a1, s))) as number[]) : arr(evaluate(a0, scope)).map(num);
      if (!vals.length) return 0;
      return name === 'min' ? Math.min(...vals) : Math.max(...vals);
    }
    case 'filtr':
    case 'filter':
      return arr(evaluate(a0, scope)).filter((it) => truthy(evaluate(a1, itemScope(it, scope))));
    case 'grupuj':
    case 'groupby': {
      const groups = new Map<string, { key: unknown; items: unknown[] }>();
      for (const it of arr(evaluate(a0, scope))) {
        const key = evaluate(a1, itemScope(it, scope));
        const k = String(key);
        if (!groups.has(k)) groups.set(k, { key, items: [] });
        groups.get(k)!.items.push(it);
      }
      return [...groups.values()].sort((x, y) => num(y.key) - num(x.key));
    }
    case 'zaokr':
    case 'round': {
      const d = a1 ? num(evaluate(a1, scope)) : 0;
      const f = 10 ** d;
      return Math.round((num(evaluate(a0, scope)) + Number.EPSILON) * f) / f;
    }
    case 'abs':
      return Math.abs(num(evaluate(a0, scope)));
    case 'jesli':
    case 'jeśli':
    case 'if':
      return truthy(evaluate(a0, scope)) ? evaluate(a1, scope) : a2 ? evaluate(a2, scope) : null;
    case 'pusty':
    case 'empty':
      return isEmpty(evaluate(a0, scope));
    case 'tekst':
    case 'text':
      return String(evaluate(a0, scope) ?? '');
    case 'dni':
    case 'days': {
      const a = new Date(String(evaluate(a0, scope)));
      const b = new Date(String(evaluate(a1, scope)));
      return Math.round((b.getTime() - a.getTime()) / 86400000);
    }
  }
  throw new ExprError(`Nieznana funkcja „${node.name}”`, 0);
}

export function truthy(x: unknown): boolean {
  if (Array.isArray(x)) return x.length > 0;
  return !!x;
}

export function isEmpty(x: unknown): boolean {
  return x == null || x === '' || (Array.isArray(x) && x.length === 0);
}

export const FUNCTIONS = [
  { name: 'suma', sig: 'suma(tablica, wyrażenie)', hint: 'Suma wyrażenia dla każdego elementu' },
  { name: 'liczba', sig: 'liczba(tablica)', hint: 'Liczba elementów' },
  { name: 'grupuj', sig: 'grupuj(tablica, klucz)', hint: 'Grupy { key, items }' },
  { name: 'filtr', sig: 'filtr(tablica, warunek)', hint: 'Elementy spełniające warunek' },
  { name: 'zaokr', sig: 'zaokr(liczba, miejsca)', hint: 'Zaokrąglenie' },
  { name: 'jeśli', sig: 'jeśli(warunek, tak, nie)', hint: 'Wybór wartości' },
  { name: 'min', sig: 'min(tablica, wyrażenie)', hint: 'Najmniejsza wartość' },
  { name: 'max', sig: 'max(tablica, wyrażenie)', hint: 'Największa wartość' },
  { name: 'dni', sig: 'dni(od, do)', hint: 'Liczba dni między datami' },
];

export function identifiers(node: Node, out: string[] = []): string[] {
  if (node.k === 'path') out.push(node.parts.filter((x) => typeof x === 'string').join('.'));
  else if (node.k === 'un') identifiers(node.a, out);
  else if (node.k === 'bin') {
    identifiers(node.a, out);
    identifiers(node.b, out);
  } else if (node.k === 'call') node.args.forEach((a) => identifiers(a, out));
  return out;
}

export function tokensForDisplay(src: string): { kind: 'id' | 'fn' | 'op' | 'num' | 'str' | 'ws'; text: string }[] {
  const out: { kind: 'id' | 'fn' | 'op' | 'num' | 'str' | 'ws'; text: string }[] = [];
  const re = /(\s+)|("[^"]*"?|'[^']*'?)|([0-9]+(?:[.,][0-9]+)?)|([\p{L}_$][\p{L}\p{N}_$]*(?:\.[\p{L}_$][\p{L}\p{N}_$]*)*)|(.)/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1]) out.push({ kind: 'ws', text: m[1] });
    else if (m[2]) out.push({ kind: 'str', text: m[2] });
    else if (m[3]) out.push({ kind: 'num', text: m[3] });
    else if (m[4]) {
      const after = src.slice(re.lastIndex).trimStart();
      out.push({ kind: after.startsWith('(') ? 'fn' : 'id', text: m[4] });
    } else out.push({ kind: 'op', text: m[5] });
  }
  return out;
}
