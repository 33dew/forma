import type { FormaDocument } from '../core/types';
import { getState, replaceDoc, setUi, toast } from './store';
import { compileEmail } from '../core/email';
import { createCtx } from '../core/resolve';
import { exportWebHtml } from '../render/Web';

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fileSafe(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function printPdf() {
  const target = getState().doc.target;
  if (target === 'email') return downloadEmailHtml();
  if (target === 'web') return downloadWebHtml();
  setUi({ printing: true });
}

export function exportJson() {
  const doc = getState().doc;
  download(`${fileSafe(doc.title) || 'szablon'}.forma.json`, JSON.stringify(doc, null, 2), 'application/json');
  toast('Wyeksportowano szablon');
}

export function importJson() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const f = input.files?.[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text()) as FormaDocument;
      if (!d.body || !d.page || !d.schema || !d.datasets) throw new Error('To nie jest szablon Formy');
      replaceDoc(d);
      toast(`Wczytano „${d.title}”`);
    } catch (e) {
      toast(`Nie udało się wczytać: ${(e as Error).message}`);
    }
  };
  input.click();
}

export function exportHtml() {
  const pages = document.querySelector('.print-root .pages') ?? document.querySelector('.canvas .pages');
  if (!pages) return;
  const css = [...document.styleSheets]
    .map((s) => {
      try {
        return [...s.cssRules].map((r) => r.cssText).join('\n');
      } catch {
        return '';
      }
    })
    .join('\n');
  const doc = getState().doc;
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${doc.title}</title><style>${css}</style></head><body style="background:#fff"><div class="print-root" style="display:block">${pages.outerHTML}</div></body></html>`;
  download(`${fileSafe(doc.title) || 'dokument'}.html`, html, 'text/html');
}

function compiled() {
  const s = getState();
  const ds = s.doc.datasets.find((d) => d.id === s.ui.datasetId) ?? s.doc.datasets[0];
  return compileEmail(s.doc, createCtx(s.doc, ds?.data ?? {}));
}

export function downloadEmailHtml() {
  const c = compiled();
  download(`${fileSafe(getState().doc.title) || 'mail'}.html`, c.html, 'text/html');
  toast(`Pobrano HTML maila, ${Math.round(c.bytes / 1024)} KB`);
}

export async function copyEmailHtml() {
  const c = compiled();
  try {
    await navigator.clipboard.writeText(c.html);
    toast('Skopiowano HTML maila do schowka');
  } catch {
    toast('Przeglądarka zablokowała schowek, użyj „Pobierz HTML”');
  }
}

function webHtml() {
  const s = getState();
  const ds = s.doc.datasets.find((d) => d.id === s.ui.datasetId) ?? s.doc.datasets[0];
  return exportWebHtml(s.doc, createCtx(s.doc, ds?.data ?? {}));
}

export function downloadWebHtml() {
  const html = webHtml();
  download(`${fileSafe(getState().doc.title) || 'strona'}.html`, html, 'text/html');
  toast(`Pobrano stronę, ${Math.round(new TextEncoder().encode(html).length / 1024)} KB`);
}

export async function copyWebHtml() {
  try {
    await navigator.clipboard.writeText(webHtml());
    toast('Skopiowano HTML strony do schowka');
  } catch {
    toast('Przeglądarka zablokowała schowek, użyj „Pobierz stronę HTML”');
  }
}
