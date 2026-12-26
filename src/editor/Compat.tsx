import { useMemo } from 'react';
import type { ButtonBlock, EmailSettings, TableBlock } from '../core/types';
import { compileEmail, DEFAULT_EMAIL, GMAIL_LIMIT, WEB_SAFE } from '../core/email';
import { sizeReports, type EmailIssue } from '../core/emailLint';
import { locate } from '../core/tree';
import { Icon } from './Icon';
import { useCtx } from './Canvas';
import { useLint } from './EmailCanvas';
import { MiniInline, fieldOptions } from './MiniInline';
import { select, setUi, toast, update, updateBlock, useStore } from './store';

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

function setEmail(mut: (e: EmailSettings) => void, key?: string) {
  update((d) => {
    d.email = d.email ?? structuredClone(DEFAULT_EMAIL);
    mut(d.email);
  }, key);
}

function applyFix(i: EmailIssue) {
  const f = i.fix;
  if (!f) return;
  switch (f.kind) {
    case 'limit5':
      if (i.blockId) updateBlock<TableBlock>(i.blockId, (b) => void (b.limit = 5));
      toast('Tabela pokaże najwyżej 5 pozycji i dopisze „i jeszcze N”');
      return;
    case 'vml':
      if (i.blockId) updateBlock<ButtonBlock>(i.blockId, (b) => void (b.vml = true));
      toast('Dodano wersję VML, Outlook pokaże zaokrąglony przycisk');
      return;
    case 'dismiss':
      setEmail((e) => void (e.dismissed = [...new Set([...e.dismissed, i.id])]));
      return;
    case 'lightLogo':
      if (i.blockId) updateBlock(i.blockId, (b) => void (b.style = { ...b.style, darkColor: b.type === 'logo' ? '#A8D5BA' : '#ECECEC' }));
      toast('Dodano jasny kolor dla dark mode, zmienisz go w zakładce Styl');
      return;
    case 'fallback':
    case 'preheader':
      select(null);
      setUi({ mailSettings: true, inspectorTab: 'content' });
      return;
    case 'select':
      if (i.blockId) {
        select(i.blockId);
        setUi({ inspectorTab: 'content' });
      }
      return;
  }
}

