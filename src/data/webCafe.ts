import type { ButtonBlock, FormaDocument, ImageBlock, NavBlock } from '../core/types';
import { columns, section, t, text, uid, v } from '../core/build';
import { invoiceTemplate } from './invoice';

const svg = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;

const BEANS = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><g transform="rotate(28 100 110)"><ellipse cx="100" cy="110" rx="66" ry="92" fill="#B5471B"/><path d="M88 22c34 40 6 80 22 118s16 52 4 78" fill="none" stroke="#F2E9D8" stroke-width="7" stroke-linecap="round"/></g><g transform="rotate(-16 205 200)"><ellipse cx="205" cy="200" rx="58" ry="82" fill="#2E5B43"/><path d="M197 122c30 34 4 70 18 104s14 46 3 70" fill="none" stroke="#F2E9D8" stroke-width="6" stroke-linecap="round"/></g></svg>`,
);

const BAG = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 72"><path d="M10 10h40l6 58H4z" fill="#fff"/><path d="M10 10h40v8H10z" fill="#F2E9D8"/><ellipse cx="30" cy="42" rx="7" ry="10" transform="rotate(25 30 42)" fill="currentColor" opacity=".35"/></svg>`,
);

const PRODUCTS_WINTER = [
  { name: 'Etiopia Guji', notes: 'Jaśmin, brzoskwinia', price: 89, color: '#CBDCCC' },
  { name: 'Brazylia Santos', notes: 'Orzech, kakao', price: 64, color: '#EDCDB9' },
  { name: 'Kolumbia Huila', notes: 'Karmel, wiśnia', price: 82, color: '#DAD2E8' },
];

const PRODUCTS_SUMMER = [
  { name: 'Kenia Nyeri', notes: 'Porzeczka, grejpfrut', price: 96, color: '#F3D9B5' },
  { name: 'Etiopia Guji', notes: 'Jaśmin, brzoskwinia', price: 89, color: '#CBDCCC' },
  { name: 'Gwatemala Antigua', notes: 'Czekolada, pomarańcza', price: 78, color: '#E8C9C9' },
  { name: 'Cold brew, butelka', notes: 'Kakao, wanilia', price: 18, color: '#CFE0EA' },
];

const COMPANY = { name: 'Palarnia Ziarno sp. z o.o.', address: 'ul. Portowa 8/2, 81-350 Gdynia' };

const button = (label: string, variant: ButtonBlock['variant'], style: ButtonBlock['style']): ButtonBlock => ({
  id: uid(),
  type: 'button',
  name: label,
  label: [t(label)],
  href: '#',
  variant,
  style,
});

const image = (name: string, src: string, alt: string, width: number, style: ImageBlock['style']): ImageBlock => ({ id: uid(), type: 'image', name, src, alt, width, style });

