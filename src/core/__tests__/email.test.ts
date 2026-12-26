import { describe, expect, it } from 'vitest';
import { emailInvoiceTemplate } from '../../data/emailInvoice';
import { createCtx } from '../resolve';
import { compileEmail } from '../email';
import { lintEmail, sizeReports } from '../emailLint';

const doc = emailInvoiceTemplate();

describe('email', () => {
  it('compiles kontra', () => {
    const ds = doc.datasets[0];
    const c = compileEmail(doc, createCtx(doc, ds.data));
    expect(c.subject).toBe('Faktura FV/2026/12/0147, termin 1 stycznia 2027');
    expect(c.html).toContain('Dzień dobry, Anna');
    expect(c.html).toContain('<strong>9 530,88 zł</strong>');
    expect(c.html).toContain('Kawa Etiopia Guji, 24 szt.');
    expect(c.html).toContain('2 627,28 zł');
    expect(c.html).not.toContain('Termin płatności mija');
    expect(c.bytes).toBeLessThan(102 * 1024);
  });
  it('reminder when close to due date', () => {
    const ds = doc.datasets.find((d) => d.id === 'single')!;
    const c = compileEmail(doc, createCtx(doc, ds.data));
    expect(c.html).toContain('Termin płatności mija za 2 dni');
  });
  it('lints', () => {
    const ids = lintEmail(doc).map((i) => i.id.split(':')[0]);
    expect(ids).toContain('radius');
    expect(ids).toContain('bgi');
    expect(ids).toContain('dark');
    expect(ids).toContain('font');
    const vmlDoc = structuredClone(doc);
    const btn = vmlDoc.body.find((b) => b.type === 'button')!;
    if (btn.type === 'button') btn.vml = true;
    const c = compileEmail(vmlDoc, createCtx(vmlDoc, vmlDoc.datasets[0].data));
    expect(c.html).toContain('v:roundrect');
    expect(lintEmail(vmlDoc).some((i) => i.id.startsWith('radius'))).toBe(false);
  });
  it('size report', () => {
    const r = sizeReports(doc);
    expect(r[1].items).toBe(34);
    expect(r[1].perItem).toBeGreaterThan(100);
  });
});
