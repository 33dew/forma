import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { FormaDocument } from '../core/types';
import { compileEmail, DARK, DEFAULT_EMAIL, inlineText, WEB_SAFE } from '../core/email';
import { lintEmail, type EmailIssue } from '../core/emailLint';
import { walk, type Ctx } from '../core/resolve';
import { plural } from '../core/format';
import { BlockList, RenderProvider, brandVars } from '../render/Blocks';
import { Icon } from './Icon';
import { editorDecorations } from './Deco';
import { useCtx } from './Canvas';
import { select, setUi, useStore, type MailClient } from './store';

export const CLIENTS: { id: MailClient; label: string; match: string[] }[] = [
  { id: 'gmail', label: 'Gmail web', match: ['Gmail'] },
  { id: 'outlook', label: 'Outlook desktop', match: ['Outlook'] },
  { id: 'apple', label: 'Apple Mail', match: ['Apple'] },
  { id: 'ios', label: 'iOS Mail', match: ['iOS'] },
];

export function issuesFor(issues: EmailIssue[], client: MailClient, dark: boolean) {
  const m = CLIENTS.find((c) => c.id === client)!.match;
  return issues.filter((i) => {
    if (i.id.startsWith('dark:') && !dark) return false;
    return i.clients === 'Wszystkie' || m.some((x) => i.clients.includes(x));
  });
}

export function useLint(doc: FormaDocument) {
  return useMemo(() => (doc.target === 'email' ? lintEmail(doc) : []), [doc]);
}

function pinTarget(doc: FormaDocument, i: EmailIssue): string | undefined {
  if (i.blockId) return i.blockId;
  if (i.id === 'font') {
    let id: string | undefined;
    walk(doc.body, (b) => {
      if (!id && b.type === 'text' && (b.variant === 'body' || b.variant === 'strong')) id = b.id;
    });
    return id;
  }
  return undefined;
}

function stripOutside(html: string, re: RegExp): string {
  const parts = html.split(/(<!--\[if !mso\]><!-->[\s\S]*?<!--<!\[endif\]-->)/);
  return parts.map((p) => (p.startsWith('<!--[if !mso]>') ? p : p.replace(re, ''))).join('');
}

