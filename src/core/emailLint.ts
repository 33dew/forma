import type { Block, FormaDocument } from './types';
import { createCtx, walk } from './resolve';
import { compileEmail, DARK, GMAIL_LIMIT, WEB_SAFE } from './email';
import { plural } from './format';

export type FixKind = 'limit5' | 'vml' | 'dismiss' | 'lightLogo' | 'fallback' | 'preheader' | 'select';

export interface EmailIssue {
  id: string;
  severity: 'err' | 'warn';
  title: string;
  body: string;
  clients: string;
  blockId?: string;
  fix?: { kind: FixKind; label: string };
}

function lum(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

export interface SizeReport {
  dataset: string;
  bytes: number;
  items: number;
  perItem: number;
  maxItems: number | null;
}

export function sizeReports(doc: FormaDocument): SizeReport[] {
  return doc.datasets.map((d) => {
    const ctx = createCtx(doc, d.data);
    const c = compileEmail(doc, ctx);
    const arr = Object.values(d.data).find(Array.isArray) as unknown[] | undefined;
    const n = arr?.length ?? 0;
    const perItem = n ? c.parts.items / n : 0;
    const maxItems = perItem ? Math.floor((GMAIL_LIMIT - (c.bytes - c.parts.items)) / perItem) : null;
    return { dataset: d.name, bytes: c.bytes, items: n, perItem, maxItems };
  });
}

export function lintEmail(doc: FormaDocument): EmailIssue[] {
  const out: EmailIssue[] = [];
  const em = doc.email;
  const dismissed = new Set(em?.dismissed ?? []);
  const all: Block[] = [];
  walk(doc.body, (b) => all.push(b));

  const sizes = sizeReports(doc);
  const table = all.find((b) => b.type === 'table');
  const worst = [...sizes].sort((a, b) => b.bytes - a.bytes)[0];
  if (worst && worst.bytes > GMAIL_LIMIT) {
    out.push({
      id: 'size',
      severity: 'err',
      title: `Gmail utnie maila w zestawie „${worst.dataset}”`,
      body: `HTML ma ${kb(worst.bytes)}, limit to 102 KB. Każda pozycja dodaje ${(worst.perItem / 1024).toFixed(1).replace('.', ',')} KB.`,
      clients: 'Gmail web, Android, iOS',
      blockId: table?.id,
      fix: table ? { kind: 'limit5', label: 'Pokaż najwyżej 5' } : undefined,
    });
  } else if (worst?.maxItems != null && worst.maxItems < 120 && table && !(table.type === 'table' && table.limit)) {
    out.push({
      id: 'size-soon',
      severity: 'warn',
      title: `Od ${worst.maxItems} ${plural(worst.maxItems, ['pozycji', 'pozycji', 'pozycji'])} Gmail utnie maila`,
      body: `Każda pozycja dodaje ${(worst.perItem / 1024).toFixed(1).replace('.', ',')} KB. Największy zestaw, „${worst.dataset}”, ma ${kb(worst.bytes)} z 102 KB.`,
      clients: 'Gmail web, Android, iOS',
      blockId: table.id,
      fix: { kind: 'limit5', label: 'Pokaż najwyżej 5' },
    });
  }

  for (const b of all) {
    const s = b.style ?? {};
    if (b.type === 'button' && (s.radius ?? 0) > 0 && !b.vml) {
      out.push({
        id: `radius:${b.id}`,
        severity: 'err',
        title: 'Zaokrąglone rogi nie działają w Outlooku',
        body: 'Przycisk będzie prostokątny. Pozostałe klienty pokażą go poprawnie.',
        clients: 'Outlook desktop',
        blockId: b.id,
        fix: { kind: 'vml', label: 'Dodaj wersję VML' },
      });
    }
    if (s.backgroundImage && !dismissed.has(`bgi:${b.id}`)) {
      out.push({
        id: `bgi:${b.id}`,
        severity: 'warn',
        title: 'Outlook pominie obraz w tle',
        body: s.background ? 'Zostanie jednolity kolor tła. Tekst pozostanie czytelny.' : 'Bez koloru tła tekst może zniknąć. Ustaw kolor zastępczy w zakładce Styl.',
        clients: 'Outlook desktop',
        blockId: b.id,
        fix: { kind: 'dismiss', label: 'Zostaw tak' },
      });
    }
    if ((b.type === 'logo' || (b.type === 'text' && s.color)) && !s.darkColor) {
      const color = s.color ?? (b.type === 'logo' ? doc.brand.primary : doc.brand.ink);
      const ratio = contrast(color, DARK.card);
      if (ratio < 3) {
        out.push({
          id: `dark:${b.id}`,
          severity: 'warn',
          title: b.type === 'logo' ? 'Ciemne logo zniknie w dark mode' : 'Ciemny tekst zniknie w dark mode',
          body: `Kontrast z tłem spada do ${ratio.toFixed(1).replace('.', ',')} : 1.`,
          clients: 'Apple Mail, iOS Mail',
          blockId: b.id,
          fix: { kind: 'lightLogo', label: b.type === 'logo' ? 'Dodaj jasne logo' : 'Jasny kolor w dark mode' },
        });
      }
    }
    if (b.type === 'image' && !b.alt.trim()) {
      out.push({
        id: `alt:${b.id}`,
        severity: 'warn',
        title: 'Obraz bez tekstu alternatywnego',
        body: 'Gdy klient blokuje obrazy, odbiorca zobaczy pustą ramkę.',
        clients: 'Outlook, Gmail',
        blockId: b.id,
        fix: { kind: 'select', label: 'Uzupełnij' },
      });
    }
    if (b.type === 'qr') {
      out.push({ id: `qr:${b.id}`, severity: 'warn', title: 'Kod QR działa tylko w PDF-ie', body: 'W mailu ten blok zostanie pominięty.', clients: 'Wszystkie', blockId: b.id, fix: { kind: 'select', label: 'Pokaż' } });
    }
    if (b.type === 'table' && b.columns.length > 3) {
      out.push({
        id: `cols:${b.id}`,
        severity: 'warn',
        title: `Tabela ma ${b.columns.length} kolumn`,
        body: 'Na telefonie zrobi się ciasno. W mailu lepiej sprawdzają się 2–3 kolumny.',
        clients: 'iOS Mail, Gmail Android',
        blockId: b.id,
        fix: { kind: 'select', label: 'Pokaż' },
      });
    }
  }

  if (!WEB_SAFE.includes(doc.brand.font)) {
    out.push({
      id: 'font',
      severity: 'warn',
      title: `Font marki zamieni się w ${em?.fallbackFont ?? 'Arial'}`,
      body: `${doc.brand.font} zobaczą tylko odbiorcy w Apple Mail i iOS Mail.`,
      clients: 'Gmail, Outlook',
      fix: { kind: 'fallback', label: 'Zmień zastępczy' },
    });
  }
  if (em) {
    const subj = em.subject.map((n) => (n.t === 'text' ? n.v : 'x')).join('').trim();
    if (!subj) out.push({ id: 'subject', severity: 'err', title: 'Brak tematu', body: 'Mail bez tematu częściej trafia do spamu.', clients: 'Wszystkie' });
    const pre = em.preheader.map((n) => (n.t === 'text' ? n.v : 'x')).join('').trim();
    if (!pre)
      out.push({
        id: 'preheader',
        severity: 'warn',
        title: 'Brak tekstu podglądu',
        body: 'Klient pokaże w skrzynce pierwsze słowa maila, zwykle nazwę firmy.',
        clients: 'Gmail, Apple Mail, iOS',
        fix: { kind: 'preheader', label: 'Uzupełnij' },
      });
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'err' ? -1 : 1));
}
