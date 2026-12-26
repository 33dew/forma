import type { Block, FormaDocument, Inline, SchemaField, Target } from '../core/types';
import { col, columns, section, t, table, text, uid, v } from '../core/build';

export interface CatalogItem {
  id: string;
  group: 'Bloki' | 'Układ' | 'Logika' | 'Tylko w innych dokumentach';
  label: string;
  icon: string;
  hint: string;
  keywords: string;
  targets: Target[];
  create?: (doc: FormaDocument) => Block;
  preview?: string;
}

export function firstArray(doc: FormaDocument): { path: string; field: SchemaField } | null {
  const visit = (fs: SchemaField[], prefix: string): { path: string; field: SchemaField } | null => {
    for (const f of fs) {
      const p = prefix ? `${prefix}.${f.key}` : f.key;
      if (f.type === 'array') return { path: p, field: f };
      if (f.children) {
        const r = visit(f.children, p);
        if (r) return r;
      }
    }
    return null;
  };
  return visit(doc.schema, '');
}

export function tableFromArray(path: string, field: SchemaField, label?: string): Block {
  const children = field.children ?? [];
  const alias = 'item';
  const cols = [
    col('Lp.', [v('index')], 'left', 0.45),
    ...children.map((c) =>
      col(c.label, [v(`${alias}.${c.key}`)], c.type === 'money' || c.type === 'number' || c.type === 'percent' ? 'right' : 'left', c.type === 'text' ? 3 : 1),
    ),
  ];
  return table(label ?? field.label, path, alias, cols, { style: { marginTop: 8 } });
}