export function simulate(html: string, client: MailClient, dark: boolean): string {
  let out = html;
  const apple = client === 'apple' || client === 'ios';
  if (!apple) out = out.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '');
  if (client === 'outlook') {
    out = stripOutside(out, /border-radius:[^;"]*;?/g);
    out = out.replace(/background-image:[^;"]*;?/g, '').replace(/ background="[^"]*"/g, '');
  }
  const darkMedia = /@media \(prefers-color-scheme:dark\)\{([\s\S]*?\})\}\n/;
  if (dark && apple) out = out.replace(darkMedia, '$1\n');
  else out = out.replace(darkMedia, '');
  const extra: string[] = ['html,body{overflow:hidden}'];
  if (dark && client === 'outlook') {
    out = out.replace('<body ', '<body data-ogsc ');
    extra.push(`body,.bg{background:${DARK.bg}!important}.card{background:${DARK.card}!important}`);
  }
  if (dark && client === 'gmail') extra.push('html{filter:invert(1) hue-rotate(180deg)}img{filter:invert(1) hue-rotate(180deg)}');
  return out.replace('</head>', `<style>${extra.join('')}</style>\n</head>`);
}

function useCompiled(doc: FormaDocument, ctx: Ctx) {
  return useMemo(() => compileEmail(doc, ctx), [doc, ctx]);
}

function MailHead({ doc, ctx, onClick }: { doc: FormaDocument; ctx: Ctx; onClick?: () => void }) {
  const em = doc.email ?? DEFAULT_EMAIL;
  const subject = inlineText(ctx, em.subject).trim();
  return (
    <div className={`mail-head${onClick ? ' click' : ''}`} onMouseDown={onClick ? (e) => (e.stopPropagation(), onClick()) : undefined}>
      <div className="mh-subj">{subject || <span className="ph">Brak tematu</span>}</div>
      <div className="mh-from">
        {em.fromName}
        {em.fromEmail ? `, ${em.fromEmail}` : ''}
      </div>
    </div>
  );
}

function Frame({ html, width, onHeight }: { html: string; width: number; onHeight?: (h: number) => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(600);
  const measure = () => {
    const d = ref.current?.contentDocument;
    if (!d?.documentElement) return;
    const next = Math.max(d.documentElement.scrollHeight, d.body?.scrollHeight ?? 0);
    setH(next);
    onHeight?.(next);
  };
  return <iframe ref={ref} className="mail-frame" title="Podgląd maila" srcDoc={html} style={{ width, height: h }} onLoad={() => (measure(), setTimeout(measure, 250))} sandbox="allow-same-origin allow-popups" />;
}

export function ClientBar() {
  const client = useStore((s) => s.ui.client);
  const dark = useStore((s) => s.ui.mailDark);
  return (
    <div className="client-bar isl bar">
      <div className="seg">
        {CLIENTS.map((c) => (
          <button key={c.id} className={client === c.id ? 'sel' : ''} onClick={() => setUi({ client: c.id })}>
            {c.label}
          </button>
        ))}
      </div>
      <span className="vr" />
      <button className={`bt${dark ? ' on' : ''}`} onClick={() => setUi({ mailDark: !dark })} title="Przełącz jasny lub ciemny motyw klienta">
        <Icon n={dark ? 'moon' : 'sun'} />
        {dark ? 'Ciemny' : 'Jasny'}
      </button>
    </div>
  );
}

function Pins({ card, doc, issues }: { card: HTMLDivElement | null; doc: FormaDocument; issues: EmailIssue[] }) {
  const [pins, setPins] = useState<{ n: number; id: string; sev: string; top: number; left: number; blockId: string }[]>([]);
  useLayoutEffect(() => {
    if (!card) return;
    const cr = card.getBoundingClientRect();
    const z = cr.width / card.offsetWidth || 1;
    const used = new Map<string, number>();
    const next = issues.flatMap((i, k) => {
      const bid = pinTarget(doc, i);
      if (!bid) return [];
      const el = card.querySelector<HTMLElement>(`[data-bid="${bid}"]`);
      if (!el) return [];
      const target = (el.querySelector('.btn') as HTMLElement | null) ?? (el.querySelector('.logo-title') as HTMLElement | null) ?? el;
      const r = target.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const stack = used.get(bid) ?? 0;
      used.set(bid, stack + 1);
      const inline = target !== el;
      const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0;
      const top = inline ? (r.top - cr.top) / z - 9 : (er.top - cr.top) / z + padTop + 4;
      const left = inline ? (r.right - cr.left) / z + 6 + stack * 24 : (er.right - cr.left) / z - 22 - stack * 24;
      return [{ n: k + 1, id: i.id, sev: i.severity, top, left, blockId: bid }];
    });
    setPins((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });
  return (
    <>
      {pins.map((p) => (
        <button
          key={p.id}
          className={`pin ${p.sev}`}
          style={{ top: p.top, left: p.left }}
          title={issues[p.n - 1]?.title}
          onMouseDown={(e) => {
            e.stopPropagation();
            select(p.blockId);
            setUi({ inspectorTab: 'compat', right: true, mailSettings: false });
          }}
        >
          {p.n}
        </button>
      ))}
    </>
  );
}

function darkCss(doc: FormaDocument): string {
  const rules: string[] = [];
  walk(doc.body, (b) => {
    if (b.style?.darkColor) rules.push(`.mail.dk [data-bid="${b.id}"] .tx,.mail.dk [data-bid="${b.id}"] .logo-title{color:${b.style.darkColor}!important}`);
  });
  return rules.join('');
}

export function EditMail({ doc, ctx }: { doc: FormaDocument; ctx: Ctx }) {
  const issues = useLint(doc);
  const ui = useStore((s) => s.ui);
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const em = doc.email ?? DEFAULT_EMAIL;
  const options = useMemo(() => ({ mode: 'edit' as const, vals: ui.vals, deco: editorDecorations }), [ui.vals]);
  const client = ui.client;
  const narrow = client === 'ios';
  const fallback = !WEB_SAFE.includes(doc.brand.font) && (client === 'gmail' || client === 'outlook');
  const vars: CSSProperties = {
    ...brandVars(doc.brand),
    ...(fallback ? { ['--b-font' as string]: `${em.fallbackFont}, sans-serif` } : {}),
    ['--mail-bg' as string]: ui.mailDark ? DARK.bg : em.background,
  };
  const width = narrow ? 375 : (em.width || 600) + 60;
  return (
    <div className={`mail cl-${client}${ui.mailDark ? ' dk' : ''}`} style={{ ['--mail-bg' as string]: vars['--mail-bg' as keyof CSSProperties], width } as CSSProperties}>
      <style>{darkCss(doc)}</style>
      <MailHead doc={doc} ctx={ctx} onClick={() => (select(null), setUi({ mailSettings: true, right: true }))} />
      <div className="mail-bg">
        <div className="mail-card paper" ref={setCard} style={vars}>
          <RenderProvider value={options}>
            <BlockList blocks={doc.body} ctx={ctx} />
          </RenderProvider>
          {!doc.body.length && <div className="emptyzone">Pusty mail. Wstaw blok przez ⌘K albo przeciągnij pole z panelu Dane.</div>}
          <Pins card={card} doc={doc} issues={issues} />
        </div>
      </div>
    </div>
  );
}

function PreviewMail({ doc, ctx, client, dark, html, scale = 1, extraHead }: { doc: FormaDocument; ctx: Ctx; client: MailClient; dark: boolean; html: string; scale?: number; extraHead?: ReactNode }) {
  const em = doc.email ?? DEFAULT_EMAIL;
  const width = client === 'ios' ? 375 : (em.width || 600) + 60;
  const sim = useMemo(() => simulate(html, client, dark), [html, client, dark]);
  return (
    <div className="mail-col" style={{ width: width * scale }}>
      {extraHead}
      <div className={`mail preview${dark ? ' dk' : ''}`} style={{ width, zoom: scale } as CSSProperties}>
        <MailHead doc={doc} ctx={ctx} />
        <Frame html={sim} width={width} />
      </div>
    </div>
  );
}

const SPLIT: { client: MailClient; dark: boolean }[] = [
  { client: 'outlook', dark: false },
  { client: 'apple', dark: true },
  { client: 'ios', dark: true },
];

function caption(list: EmailIssue[]): string {
  if (!list.length) return 'Bez problemów w tym kliencie.';
  return list
    .map((i) => i.title)
    .slice(0, 3)
    .join('. ')
    .concat('.');
}

export function EmailCanvas() {
  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const ctx = useCtx();
  const issues = useLint(doc);
  const compiled = useCompiled(doc, ctx);
  const [vw, setVw] = useState(() => window.innerWidth);
  useLayoutEffect(() => {
    const h = () => setVw(window.innerWidth);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  if (ui.mode === 'split') {
    const colW = (vw - 120) / 3;
    return (
      <div className="canvas">
        <div className="mail-split">
          {SPLIT.map((s) => {
            const list = issuesFor(issues, s.client, s.dark);
            const scale = Math.min(1, colW / ((doc.email?.width ?? 600) + 60));
            const label = `${CLIENTS.find((c) => c.id === s.client)!.label}${s.dark ? ', dark mode' : ''}`;
            return (
              <div key={s.client} className="split-col" style={{ width: colW }}>
                <div className="split-h">
                  <Icon n={s.dark ? 'moon' : 'sun'} />
                  {label}
                  {list.length > 0 && (
                    <span className={`cnt ${list.some((i) => i.severity === 'err') ? 'err' : 'warn'}`}>
                      {list.length} {plural(list.length, ['problem', 'problemy', 'problemów'])}
                    </span>
                  )}
                </div>
                <PreviewMail doc={doc} ctx={ctx} client={s.client} dark={s.dark} html={compiled.html} scale={scale} />
                <p className="split-cap">{caption(list)}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const stageClass = `stage mail-stage preview noleft noright`;
  return (
    <>
      <div className="canvas" tabIndex={-1}>
        <div className={stageClass}>
          <div className="zoomer" style={{ zoom: ui.zoom } as CSSProperties}>
            <PreviewMail doc={doc} ctx={ctx} client={ui.client} dark={ui.mailDark} html={compiled.html} />
          </div>
        </div>
      </div>
      <div className="bot-c top">
        <ClientBar />
      </div>
    </>
  );
}
