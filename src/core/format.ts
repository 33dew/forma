import type { FieldType, FormatStep } from './types';
import { round2 } from './expr';

const NBSP = ' ';

export function groupDigits(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function formatNumber(x: number, digits = 2): string {
  const neg = x < 0;
  const fixed = Math.abs(x).toFixed(digits);
  const [i, d] = fixed.split('.');
  return `${neg ? '−' : ''}${groupDigits(i)}${d ? `,${d}` : ''}`;
}

const CURRENCY: Record<string, string> = { PLN: 'zł', EUR: '€', USD: '$' };

export function formatMoney(x: number, currency = 'PLN'): string {
  const s = formatNumber(round2(x), 2);
  return currency === 'PLN' ? `${s}${NBSP}zł` : `${s}${NBSP}${CURRENCY[currency] ?? currency}`;
}

const MONTHS_GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

function toDate(v: unknown): Date | null {
  if (v instanceof Date) return v;
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const d = new Date(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00` : v);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDate(v: unknown, style: 'short' | 'long' = 'short'): string {
  const d = toDate(v);
  if (!d) return String(v ?? '');
  if (style === 'long') return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

const UNITS = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć'];
const TEENS = ['dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'];
const TENS = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
const HUNDREDS = ['', 'sto', 'dwieście', 'trzysta', 'czterysta', 'pięćset', 'sześćset', 'siedemset', 'osiemset', 'dziewięćset'];
const GROUPS: [string, string, string][] = [
  ['', '', ''],
  ['tysiąc', 'tysiące', 'tysięcy'],
  ['milion', 'miliony', 'milionów'],
  ['miliard', 'miliardy', 'miliardów'],
];

export function plural(n: number, forms: [string, string, string]): string {
  if (n === 1) return forms[0];
  const t = n % 100;
  const u = n % 10;
  if (u >= 2 && u <= 4 && (t < 12 || t > 14)) return forms[1];
  return forms[2];
}

function triple(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [HUNDREDS[h]];
  if (rest >= 10 && rest < 20) parts.push(TEENS[rest - 10]);
  else {
    parts.push(TENS[Math.floor(rest / 10)]);
    parts.push(UNITS[rest % 10]);
  }
  return parts.filter(Boolean).join(' ');
}

export function numberToWords(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const words: string[] = [];
  let g = 0;
  while (n > 0) {
    const chunk = n % 1000;
    if (chunk) {
      if (g === 0) words.unshift(triple(chunk));
      else if (chunk === 1) words.unshift(GROUPS[g][0]);
      else words.unshift(`${triple(chunk)} ${plural(chunk, GROUPS[g])}`);
    }
    n = Math.floor(n / 1000);
    g++;
  }
  return words.join(' ');
}

const CURRENCY_WORDS: Record<string, [string, string, string]> = {
  PLN: ['złoty', 'złote', 'złotych'],
  EUR: ['euro', 'euro', 'euro'],
  USD: ['dolar', 'dolary', 'dolarów'],
};

export function amountInWords(x: number, currency = 'PLN'): string {
  const r = round2(Math.abs(x));
  const whole = Math.floor(r);
  const cents = Math.round((r - whole) * 100);
  const forms = CURRENCY_WORDS[currency] ?? [currency, currency, currency];
  return `${numberToWords(whole)} ${plural(whole, forms)} ${String(cents).padStart(2, '0')}/100`;
}

export function formatPercent(x: unknown): string {
  const n = Number(x);
  if (isNaN(n)) return String(x ?? '');
  const pct = n <= 1 && n > 0 ? n * 100 : n;
  return `${formatNumber(pct, pct % 1 ? 1 : 0)}%`;
}

export function formatByType(v: unknown, type?: FieldType): string {
  if (v == null) return '';
  switch (type) {
    case 'money':
      return formatNumber(Number(v), 2);
    case 'number':
      return Number.isInteger(Number(v)) ? groupDigits(String(v)) : formatNumber(Number(v), 2);
    case 'percent':
      return formatPercent(v);
    case 'date':
      return formatDate(v);
    default:
      if (typeof v === 'number') return Number.isInteger(v) ? groupDigits(String(v)) : formatNumber(v, 2);
      if (Array.isArray(v)) return `${v.length}`;
      return String(v);
  }
}

export function applySteps(v: unknown, steps: FormatStep[]): unknown {
  let cur = v;
  for (const s of steps) {
    switch (s.kind) {
      case 'round': {
        const f = 10 ** s.digits;
        cur = Math.round((Number(cur) + Number.EPSILON) * f) / f;
        break;
      }
      case 'money':
        cur = formatMoney(Number(cur), s.currency);
        break;
      case 'number':
        cur = formatNumber(Number(cur), s.digits);
        break;
      case 'percent':
        cur = formatPercent(cur);
        break;
      case 'date':
        cur = formatDate(cur, s.style ?? 'short');
        break;
      case 'words':
        cur = amountInWords(typeof cur === 'number' ? cur : parseFormatted(cur), s.currency);
        break;
      case 'upper':
        cur = String(cur ?? '').toUpperCase();
        break;
    }
  }
  return cur;
}

function parseFormatted(v: unknown): number {
  return Number(String(v ?? '').replace(/[^\d,.-]/g, '').replace(/\s/g, '').replace(',', '.')) || 0;
}

export const STEP_LABELS: Record<FormatStep['kind'], string> = {
  round: 'Zaokrąglij',
  money: 'Waluta',
  number: 'Liczba',
  percent: 'Procent',
  date: 'Data',
  words: 'Słownie',
  upper: 'Wielkie litery',
};

export function describeStep(s: FormatStep): string {
  switch (s.kind) {
    case 'round':
      return `${s.digits} ${plural(s.digits, ['miejsce', 'miejsca', 'miejsc'])} po przecinku`;
    case 'money':
      return `${s.currency}, zapis polski`;
    case 'number':
      return `${s.digits} ${plural(s.digits, ['miejsce', 'miejsca', 'miejsc'])}, spacje w tysiącach`;
    case 'percent':
      return 'np. 23%';
    case 'date':
      return s.style === 'long' ? 'np. 1 stycznia 2027' : 'np. 18.12.2026';
    case 'words':
      return 'po polsku, grosze jako ułamek';
    case 'upper':
      return 'cały tekst';
  }
}
