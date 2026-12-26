import type { FormaDocument } from '../core/types';
import { col, columns, ex, fx, section, t, table, text, uid, v } from '../core/build';

type Row = [string, number, string, number, number];

const item = ([name, qty, unit, price, vat]: Row) => ({ name, qty, unit, price, vat });

const SMALL: Row[] = [
  ['Kawa Etiopia Guji', 24, 'szt.', 89, 23],
  ['Kawa Brazylia Santos', 40, 'szt.', 64, 23],
  ['Sok jabłkowy tłoczony', 60, 'szt.', 7.2, 5],
  ['Książka „Espresso od podstaw”', 10, 'szt.', 48, 5],
  ['Catering podczas szkolenia', 12, 'os.', 45, 8],
  ['Szkolenie baristyczne, 1 dzień', 1, 'usł.', 1800, 23],
];

const BIG: Row[] = [
  ['Kawa Etiopia Guji, ziarno 1 kg', 24, 'szt.', 89, 23],
  ['Kawa Brazylia Santos, ziarno 1 kg', 40, 'szt.', 64, 23],
  ['Kawa Kolumbia Huila, ziarno 1 kg', 12, 'szt.', 82, 23],
  ['Kawa Kenia Nyeri, ziarno 250 g', 20, 'szt.', 36, 23],
  ['Kawa bezkofeinowa Meksyk, 1 kg', 6, 'szt.', 94, 23],
  ['Espresso Portowe, ziarno 1 kg', 30, 'szt.', 71, 23],
  ['Espresso Portowe, mielona 250 g', 24, 'szt.', 22, 23],
  ['Herbata Sencha, liść 100 g', 10, 'szt.', 19, 23],
  ['Herbata Assam, liść 100 g', 10, 'szt.', 17, 23],
  ['Sok jabłkowy tłoczony 100%, 1 l', 60, 'szt.', 7.2, 5],
  ['Sok gruszkowy tłoczony 100%, 1 l', 48, 'szt.', 7.9, 5],
  ['Książka „Espresso od podstaw”', 10, 'szt.', 48, 5],
  ['Filtry papierowe V60, 100 szt.', 15, 'op.', 24.5, 23],
  ['Filtry papierowe Chemex, 100 szt.', 6, 'op.', 43.9, 23],
  ['Dripper ceramiczny V60', 4, 'szt.', 79, 23],
  ['Dzbanek do mleka 350 ml', 3, 'szt.', 69, 23],
  ['Dzbanek do mleka 600 ml', 3, 'szt.', 85, 23],
  ['Tamper 58 mm', 2, 'szt.', 149, 23],
  ['Mata do ubijania', 4, 'szt.', 39, 23],
  ['Waga baristyczna z timerem', 2, 'szt.', 189, 23],
  ['Środek do czyszczenia grup, 900 g', 6, 'szt.', 56, 23],
  ['Odkamieniacz do ekspresu, 1 l', 8, 'szt.', 34, 23],
  ['Szczotka do grup', 5, 'szt.', 29, 23],
  ['Filiżanka espresso 70 ml', 36, 'szt.', 21, 23],
  ['Filiżanka cappuccino 180 ml', 36, 'szt.', 26, 23],
  ['Filiżanka latte 280 ml', 24, 'szt.', 29, 23],
  ['Kubek papierowy 250 ml, 50 szt.', 40, 'op.', 18.5, 23],
  ['Kubek papierowy 350 ml, 50 szt.', 40, 'op.', 21.5, 23],
  ['Wieczko do kubka, 50 szt.', 60, 'op.', 12, 23],
  ['Syrop waniliowy 700 ml', 6, 'szt.', 32, 23],
  ['Syrop karmelowy 700 ml', 6, 'szt.', 32, 23],
  ['Kakao 22%, 1 kg', 8, 'szt.', 68, 23],
  ['Catering podczas szkolenia', 12, 'os.', 45, 8],
  ['Szkolenie baristyczne, 1 dzień', 1, 'usł.', 1800, 23],
];

