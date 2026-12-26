import type { Block, EmailSettings, FormaDocument, Inline, TableBlock, TextVariant } from './types';
import { evalCondition, evalSource, resolveFx, resolveVar, tryEval, withItem, type Ctx } from './resolve';
import { formatByType, plural } from './format';
import { truthy } from './expr';

export const WEB_SAFE = ['Arial', 'Helvetica', 'Georgia', 'Verdana', 'Times New Roman', 'Tahoma', 'Trebuchet MS'];

export const DEFAULT_EMAIL: EmailSettings = {
  subject: [{ t: 'text', v: '' }],
  preheader: [{ t: 'text', v: '' }],
  fromName: '',
  fromEmail: '',
  width: 600,
  background: '#F4F1EA',
  fallbackFont: 'Arial',
  dismissed: [],
};

export const DARK = { bg: '#141517', card: '#1E1F22', ink: '#ECECEC', muted: '#B3B5BA', line: '#3A3C42' };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inlineValue(ctx: Ctx, n: Inline): string {
  switch (n.t) {
    case 'text':
      return n.v;
    case 'var':
      return resolveVar(ctx, n.path);
    case 'fx':
      return resolveFx(ctx, n.id);
    case 'expr': {
      const r = tryEval(n.src, ctx.scope);
      return r.ok ? formatByType(r.value, n.fmt) : '';
    }
    default:
      return '';
  }
}

export function inlineHtml(ctx: Ctx, content: Inline[]): string {
  return content
    .map((n) => {
      const v = esc(inlineValue(ctx, n)).replace(/\n/g, '<br>');
      return 'b' in n && n.b ? `<strong>${v}</strong>` : v;
    })
    .join('');
}

export function inlineText(ctx: Ctx, content: Inline[]): string {
  return content.map((n) => inlineValue(ctx, n)).join('');
}

const TEXT: Record<TextVariant, { size: number; line: number; weight: number; muted?: boolean }> = {
  title: { size: 28, line: 34, weight: 600 },
  h2: { size: 22, line: 28, weight: 600 },
  h3: { size: 18, line: 26, weight: 500 },
  body: { size: 15, line: 23, weight: 400 },
  strong: { size: 15, line: 23, weight: 600 },
  label: { size: 12, line: 18, weight: 400, muted: true },
  small: { size: 12, line: 18, weight: 400, muted: true },
  amount: { size: 26, line: 32, weight: 600 },
};

interface Build {
  doc: FormaDocument;
  font: string;
  darkRules: string[];
  itemBytes: number;
  itemStyleBytes: number;
  vmlUsed: boolean;
}

function style(o: Record<string, string | number | undefined | null | false>): string {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false && v !== '')
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

function pad(b: Block): Record<string, string | undefined> {
  const s = b.style ?? {};
  return { 'padding-top': s.marginTop ? `${s.marginTop}px` : undefined, 'padding-bottom': s.marginBottom ? `${s.marginBottom}px` : undefined };
}

function darkClass(bd: Build, b: Block): string {
  const dc = b.style?.darkColor;
  if (!dc) return '';
  const cls = `dk-${b.id.replace(/[^a-z0-9]/gi, '')}`;
  bd.darkRules.push(`.${cls},.${cls} *{color:${dc}!important}`);
  return ` ${cls}`;
}

function blocks(bd: Build, list: Block[], ctx: Ctx): string {
  return list.map((b) => block(bd, b, ctx)).join('');
}