function SizeBar() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const c = useMemo(() => compileEmail(doc, ctx), [doc, ctx]);
  const reports = useMemo(() => sizeReports(doc), [doc]);
  const pct = (n: number) => `${Math.min(100, (n / GMAIL_LIMIT) * 100)}%`;
  const over = c.bytes > GMAIL_LIMIT;
  return (
    <div className="size">
      <div className="size-h">
        <span>Rozmiar HTML</span>
        <span style={over ? { color: 'var(--err)' } : undefined}>
          {kb(c.bytes)} z 102 KB
        </span>
      </div>
      <div className={`bar3${over ? ' over' : ''}`}>
        <span style={{ width: pct(c.parts.items) }} />
        <span style={{ width: pct(c.parts.styles) }} />
        <span style={{ width: pct(c.parts.rest) }} />
      </div>
      <div className="size-l">
        <span>Pozycje {kb(c.parts.items)}</span>
        <span>Style {kb(c.parts.styles)}</span>
        <span>Reszta {kb(c.parts.rest)}</span>
      </div>
      {reports.length > 1 && (
        <div className="size-ds">
          {reports.map((r) => (
            <span key={r.dataset} style={{ display: 'contents' }}>
              <span>{r.dataset}</span>
              <span className={r.bytes > GMAIL_LIMIT ? 'o' : ''}>{kb(r.bytes)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function CompatPanel() {
  const doc = useStore((s) => s.doc);
  const selectedId = useStore((s) => s.selectedId);
  const issues = useLint(doc);
  return (
    <div className="compat">
      <SizeBar />
      {issues.length === 0 && (
        <div className="compat-ok">
          <b>Wszystko gra</b>
          Mail wygląda tak samo w Gmailu, Outlooku, Apple Mail i iOS Mail.
        </div>
      )}
      {issues.map((i, k) => (
        <div key={i.id} className={`issue ${i.severity}${i.blockId && i.blockId === selectedId ? ' cur' : ''}`}>
          <span className="num">{k + 1}</span>
          <div>
            <h4 onClick={() => i.blockId && locate(doc, i.blockId) && select(i.blockId)}>{i.title}</h4>
            <p>{i.body}</p>
            <div className="ft">
              <span>{i.clients}</span>
              {i.fix && (
                <button className="bt link" onClick={() => applyFix(i)}>
                  {i.fix.label}
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
      {doc.email?.dismissed.length ? (
        <div style={{ padding: '10px 16px' }}>
          <button className="bt link" onClick={() => setEmail((e) => void (e.dismissed = []))}>
            Pokaż ukryte ostrzeżenia ({doc.email.dismissed.length})
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function MailSettings() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const em = doc.email ?? DEFAULT_EMAIL;
  const opts = fieldOptions(doc);
  const brandSafe = WEB_SAFE.includes(doc.brand.font);
  return (
    <>
      <div className="sec">
        <div className="sh">Temat</div>
        <MiniInline content={em.subject} ctx={ctx} options={opts} onChange={(c) => setEmail((e) => void (e.subject = c), 'subject')} />
        <div className="sh">Tekst podglądu</div>
        <MiniInline content={em.preheader} ctx={ctx} options={opts} onChange={(c) => setEmail((e) => void (e.preheader = c), 'preheader')} />
        <p className="hint">Skrzynka pokazuje go obok tematu. Bez niego klient weźmie pierwsze słowa maila.</p>
      </div>
      <div className="sec">
        <div className="sh">Nadawca</div>
        <div className="rw">
          <span>Nazwa</span>
          <input className="fd w" value={em.fromName} onChange={(e) => setEmail((x) => void (x.fromName = e.target.value), 'fromName')} />
        </div>
        <div className="rw">
          <span>Adres</span>
          <input className="fd w" value={em.fromEmail} onChange={(e) => setEmail((x) => void (x.fromEmail = e.target.value), 'fromEmail')} />
        </div>
      </div>
      <div className="sec">
        <div className="sh">Układ</div>
        <div className="rw">
          <span>Szerokość</span>
          <span className="fd xs" style={{ width: 84 }}>
            <input
              type="number"
              min={480}
              max={720}
              value={em.width}
              onChange={(e) => setEmail((x) => void (x.width = Math.max(480, Math.min(720, Number(e.target.value) || 600))), 'width')}
              style={{ border: 0, background: 'none', width: '100%', outline: 'none' }}
            />
            <span style={{ color: 'var(--sub)' }}>px</span>
          </span>
        </div>
        <div className="rw">
          <span>Tło wokół karty</span>
          <span className="colorin">
            <input type="color" value={em.background} onChange={(e) => setEmail((x) => void (x.background = e.target.value), 'bg')} aria-label="Tło maila" />
          </span>
        </div>
        <div className="rw">
          <span>Font zastępczy</span>
          <select className="fd w" value={em.fallbackFont} onChange={(e) => setEmail((x) => void (x.fallbackFont = e.target.value as EmailSettings['fallbackFont']))}>
            {(['Arial', 'Helvetica', 'Georgia', 'Verdana'] as const).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
        <p className="hint">
          {brandSafe
            ? `${doc.brand.font} jest dostępny wszędzie, font zastępczy się nie przyda.`
            : `${doc.brand.font} zobaczą odbiorcy w Apple Mail i iOS Mail. Gmail i Outlook pokażą font zastępczy.`}
        </p>
      </div>
    </>
  );
}

export function MailInspector() {
  const tab = useStore((s) => s.ui.inspectorTab);
  const compat = tab === 'compat';
  return (
    <div className="rightp isl">
      <div className="ins-h">
        <Icon n="mail" />
        <input value="Mail" readOnly aria-label="Mail" />
        <span className="ty">Email</span>
      </div>
      <div className="tabs">
        <button className={!compat ? 'sel' : ''} onClick={() => setUi({ inspectorTab: 'content', mailSettings: true })}>
          Temat i podgląd
        </button>
        <button className={compat ? 'sel' : ''} onClick={() => setUi({ inspectorTab: 'compat' })}>
          Zgodność
        </button>
      </div>
      <div className="scroll">{compat ? <CompatPanel /> : <MailSettings />}</div>
    </div>
  );
}