export function webCafeTemplate(): FormaDocument {
  const base = invoiceTemplate();
  const nav: NavBlock = {
    id: uid(),
    type: 'nav',
    name: 'Nawigacja',
    title: [v('company.short')],
    links: ['Kawy', 'Dla firm', 'Szkolenia', 'Kontakt'],
    style: { padX: 72, bp: { tablet: { padX: 40 }, mobile: { padX: 20 } } },
  };
  const hero = section(
    'Baner',
    [
      columns(
        'Baner, kolumny',
        [
          [
            text('title', [v('page.title')], {
              name: 'Nagłówek',
              style: { color: '#F2E9D8', maxWidth: 660, bp: { tablet: { fontSize: 48, lineHeight: 52 }, mobile: { fontSize: 40, lineHeight: 44, maxWidth: 0 } } },
            }),
            text('body', [v('page.lead')], { name: 'Opis', style: { color: '#D9E2DB', marginTop: 24, maxWidth: 520, bp: { tablet: { fontSize: 16, lineHeight: 24 }, mobile: { fontSize: 15, lineHeight: 22, marginTop: 16 } } } }),
            section(
              'Przyciski',
              [
                button('Zamów próbki', 'solid', { background: '#F2E9D8', color: '#1F3B2D', bp: { mobile: { fullWidth: true } } }),
                button('Zobacz cennik', 'outline', { color: '#F2E9D8', bp: { mobile: { fullWidth: true } } }),
              ],
              { style: { direction: 'row', gap: 12, marginTop: 34, bp: { mobile: { direction: 'column', marginTop: 24 } } } },
            ),
          ],
          [image('Ziarna', BEANS, 'Dwa ziarna kawy', 300, { align: 'center', bp: { tablet: { width: 170 }, mobile: { hidden: true } } })],
        ],
        [3, 2],
        { style: { gap: 40, bp: { mobile: { stack: true } } } },
      ),
    ],
    { style: { background: '#1F3B2D', padding: 112, padX: 72, bp: { tablet: { padding: 56, padX: 40 }, mobile: { padding: 28, padX: 20 } } } },
  );
  const cards = section(
    'Karty kaw',
    [
      section('Zdjęcie', [image('Paczka', BAG, 'Paczka kawy', 52, { align: 'center' })], {
        bgFrom: 'product.color',
        style: { height: 170, padding: 0, bp: { tablet: { height: 130 }, mobile: { width: 86, height: 86 } } },
      }),
      section(
        'Opis kawy',
        [
          text('strong', [v('product.name')], { style: { fontSize: 16, lineHeight: 22, bp: { mobile: { fontSize: 15 } } } }),
          text('small', [v('product.notes')], { style: { fontSize: 13, lineHeight: 19 } }),
          text('strong', [v('product.price'), t(' zł / kg')], { style: { fontSize: 15, lineHeight: 22, marginTop: 6 } }),
        ],
        { style: { marginTop: 16, bp: { mobile: { marginTop: 0 } } } },
      ),
    ],
    {
      repeat: { source: 'products', itemName: 'product' },
      style: { cols: 3, gap: 20, marginTop: 24, bp: { tablet: { gap: 18 }, mobile: { cols: 1, gap: 16, direction: 'row' } } },
    },
  );
  const offer = section('Oferta', [text('h2', [t('Teraz w palarni')], { name: 'Tytuł oferty', style: { bp: { tablet: { fontSize: 28, lineHeight: 34 }, mobile: { fontSize: 22, lineHeight: 28 } } } }), cards], {
    style: { padding: 64, padX: 72, bp: { tablet: { padding: 40, padX: 40 }, mobile: { padding: 24, padX: 20 } } },
  });
  const footer = section('Stopka', [text('small', [v('company.name'), t(', '), v('company.address')], { style: { color: '#4F5664' } })], {
    style: { background: '#F2E8D8', padding: 30, padX: 72, bp: { tablet: { padding: 26, padX: 40 }, mobile: { padding: 22, padX: 20 } } },
  });
  return {
    ...base,
    id: uid('d'),
    title: 'Strona dla kawiarni',
    target: 'web',
    schema: [
      {
        key: 'page',
        label: 'Strona',
        type: 'object',
        children: [
          { key: 'title', label: 'Nagłówek', type: 'text' },
          { key: 'lead', label: 'Opis', type: 'text' },
        ],
      },
      {
        key: 'products',
        label: 'Kawy',
        type: 'array',
        children: [
          { key: 'name', label: 'Nazwa', type: 'text' },
          { key: 'notes', label: 'Nuty smakowe', type: 'text' },
          { key: 'price', label: 'Cena za kg', type: 'money' },
          { key: 'color', label: 'Kolor karty', type: 'text' },
        ],
      },
      {
        key: 'company',
        label: 'Firma',
        type: 'object',
        children: [
          { key: 'short', label: 'Nazwa krótka', type: 'text' },
          { key: 'name', label: 'Nazwa', type: 'text' },
          { key: 'address', label: 'Adres', type: 'address' },
        ],
      },
    ],
    computed: [],
    datasets: [
      {
        id: 'winter',
        name: 'Oferta zimowa',
        data: {
          page: { title: 'Kawa dla kawiarni, palona w Gdyni', lead: 'Palimy we wtorki i czwartki. Zamówienie złożone do południa wysyłamy tego samego dnia.' },
          products: PRODUCTS_WINTER,
          company: { short: 'Palarnia Ziarno', ...COMPANY },
        },
      },
      {
        id: 'summer',
        name: 'Oferta letnia, 4 kawy',
        data: {
          page: { title: 'Lato z kawą parzoną na zimno', lead: 'Cold brew w butelkach i jasne palenia do drippera. Dowozimy do kawiarni w Trójmieście w 24 godziny.' },
          products: PRODUCTS_SUMMER,
          company: { short: 'Palarnia Ziarno', ...COMPANY },
        },
      },
      {
        id: 'empty',
        name: 'Bez oferty',
        data: {
          page: { title: 'Wracamy w styczniu', lead: 'Palarnia ma przerwę świąteczną. Zamówienia złożone teraz wyślemy 7 stycznia.' },
          products: [],
          company: { short: 'Palarnia Ziarno', ...COMPANY },
        },
      },
    ],
    page: { ...base.page, header: [], headerNext: [], footer: [] },
    body: [nav, hero, offer, footer],
  };
}
