import { writeFileSync } from 'node:fs';
import { invoiceTemplate } from '../src/data/invoice';

const doc = invoiceTemplate();
writeFileSync('examples/faktura-vat.forma.json', JSON.stringify(doc, null, 2));
writeFileSync('examples/dane-bistro.json', JSON.stringify({ ...doc.datasets[0].data, invoice: { ...(doc.datasets[0].data.invoice as object), number: 'FV/2027/01/0001', ksef: '' }, client: { name: 'Bistro Mewa', address: 'ul. Morska 1, 81-001 Gdynia', nip: '958-000-11-22' }, items: [{ name: 'Kawa Etiopia Guji', qty: 3, unit: 'szt.', price: 89, vat: 23 }] }, null, 2));
console.log('examples/faktura-vat.forma.json, examples/dane-bistro.json');
