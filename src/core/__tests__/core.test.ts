import { describe, expect, it } from 'vitest';
import { invoiceTemplate } from '../../data/invoice';
import { createCtx, evalCondition, evalSource, resolveFx, resolveInline, withItem } from '../resolve';
import { amountInWords, formatMoney, numberToWords } from '../format';
import { evaluate, objectScope, parse } from '../expr';

const doc = invoiceTemplate();
const ds = (id: string) => doc.datasets.find((d) => d.id === id)!.data;

describe('format', () => {
  it('słownie', () => {
    expect(amountInWords(9530.88)).toBe('dziewięć tysięcy pięćset trzydzieści złotych 88/100');
    expect(amountInWords(27045.6)).toBe('dwadzieścia siedem tysięcy czterdzieści pięć złotych 60/100');
    expect(amountInWords(1)).toBe('jeden złoty 00/100');
    expect(amountInWords(22.5)).toBe('dwadzieścia dwa złote 50/100');
    expect(amountInWords(1000)).toBe('tysiąc złotych 00/100');
    expect(numberToWords(2_312_014)).toBe('dwa miliony trzysta dwanaście tysięcy czternaście');
  });
  it('waluta', () => {
    expect(formatMoney(9530.88)).toBe('9 530,88 zł');
  });
});

describe('expr', () => {
  it('evaluates', () => {
    const s = objectScope({ a: 2, items: [{ x: 1 }, { x: 4 }] });
    expect(evaluate(parse('a × (1 + 3)'), s)).toBe(8);
    expect(evaluate(parse('suma(items, x * 2)'), s)).toBe(10);
    expect(evaluate(parse('suma(items, item.x)'), s)).toBe(5);
    expect(evaluate(parse('a > 1 i a < 3'), s)).toBe(true);
    expect(evaluate(parse('liczba(items)'), s)).toBe(2);
  });
});

describe('invoice', () => {
  it('kontra totals', () => {
    const ctx = createCtx(doc, ds('kontra'));
    expect(resolveFx(ctx, 'toPay')).toBe('9 530,88 zł');
    expect(resolveFx(ctx, 'toPayWords')).toBe('dziewięć tysięcy pięćset trzydzieści złotych 88/100');
    expect(ctx.scope.get('sumVat')).toBeCloseTo(1582.88, 2);
  });
  it('big totals', () => {
    const ctx = createCtx(doc, ds('big'));
    expect(ctx.scope.get('sumNet')).toBeCloseTo(22243.1, 2);
    expect(ctx.scope.get('toPay')).toBeCloseTo(27045.6, 2);
    const groups = evalSource(ctx, 'grupuj(items, item.vat)');
    expect(groups.length).toBe(3);
    const g = withItem(ctx, { itemName: 'group', source: 'x' }, groups[0], 0);
    expect(resolveInline(g, [{ t: 'expr', src: 'group.key', label: '', fmt: 'percent' }])).toBe('23%');
  });
  it('private', () => {
    const ctx = createCtx(doc, ds('private'));
    expect(ctx.scope.get('toPay')).toBeCloseTo(318, 2);
    expect(evalCondition(ctx, { join: 'and', rules: [{ left: 'client.nip', op: 'notEmpty', right: '' }], otherwise: 'hide' })).toBe(false);
  });
  it('item row', () => {
    const ctx = createCtx(doc, ds('kontra'));
    const items = evalSource(ctx, 'items');
    const row = withItem(ctx, { itemName: 'item', source: 'items' }, items[0], 0);
    expect(resolveInline(row, [{ t: 'var', path: 'index' }, { t: 'text', v: ' ' }, { t: 'fx', id: 'gross' }])).toBe('1 2 627,28');
    expect(resolveInline(row, [{ t: 'var', path: 'item.vat' }])).toBe('23%');
  });
});
