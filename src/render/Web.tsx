import type { CSSProperties } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { FormaDocument } from '../core/types';
import type { Ctx } from '../core/resolve';
import { mediaCss, type Bp } from '../core/web';
import { inlineText } from '../core/email';
import { BlockList, RenderProvider, brandVars, type RenderOptions } from './Blocks';
import webCss from '../styles/web.css?raw';
import fontsCss from '../styles/fonts.css?raw';

const FONT_URLS = import.meta.glob('../styles/fonts/*.woff2', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

function localFonts(): string {
  const origin = typeof location !== 'undefined' ? location.origin : '';
  return fontsCss.replace(/url\(\.\/fonts\/([^)]+)\)/g, (m, f: string) => {
    const u = FONT_URLS[`../styles/fonts/${f}`];
    return u ? `url(${u.startsWith('http') ? u : origin + u})` : m;
  });
}

const WEB_SAFE = ['Arial', 'Helvetica', 'Georgia', 'Verdana', 'Times New Roman', 'Tahoma', 'Trebuchet MS'];

export function WebPage({ doc, ctx, options, bp }: { doc: FormaDocument; ctx: Ctx; options: RenderOptions; bp: Bp }) {
  return (
    <RenderProvider value={{ ...options, bp }}>
      <div className={`web bp-${bp}`} style={brandVars(doc.brand) as CSSProperties}>
        <BlockList blocks={doc.body} ctx={ctx} />
      </div>
    </RenderProvider>
  );
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function exportWebHtml(doc: FormaDocument, ctx: Ctx, opts: { local?: boolean } = {}): string {
  const body = renderToStaticMarkup(
    <RenderProvider value={{ mode: 'view', vals: true, bp: 'desktop' }}>
      <div className="web bp-desktop" style={brandVars(doc.brand) as CSSProperties}>
        <BlockList blocks={doc.body} ctx={ctx} />
      </div>
    </RenderProvider>,
  );
  const title = doc.body.find((b) => b.type === 'nav');
  const name = title && title.type === 'nav' ? inlineText(ctx, title.title) : doc.title;
  const fonts = opts.local ? localFonts() : '';
  const google = !opts.local && !WEB_SAFE.includes(doc.brand.font) ? `<link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(doc.brand.font).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap" rel="stylesheet">\n` : '';
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)}</title>
${google}<style>
${fonts}
html,body{margin:0;padding:0}
${webCss}
${mediaCss(doc)}
</style>
</head>
<body>
${body}
</body>
</html>`;
}
