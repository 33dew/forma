import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

const { values: a } = parseArgs({
  options: {
    template: { type: 'string', short: 't' },
    data: { type: 'string', short: 'd' },
    dataset: { type: 'string' },
    out: { type: 'string', short: 'o', default: 'out.pdf' },
    url: { type: 'string', default: 'http://localhost:5173/' },
  },
});

if (!a.template) {
  console.error('Użycie: npm run render -- -t szablon.forma.json [-d dane.json | --dataset id] [-o plik.pdf] [--url http://localhost:5173/]');
  process.exit(1);
}

const doc = JSON.parse(await readFile(a.template, 'utf8'));
if ((doc.target ?? 'pdf') !== 'pdf') {
  console.error('Ten szablon nie jest PDF-em. HTML maila pobierzesz w edytorze: Publikuj → Pobierz HTML maila.');
  process.exit(1);
}
let datasetId = a.dataset ?? doc.datasets?.[0]?.id;
if (a.data) {
  datasetId = '__render';
  doc.datasets = [...(doc.datasets ?? []), { id: datasetId, name: 'Render', data: JSON.parse(await readFile(a.data, 'utf8')) }];
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
await page.addInitScript(
  ([d, ds]) => {
    localStorage.setItem('forma.doc.v1', d);
    localStorage.setItem('forma.ui.v1', JSON.stringify({ datasetId: ds }));
    window.print = () => {};
  },
  [JSON.stringify(doc), datasetId],
);
await page.goto(a.url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+p' : 'Control+p');
await page.waitForSelector('.print-root .page', { state: 'attached' });
await page.waitForTimeout(300);
const pages = await page.locator('.print-root .page').count();
await page.pdf({ path: a.out, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`${a.out}: ${pages} ${pages === 1 ? 'strona' : 'strony/stron'}`);
