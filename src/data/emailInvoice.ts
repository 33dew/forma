import type { FormaDocument } from '../core/types';
import { col, fx, section, t, table, text, uid, v } from '../core/build';
import { invoiceTemplate } from './invoice';

const BEANS =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%23F2E9D8' stroke-opacity='.08' stroke-width='2'%3E%3Cellipse cx='30' cy='30' rx='11' ry='16' transform='rotate(25 30 30)'/%3E%3Cpath d='M26 17c5 6 1 13 4 19s3 8 1 12'/%3E%3Cellipse cx='90' cy='88' rx='11' ry='16' transform='rotate(-20 90 88)'/%3E%3Cpath d='M86 75c5 6 1 13 4 19s3 8 1 12'/%3E%3C/g%3E%3C/svg%3E";

const CONTACTS: Record<string, string> = { kontra: 'Anna', big: 'Anna', private: 'Jan', single: 'Anna' };

export function emailInvoiceTemplate(): FormaDocument {
  const base = invoiceTemplate();
  const schema = structuredClone(base.schema);
  schema.find((f) => f.key === 'client')!.children!.push({ key: 'contactName', label: 'Imię kontaktu', type: 'text' });
  schema.find((f) => f.key === 'invoice')!.children!.push({ key: 'link', label: 'Link do faktury', type: 'text' }, { key: 'sentDate', label: 'Data wysyłki', type: 'date' });
  return {
    ...base,
    id: uid('d'),
    title: 'Faktura do zapłaty, mail',
    target: 'email',
    schema,
    computed: [
      ...base.computed.filter((c) => c.id !== 'toPayWords'),
      { id: 'dueLong', label: 'Termin, słownie', expr: 'invoice.dueDate', steps: [{ kind: 'date', style: 'long' }] },
      { id: 'daysLeft', label: 'Dni do terminu', expr: 'dni(invoice.sentDate, invoice.dueDate)', steps: [], fmt: 'number' },
    ],
    datasets: base.datasets.map((d) => ({
      ...d,
      data: {
        ...d.data,
        client: { ...(d.data.client as object), contactName: CONTACTS[d.id] ?? 'Anna' },
        invoice: {
          ...(d.data.invoice as object),
          link: `https://palarnia-ziarno.example/faktury/${String((d.data.invoice as { number: string }).number).replace(/\//g, '-')}`,
          sentDate: d.id === 'single' ? '2026-12-30' : '2026-12-18',
        },
      },
    })),
    page: { ...base.page, header: [], headerNext: [], footer: [] },
    email: {
      subject: [t('Faktura '), v('invoice.number'), t(', termin '), fx('dueLong')],
      preheader: [t('Do zapłaty '), fx('toPay'), t('. Szczegóły i PDF w środku.')],
      fromName: 'Palarnia Ziarno',
      fromEmail: 'faktury@palarnia-ziarno.example',
      width: 600,
      background: '#F4F1EA',
      fallbackFont: 'Arial',
      dismissed: [],
    },
    body: [
      { id: uid(), type: 'logo', name: 'Logo', title: [t('Palarnia Ziarno')], subtitle: [], style: { marginBottom: 22 } },
      section('Baner', [text('title', [t('Faktura za grudzień jest gotowa')], { style: { color: '#F2E9D8' } })], {
        style: { background: '#1F3B2D', backgroundImage: BEANS, padding: 30, radius: 10 },
      }),
      text(
        'body',
        [
          t('Dzień dobry, '),
          v('client.contactName'),
          t('. Wystawiliśmy fakturę '),
          v('invoice.number'),
          t(' na kwotę '),
          { t: 'fx', id: 'toPay', b: true },
          t('. Termin płatności to '),
          fx('dueLong'),
          t('.'),
        ],
        { name: 'Powitanie', style: { marginTop: 24 } },
      ),
      { id: uid(), type: 'button', name: 'Przycisk', label: [t('Zobacz fakturę')], href: 'invoice.link', style: { marginTop: 22, radius: 6 } },
      table(
        'Pozycje',
        'items',
        'item',
        [col('Pozycja', [v('item.name'), t(', '), v('item.qty'), t(' '), v('item.unit')], 'left', 3), col('Brutto', [fx('gross'), t(' zł')], 'right', 1)],
        { hideHeader: true, style: { marginTop: 26 }, repeatHeader: false, carryOver: undefined },
      ),
      section('Przypomnienie o terminie', [text('body', [t('Termin płatności mija za '), fx('daysLeft'), t(' dni. Jeśli faktura jest już opłacona, zignoruj tę wiadomość.')])], {
        condition: { join: 'and', rules: [{ left: 'daysLeft', op: 'lte', right: '3' }], otherwise: 'hide' },
        style: { background: '#FCE8D2', padding: 14, marginTop: 20 },
      }),
      text('small', [v('seller.name'), t(', '), v('seller.address'), t('. NIP '), v('seller.nip'), t('.')], { name: 'Stopka', style: { marginTop: 26 } }),
    ],
  };
}