function block(bd: Build, b: Block, ctx: Ctx): string {
  if (!evalCondition(ctx, b.condition)) {
    if (b.condition?.otherwise === 'alt' && b.condition.alt?.length) return blocks(bd, b.condition.alt, ctx);
    return '';
  }
  const s = b.style ?? {};
  const brand = bd.doc.brand;
  switch (b.type) {
    case 'text': {
      const t = TEXT[b.variant];
      const html = inlineHtml(ctx, b.content);
      if (!html.trim()) return '';
      return `<div class="${t.muted ? 'mut' : 'ink'}${darkClass(bd, b)}" style="${style({
        margin: 0,
        ...pad(b),
        'font-family': bd.font,
        'font-size': `${t.size}px`,
        'line-height': `${t.line}px`,
        'mso-line-height-rule': 'exactly',
        'font-weight': t.weight,
        color: s.color ?? (t.muted ? brand.muted : brand.ink),
        'text-align': s.align,
      })}">${html}</div>`;
    }
    case 'logo': {
      const title = inlineHtml(ctx, b.title);
      return `<div class="logo${darkClass(bd, b)}" style="${style({ ...pad(b), 'font-family': bd.font, 'font-size': '20px', 'line-height': '26px', 'font-weight': 700, color: s.color ?? brand.primary, 'text-align': s.align })}">${title}</div>`;
    }
    case 'section': {
      const dyn = b.bgFrom ? tryEval(b.bgFrom, ctx.scope) : null;
      const bg = dyn?.ok && typeof dyn.value === 'string' && dyn.value ? dyn.value : s.background;
      const img = s.backgroundImage;
      const border = s.border === 'box' ? `1px solid ${brand.line}` : s.border === 'hatch' ? `1px dashed #C46A14` : undefined;
      const rep = b.repeat;
      const inner = rep ? evalSource(ctx, rep.source).map((it, i) => `<div style="padding-bottom:16px">${blocks(bd, b.children, withItem(ctx, rep, it, i))}</div>`).join('') : blocks(bd, b.children, ctx);
      if (!inner) return '';
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${style({ 'border-collapse': 'separate' })}"><tr><td style="${style(pad(b))}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${bg ? ` bgcolor="${bg}"` : ''}${img ? ` background="${esc(img)}"` : ''} class="${bg ? 'sect' : ''}" style="${style({
        'background-color': bg,
        'background-image': img ? `url('${esc(img)}')` : undefined,
        'background-size': img ? 'cover' : undefined,
        'border-radius': s.radius ? `${s.radius}px` : undefined,
        border,
        'border-collapse': 'separate',
      })}"><tr><td style="${style({ padding: s.padding ? `${s.padding}px` : undefined, 'text-align': s.align })}">${inner}</td></tr></table></td></tr></table>`;
    }
    case 'columns': {
      const total = b.widths.reduce((a, w) => a + w, 0) || 1;
      const gap = s.gap ?? 24;
      const tds = b.columns
        .map((col, i) => {
          const w = Math.round((b.widths[i] / total) * 100);
          return `<td class="stack" width="${w}%" valign="top" style="${style({ width: `${w}%`, 'padding-right': i < b.columns.length - 1 ? `${gap / 2}px` : undefined, 'padding-left': i > 0 ? `${gap / 2}px` : undefined })}">${blocks(bd, col, ctx)}</td>`;
        })
        .join('');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${style(pad(b))}"><tr>${tds}</tr></table>`;
    }
    case 'table':
      return table(bd, b, ctx);
    case 'button': {
      const label = inlineHtml(ctx, b.label);
      const text = esc(inlineText(ctx, b.label));
      const r = tryEval(b.href, ctx.scope);
      const href = esc(r.ok && r.value ? String(r.value) : b.href.startsWith('http') ? b.href : '#');
      const bg = s.background ?? brand.accent;
      const color = s.color ?? '#FFFFFF';
      const radius = s.radius ?? 0;
      const width = Math.max(140, Math.round(text.length * 8.6 + 48));
      const align = s.align ?? 'left';
      const html = `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${b.full ? ' width="100%"' : ''} align="${align === 'center' ? 'center' : align}" style="border-collapse:separate"><tr><td bgcolor="${bg}" align="center" style="${style({ 'border-radius': radius ? `${radius}px` : undefined, background: bg })}"><a href="${href}" target="_blank" style="${style({
        display: 'inline-block',
        padding: '13px 22px',
        'font-family': bd.font,
        'font-size': '15px',
        'line-height': '20px',
        'font-weight': 600,
        color,
        'text-decoration': 'none',
        'border-radius': radius ? `${radius}px` : undefined,
        'mso-padding-alt': 0,
      })}">${label}</a></td></tr></table>`;
      const wrapped = `<div style="${style({ ...pad(b), 'text-align': align })}">`;
      if (b.vml && radius) {
        bd.vmlUsed = true;
        const arc = Math.min(50, Math.round((radius / 46) * 100));
        return `${wrapped}<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:46px;v-text-anchor:middle;width:${b.full ? 524 : width}px;" arcsize="${arc}%" stroke="f" fillcolor="${bg}"><w:anchorlock/><center style="color:${color};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${text}</center></v:roundrect><![endif]--><!--[if !mso]><!-->${html}<!--<![endif]--></div>`;
      }
      return `${wrapped}${html}</div>`;
    }
    case 'image': {
      if (!b.src) return '';
      const img = `<img src="${esc(b.src)}" alt="${esc(b.alt)}" width="${b.width}" style="${style({ display: 'block', width: `${b.width}px`, 'max-width': '100%', height: 'auto', border: 0, 'border-radius': s.radius ? `${s.radius}px` : undefined, margin: s.align === 'center' ? '0 auto' : undefined })}">`;
      return `<div style="${style(pad(b))}">${b.href ? `<a href="${esc(b.href)}" target="_blank">${img}</a>` : img}</div>`;
    }
    case 'divider':
      return `<div style="${style({ ...pad(b) })}"><div class="ln" style="border-top:1px solid ${brand.line};height:1px;line-height:1px;font-size:1px;margin:14px 0">&nbsp;</div></div>`;
    case 'spacer':
      return `<div style="height:${b.height}px;line-height:${b.height}px;font-size:1px">&nbsp;</div>`;
    case 'qr':
      return '';
    case 'nav':
      return `<div class="logo" style="${style({ ...pad(b), 'font-family': bd.font, 'font-size': '18px', 'line-height': '24px', 'font-weight': 700, color: s.color ?? brand.primary })}">${inlineHtml(ctx, b.title)}</div>`;
  }
}