const KONTRA = { name: 'Kawiarnia Kontra Anna Lis', address: 'ul. Wilcza 41, 00-679 Warszawa', nip: '525-218-64-37' };
const SELLER = { name: 'Palarnia Ziarno sp. z o.o.', address: 'ul. Portowa 8/2, 81-350 Gdynia', nip: '586-234-17-90', krs: '0000000000' };

const baseInvoice = {
  issueDate: '2026-12-18',
  saleDate: '2026-12-17',
  dueDate: '2027-01-01',
  payment: 'przelew, 14 dni',
  account: '00 1140 0000 0000 1234 5678 9012',
};

export function invoiceTemplate(): FormaDocument {
  return {
    id: uid('d'),
    title: 'Faktura VAT, krajowa',
    target: 'pdf',
    schema: [
      {
        key: 'invoice',
        label: 'Faktura',
        type: 'object',
        children: [
          { key: 'number', label: 'Numer faktury', type: 'text' },
          { key: 'issueDate', label: 'Data wystawienia', type: 'date' },
          { key: 'saleDate', label: 'Data sprzedaży', type: 'date' },
          { key: 'dueDate', label: 'Termin płatności', type: 'date' },
          { key: 'payment', label: 'Sposób płatności', type: 'text' },
          { key: 'account', label: 'Numer rachunku', type: 'iban' },
          { key: 'ksef', label: 'Numer KSeF', type: 'text' },
        ],
      },
      {
        key: 'seller',
        label: 'Sprzedawca',
        type: 'object',
        children: [
          { key: 'name', label: 'Nazwa sprzedawcy', type: 'text' },
          { key: 'address', label: 'Adres sprzedawcy', type: 'address' },
          { key: 'nip', label: 'NIP sprzedawcy', type: 'nip' },
          { key: 'krs', label: 'KRS', type: 'text' },
        ],
      },
      {
        key: 'client',
        label: 'Nabywca',
        type: 'object',
        children: [
          { key: 'name', label: 'Nazwa klienta', type: 'text' },
          { key: 'address', label: 'Adres klienta', type: 'address' },
          { key: 'nip', label: 'NIP klienta', type: 'nip' },
        ],
      },
      {
        key: 'items',
        label: 'Pozycje',
        type: 'array',
        children: [
          { key: 'name', label: 'Nazwa', type: 'text' },
          { key: 'qty', label: 'Ilość', type: 'number' },
          { key: 'unit', label: 'Jednostka', type: 'text' },
          { key: 'price', label: 'Cena', type: 'money' },
          { key: 'vat', label: 'VAT', type: 'percent' },
        ],
      },
    ],
    computed: [
      { id: 'net', label: 'Netto', expr: 'zaokr(item.qty × item.price, 2)', scope: 'items', steps: [] },
      { id: 'vatAmount', label: 'Kwota VAT', expr: 'zaokr(net × item.vat / 100, 2)', scope: 'items', steps: [] },
      { id: 'gross', label: 'Brutto', expr: 'net + vatAmount', scope: 'items', steps: [] },
      { id: 'sumNet', label: 'Σ netto', expr: 'suma(items, net)', steps: [] },
      { id: 'sumVat', label: 'Σ VAT', expr: 'suma(items, vatAmount)', steps: [] },
      { id: 'sumGross', label: 'Σ brutto', expr: 'suma(items, gross)', steps: [] },
      { id: 'toPay', label: 'Do zapłaty', expr: 'sumNet + sumVat', steps: [{ kind: 'money', currency: 'PLN' }] },
      {
        id: 'toPayWords',
        label: 'Do zapłaty, słownie',
        expr: 'sumNet + sumVat',
        steps: [
          { kind: 'round', digits: 2 },
          { kind: 'money', currency: 'PLN' },
          { kind: 'words', currency: 'PLN' },
        ],
        note: 'VAT zaokrąglany w każdej pozycji.',
      },
      { id: 'itemCount', label: 'Liczba pozycji', expr: 'liczba(items)', steps: [], fmt: 'number' },
    ],
    datasets: [
      {
        id: 'kontra',
        name: 'Kontra, 6 pozycji',
        data: {
          invoice: { ...baseInvoice, number: 'FV/2026/12/0147', ksef: '5862341790-20261218-0A1B2C3D4E5F-7A' },
          seller: SELLER,
          client: KONTRA,
          items: SMALL.map(item),
        },
      },
      {
        id: 'big',
        name: 'Duże zamówienie, 34 pozycje',
        data: {
          invoice: { ...baseInvoice, number: 'FV/2026/12/0152', ksef: '5862341790-20261218-9F8E7D6C5B4A-3C' },
          seller: SELLER,
          client: KONTRA,
          items: BIG.map(item),
        },
      },
      {
        id: 'private',
        name: 'Osoba prywatna, bez NIP',
        data: {
          invoice: { ...baseInvoice, number: 'FV/2026/12/0149', payment: 'karta', ksef: '' },
          seller: SELLER,
          client: { name: 'Jan Nowak', address: 'ul. Długa 5/3, 80-831 Gdańsk', nip: '' },
          items: [item(['Zestaw degustacyjny kaw', 1, 'szt.', 200, 23]), item(['Warsztaty kawowe dla 1 os.', 1, 'usł.', 66.67, 8])],
        },
      },
      {
        id: 'single',
        name: 'Jedna pozycja, bez KSeF',
        data: {
          invoice: { ...baseInvoice, number: 'FV/2026/12/0150', ksef: '' },
          seller: SELLER,
          client: KONTRA,
          items: [item(['Szkolenie baristyczne, 1 dzień', 1, 'usł.', 1800, 23])],
        },
      },
    ],
    brand: {
      name: 'Palarnia Ziarno',
      primary: '#1F3B2D',
      accent: '#B5471B',
      ink: '#16181D',
      muted: '#626979',
      line: '#E0E3E8',
      font: 'Instrument Sans',
      logoText: 'Gdynia, od 2014',
    },
    page: {
      size: 'A4',
      margin: 44,
      header: [
        columns(
          'Nagłówek strony',
          [
            [{ id: uid(), type: 'logo', name: 'Logo i nazwa', title: [t('Palarnia Ziarno')], subtitle: [t('Gdynia, od 2014')] }],
            [text('title', [t('Faktura VAT')], { name: 'Tytuł', style: { align: 'right' } }), text('h3', [v('invoice.number')], { name: 'Numer', style: { align: 'right' } })],
          ],
          [1, 1],
        ),
      ],
      headerNext: [
        columns(
          'Nagłówek, kolejne strony',
          [[text('strong', [t('Palarnia Ziarno')])], [text('body', [t('Faktura VAT '), v('invoice.number'), t(', ciąg dalszy')], { style: { align: 'right' } })]],
          [1, 1],
          { style: { border: 'line', padding: 0, marginBottom: 6 } },
        ),
      ],
      footer: [
        columns(
          'Stopka',
          [[text('small', [v('seller.name'), t(', KRS '), v('seller.krs')])], [text('small', [t('Strona '), { t: 'page' }, t(' z '), { t: 'pages' }], { style: { align: 'right' } })]],
          [3, 1],
        ),
      ],
    },
    body: [
      columns(
        'Daty i płatność',
        [
          [text('label', [t('Data wystawienia')]), text('body', [v('invoice.issueDate')])],
          [text('label', [t('Data sprzedaży')]), text('body', [v('invoice.saleDate')])],
          [text('label', [t('Termin płatności')]), text('body', [v('invoice.dueDate')])],
          [text('label', [t('Sposób płatności')]), text('body', [v('invoice.payment')])],
        ],
        undefined,
        { style: { marginTop: 26 } },
      ),
      columns(
        'Sprzedawca, nabywca',
        [
          [
            text('label', [t('Sprzedawca')]),
            text('strong', [v('seller.name')]),
            text('body', [v('seller.address')]),
            text('body', [t('NIP '), v('seller.nip')]),
          ],
          [
            text('label', [t('Nabywca')]),
            text('strong', [v('client.name')]),
            text('body', [v('client.address')]),
            text('body', [t('NIP '), v('client.nip')], {
              name: 'NIP nabywcy',
              condition: { join: 'and', rules: [{ left: 'client.nip', op: 'notEmpty', right: '' }], otherwise: 'hide' },
            }),
          ],
        ],
        [1, 1],
        { style: { marginTop: 18 } },
      ),
      table(
        'Pozycje',
        'items',
        'item',
        [
          col('Lp.', [v('index')], 'left', 0.45),
          col('Nazwa towaru lub usługi', [v('item.name')], 'left', 3.6),
          col('Ilość', [v('item.qty'), t(' '), v('item.unit')], 'right', 0.9),
          col('Cena netto', [v('item.price')], 'right', 1.1),
          col('VAT', [v('item.vat')], 'right', 0.7),
          col('Netto', [fx('net')], 'right', 1.15),
          col('Brutto', [fx('gross')], 'right', 1.15),
        ],
        { carryOver: 'net', style: { marginTop: 22 } },
      ),
      columns(
        'Podsumowanie',
        [
          [
            text('label', [t('Kwota słownie')]),
            text('body', [fx('toPayWords')], { name: 'Kwota słownie' }),
            text('label', [t('Rachunek do wpłaty')], { style: { marginTop: 10 } }),
            text('body', [v('invoice.account')]),
          ],
          [
            table(
              'Podsumowanie VAT',
              'grupuj(items, item.vat)',
              'group',
              [
                col('Stawka', [ex('group.key', 'Stawka', 'percent')], 'left', 1),
                col('Netto', [ex('suma(group.items, net)', 'Σ netto stawki', 'money')], 'right', 1.2),
                col('VAT', [ex('suma(group.items, vatAmount)', 'Σ VAT stawki', 'money')], 'right', 1.1),
                col('Brutto', [ex('suma(group.items, gross)', 'Σ brutto stawki', 'money')], 'right', 1.2),
              ],
              { footer: { label: 'Razem', cells: { '1': [fx('sumNet')], '2': [fx('sumVat')], '3': [fx('sumGross')] } }, minRows: 1, repeatHeader: false, carryOver: undefined },
            ),
            columns(
              'Do zapłaty',
              [[text('strong', [t('Do zapłaty')], { style: { marginTop: 14 } })], [text('amount', [fx('toPay')], { style: { align: 'right' } })]],
              [1, 1.6],
              { style: { marginTop: 10 } },
            ),
          ],
        ],
        [1, 1.15],
        { keepTogether: true, style: { marginTop: 18, gap: 28 } },
      ),
      section(
        'Podzielona płatność',
        [
          text('strong', [t('Mechanizm podzielonej płatności')]),
          text('body', [t('Zapłać w komunikacie przelewu z kwotą VAT '), fx('sumVat'), t(' zł.')]),
        ],
        {
          condition: { join: 'and', rules: [{ left: 'toPay', op: 'gt', right: '15000' }], otherwise: 'hide' },
          style: { border: 'box', padding: 12, marginTop: 16 },
          keepTogether: true,
        },
      ),
      section(
        'Numer KSeF i QR',
        [
          {
            id: uid(),
            type: 'qr',
            name: 'Kod QR',
            value: 'invoice.ksef',
            label: [t('Numer KSeF')],
            caption: [t('Zeskanuj, aby sprawdzić fakturę w KSeF')],
          },
        ],
        {
          condition: { join: 'and', rules: [{ left: 'invoice.ksef', op: 'notEmpty', right: '' }], otherwise: 'hide' },
          style: { marginTop: 16 },
          keepTogether: true,
        },
      ),
    ],
  };
}