export const CATALOG: CatalogItem[] = [
  {
    id: 'text',
    group: 'Bloki',
    label: 'Tekst',
    icon: 'text',
    hint: 'Akapit tekstu. Pola wstawisz przez przeciągnięcie albo „{{”.',
    keywords: 'tekst akapit paragraf text',
    targets: ['pdf', 'email', 'web'],
    create: () => text('body', [t('')]),
    preview: '<p>Dziękujemy za zakupy.</p>',
  },
  {
    id: 'heading',
    group: 'Bloki',
    label: 'Nagłówek',
    icon: 'text',
    hint: 'Duży tytuł sekcji.',
    keywords: 'nagłówek tytuł heading h1 h2',
    targets: ['pdf', 'email', 'web'],
    create: () => text('h2', [t('Nagłówek')]),
    preview: '<div style="font-size:16px;font-weight:600">Nagłówek</div>',
  },
  {
    id: 'labelvalue',
    group: 'Bloki',
    label: 'Etykieta i wartość',
    icon: 'alig',
    hint: 'Mała etykieta i pole pod nią, jak „Termin płatności”.',
    keywords: 'etykieta wartość label pole',
    targets: ['pdf', 'email', 'web'],
    create: () => section('Etykieta i wartość', [text('label', [t('Etykieta')]), text('body', [t('Wartość')])]),
    preview: '<div style="color:#626979;font-size:10.5px">Termin płatności</div><div>1 stycznia 2027</div>',
  },
  {
    id: 'table',
    group: 'Bloki',
    label: 'Tabela z danych',
    icon: 'table',
    hint: 'Wybierz tablicę, a kolumny powstaną z jej pól. Wiersz powtórzy się dla każdego elementu.',
    keywords: 'tabela pozycje lista table items',
    targets: ['pdf', 'email', 'web'],
    create: (doc) => {
      const a = firstArray(doc);
      if (a) return tableFromArray(a.path, a.field);
      return table('Tabela', 'items', 'item', [col('Nazwa', [v('item.name')], 'left', 3)]);
    },
    preview:
      '<table style="width:100%;border-collapse:collapse;font-size:11px"><tr><th style="text-align:left;border-bottom:1.5px solid #1F3B2D;color:#1F3B2D">Nazwa</th><th style="text-align:right;border-bottom:1.5px solid #1F3B2D;color:#1F3B2D">Ilość</th><th style="text-align:right;border-bottom:1.5px solid #1F3B2D;color:#1F3B2D">Netto</th></tr><tr><td><span class="pill">Nazwa</span></td><td style="text-align:right"><span class="pill">Ilość</span></td><td style="text-align:right"><span class="pill pf">Netto</span></td></tr></table><div class="loop-ghost" style="margin-top:6px"></div>',
  },
  {
    id: 'logo',
    group: 'Bloki',
    label: 'Logo i nazwa',
    icon: 'img',
    hint: 'Znak marki z nazwą i podpisem. Kolor bierze z zakładki Marka.',
    keywords: 'logo marka znak',
    targets: ['pdf', 'email', 'web'],
    create: (doc) => ({ id: uid(), type: 'logo', name: 'Logo', title: [t(doc.brand.name)], subtitle: [t(doc.brand.logoText)] }),
  },
  {
    id: 'qr',
    group: 'Bloki',
    label: 'Kod QR',
    icon: 'qr',
    hint: 'Kod QR z wartości pola, np. numeru KSeF albo linku do płatności.',
    keywords: 'qr kod ksef',
    targets: ['pdf'],
    create: () => ({ id: uid(), type: 'qr', name: 'Kod QR', value: 'invoice.number', label: [t('Kod')], caption: [t('Zeskanuj telefonem')] }),
  },
  {
    id: 'cols2',
    group: 'Układ',
    label: 'Dwie kolumny',
    icon: 'cols',
    hint: 'Dwie kolumny obok siebie, np. sprzedawca i nabywca.',
    keywords: 'kolumny dwie columns układ',
    targets: ['pdf', 'email', 'web'],
    create: () => columns('Kolumny', [[text('body', [t('Lewa kolumna')])], [text('body', [t('Prawa kolumna')])]]),
  },
  {
    id: 'cols3',
    group: 'Układ',
    label: 'Trzy kolumny',
    icon: 'cols',
    hint: 'Trzy równe kolumny.',
    keywords: 'kolumny trzy columns układ',
    targets: ['pdf', 'email', 'web'],
    create: () => columns('Kolumny', [[text('body', [t('Pierwsza')])], [text('body', [t('Druga')])], [text('body', [t('Trzecia')])]]),
  },
  {
    id: 'section',
    group: 'Układ',
    label: 'Sekcja w ramce',
    icon: 'box',
    hint: 'Grupa bloków z ramką i odstępem. Można ją ukryć warunkiem.',
    keywords: 'sekcja ramka grupa box',
    targets: ['pdf', 'email', 'web'],
    create: () => section('Sekcja', [text('strong', [t('Tytuł sekcji')]), text('body', [t('Treść sekcji')])], { style: { border: 'box', padding: 12, marginTop: 12 } }),
  },
  {
    id: 'divider',
    group: 'Układ',
    label: 'Linia',
    icon: 'divider',
    hint: 'Pozioma linia oddzielająca.',
    keywords: 'linia separator divider hr',
    targets: ['pdf', 'email', 'web'],
    create: () => ({ id: uid(), type: 'divider' }),
  },
  {
    id: 'spacer',
    group: 'Układ',
    label: 'Odstęp',
    icon: 'spacer',
    hint: 'Pusta przestrzeń o stałej wysokości.',
    keywords: 'odstęp spacer przerwa',
    targets: ['pdf', 'email', 'web'],
    create: () => ({ id: uid(), type: 'spacer', height: 16 }),
  },
  {
    id: 'loop',
    group: 'Logika',
    label: 'Powtarzaj tablicę',
    icon: 'loop',
    hint: 'Tabela, w której wiersz powtarza się dla każdego elementu tablicy.',
    keywords: 'pętla powtarzaj loop każdy foreach tablica',
    targets: ['pdf', 'email', 'web'],
    create: (doc) => CATALOG.find((c) => c.id === 'table')!.create!(doc),
  },
  {
    id: 'cond',
    group: 'Logika',
    label: 'Pokaż, jeśli…',
    icon: 'cond',
    hint: 'Sekcja widoczna tylko, gdy dane spełniają warunek.',
    keywords: 'warunek jeśli if pokaż ukryj condition',
    targets: ['pdf', 'email', 'web'],
    create: (doc) => {
      const firstField = doc.schema.find((f) => f.children?.length);
      const left = firstField ? `${firstField.key}.${firstField.children![0].key}` : '';
      return section('Pokaż, jeśli', [text('body', [t('Treść widoczna warunkowo')])], {
        condition: { join: 'and', rules: [{ left, op: 'notEmpty', right: '' }], otherwise: 'hide' },
        style: { marginTop: 12 },
      });
    },
  },
  {
    id: 'button',
    group: 'Bloki',
    label: 'Przycisk',
    icon: 'button',
    hint: 'Przycisk z linkiem z pola albo stałym adresem. W PDF-ie nie ma sensu, więc jest w mailach i na stronach.',
    keywords: 'przycisk button cta link',
    targets: ['email', 'web'],
    create: () => ({ id: uid(), type: 'button', name: 'Przycisk', label: [t('Zobacz szczegóły')], href: 'https://', style: { marginTop: 16 } }),
    preview: '<span style="display:inline-block;background:#B5471B;color:#fff;font-weight:600;padding:8px 14px">Zobacz fakturę</span>',
  },
  {
    id: 'image',
    group: 'Bloki',
    label: 'Obraz',
    icon: 'img',
    hint: 'Zdjęcie albo grafika z adresu https lub z dysku. Pamiętaj o tekście alternatywnym.',
    keywords: 'obraz zdjęcie grafika image img banner',
    targets: ['pdf', 'email', 'web'],
    create: () => ({ id: uid(), type: 'image', name: 'Obraz', src: '', alt: '', width: 240, style: { marginTop: 12 } }),
  },
  {
    id: 'nav',
    group: 'Bloki',
    label: 'Nawigacja',
    icon: 'alig',
    hint: 'Nazwa strony i linki. Na telefonie linki chowają się pod „Menu”.',
    keywords: 'nawigacja menu nav header linki',
    targets: ['web'],
    create: (doc) => ({ id: uid(), type: 'nav', name: 'Nawigacja', title: [t(doc.brand.name)], links: ['O nas', 'Oferta', 'Kontakt'], style: { padX: 72, bp: { tablet: { padX: 40 }, mobile: { padX: 20 } } } }),
  },
  {
    id: 'cards',
    group: 'Logika',
    label: 'Karty z danych',
    icon: 'loop',
    hint: 'Sekcja powtórzona dla każdego elementu tablicy, ułożona w siatkę. Liczba kolumn zależy od ekranu.',
    keywords: 'karty siatka grid produkty powtarzaj cards',
    targets: ['web', 'email', 'pdf'],
    create: (doc) => {
      const a = firstArray(doc);
      const path = a?.path ?? 'items';
      const kids = a?.field.children ?? [];
      const name = kids.find((k) => k.type === 'text') ?? kids[0];
      const other = kids.find((k) => k !== name);
      return section(
        'Karty z danych',
        [text('strong', [v(`item.${name?.key ?? 'name'}`)]), ...(other ? [text('small', [v(`item.${other.key}`)])] : [])],
        { repeat: { source: path, itemName: 'item' }, style: { cols: 3, gap: 20, marginTop: 16, bp: { tablet: { cols: 2 }, mobile: { cols: 1 } } } },
      );
    },
  },
  {
    id: 'tabs',
    group: 'Tylko w innych dokumentach',
    label: 'Zakładki (Tabs)',
    icon: 'cols',
    hint: 'Interaktywne zakładki działają tylko na stronach www.',
    keywords: 'zakładki tabs',
    targets: ['web'],
  },
];

export function inlinesForField(path: string): Inline[] {
  return [v(path)];
}