function table(bd: Build, b: TableBlock, ctx: Ctx): string {
  const all = evalSource(ctx, b.source).filter((it, i) => {
    if (!b.filter?.trim()) return true;
    const r = tryEval(b.filter, withItem(ctx, b, it, i).scope);
    return r.ok && truthy(r.value);
  });
  if (!all.length) return '';
  const items = b.limit && b.limit > 0 ? all.slice(0, b.limit) : all;
  const more = all.length - items.length;
  const brand = bd.doc.brand;
  const total = b.columns.reduce((a, c) => a + c.width, 0) || 1;
  const cell = (align: string, extra: Record<string, string | number | undefined> = {}) =>
    style({ padding: '12px 0', 'border-bottom': b.rowLine ? `1px solid ${brand.line}` : undefined, 'font-family': bd.font, 'font-size': '15px', 'line-height': '22px', color: brand.ink, 'text-align': align, 'vertical-align': 'top', ...extra });
  const head = b.hideHeader
    ? ''
    : `<tr>${b.columns.map((c) => `<th class="mut" align="${c.align}" width="${Math.round((c.width / total) * 100)}%" style="${style({ padding: '0 0 8px', 'border-bottom': `1.5px solid ${brand.primary}`, 'font-family': bd.font, 'font-size': '12px', 'line-height': '16px', 'font-weight': 600, color: brand.primary, 'text-align': c.align })}">${esc(c.header)}</th>`).join('')}</tr>`;
  const rows = items
    .map((it, i) => {
      const rc = withItem(ctx, b, it, i);
      return `<tr>${b.columns.map((c, k) => `<td class="ink ln" align="${c.align}" style="${cell(c.align, { 'padding-left': k ? '12px' : undefined, 'white-space': c.align === 'right' ? 'nowrap' : undefined, 'border-top': i === 0 && b.hideHeader && b.rowLine ? `1px solid ${brand.line}` : undefined })}">${inlineHtml(rc, c.cell)}</td>`).join('')}</tr>`;
    })
    .join('');
  bd.itemBytes += new TextEncoder().encode(rows).length;
  bd.itemStyleBytes += (rows.match(/style="[^"]*"/g) ?? []).reduce((a, x) => a + x.length, 0);
  const moreRow = more > 0 ? `<tr><td colspan="${b.columns.length}" class="mut" style="${cell('left', { color: brand.muted, 'border-bottom': 'none' })}">i jeszcze ${more} ${plural(more, ['pozycja', 'pozycje', 'pozycji'])}</td></tr>` : '';
  const foot = b.footer
    ? `<tr>${b.columns.map((c, i) => `<td class="ink" align="${i ? c.align : 'left'}" style="${cell(i ? c.align : 'left', { 'font-weight': 600, 'border-bottom': 'none' })}">${i === 0 ? esc(b.footer!.label) : inlineHtml(ctx, b.footer!.cells[String(i)] ?? [])}</td>`).join('')}</tr>`
    : '';
  const tbl = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${head}${rows}${moreRow}${foot}</table>`;
  const p = style(pad(b));
  return p ? `<div style="${p}">${tbl}</div>` : tbl;
}

export interface CompiledEmail {
  html: string;
  bytes: number;
  parts: { items: number; styles: number; rest: number };
  subject: string;
  preheader: string;
}

export function fontStack(doc: FormaDocument): string {
  const fb = doc.email?.fallbackFont ?? 'Arial';
  const brandFont = doc.brand.font;
  const fam = (f: string) => (f.includes(' ') ? `'${f}'` : f);
  return WEB_SAFE.includes(brandFont) ? `${fam(brandFont)},${fam(fb)},sans-serif` : `${fam(brandFont)},${fam(fb)},sans-serif`;
}

export function compileEmail(doc: FormaDocument, ctx: Ctx): CompiledEmail {
  const em = doc.email ?? DEFAULT_EMAIL;
  const bd: Build = { doc, font: fontStack(doc), darkRules: [], itemBytes: 0, itemStyleBytes: 0, vmlUsed: false };
  const content = blocks(bd, doc.body, ctx);
  const subject = inlineText(ctx, em.subject);
  const preheader = inlineText(ctx, em.preheader);
  const brand = doc.brand;
  const googleFont = WEB_SAFE.includes(brand.font) ? '' : `<link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(brand.font).replace(/%20/g, '+')}:wght@400;600;700&display=swap" rel="stylesheet">`;
  const css = [
    'body{margin:0;padding:0;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}',
    'table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}',
    'img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}',
    'a{color:inherit}',
    '@media only screen and (max-width:620px){.stack{display:block!important;width:100%!important;padding-left:0!important;padding-right:0!important}.px{padding-left:22px!important;padding-right:22px!important}}',
    `@media (prefers-color-scheme:dark){.bg{background:${DARK.bg}!important}.card{background:${DARK.card}!important}.ink,.ink *{color:${DARK.ink}!important}.mut{color:${DARK.muted}!important}.ln{border-color:${DARK.line}!important}${bd.darkRules.join('')}}`,
    `[data-ogsc] .ink{color:${DARK.ink}!important}[data-ogsc] .mut{color:${DARK.muted}!important}`,
  ].join('\n');
  const pre = preheader ? `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${esc(preheader)}${'&#8199;&#65279;&#847;'.repeat(40)}</div>` : '';
  const width = em.width || 600;
  const html = `<!doctype html>
<html lang="pl" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
${googleFont}
<style>
${css}
</style>
</head>
<body class="bg" style="margin:0;padding:0;background:${em.background}">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" bgcolor="${em.background}" style="background:${em.background}">
<tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="${width}" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card" bgcolor="#FFFFFF" style="max-width:${width}px;background:#FFFFFF;border-collapse:separate">
<tr><td class="px" style="padding:32px 38px;font-family:${bd.font};color:${brand.ink}">
${content}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  const bytes = new TextEncoder().encode(html).length;
  const attrs = (html.match(/style="[^"]*"/g) ?? []).reduce((a, x) => a + x.length, 0);
  const styles = new TextEncoder().encode(css).length + attrs - bd.itemStyleBytes;
  return { html, bytes, parts: { items: bd.itemBytes, styles, rest: Math.max(0, bytes - bd.itemBytes - styles) }, subject, preheader };
}

export const GMAIL_LIMIT = 102 * 1024;
