import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormaDocument } from '../core/types';
import type { Ctx } from '../core/resolve';
import { BPS, overrideCount, type Bp } from '../core/web';
import { plural } from '../core/format';
import { WebPage, exportWebHtml } from '../render/Web';
import { Icon } from './Icon';
import { editorDecorations } from './Deco';
import { useCtx } from './Canvas';
import { select, setUi, useStore } from './store';

const ICON: Record<Bp, string> = { desktop: 'desk', tablet: 'tabl', mobile: 'phon' };

export function BpBar() {
  const bp = useStore((s) => s.ui.bp);
  return (
    <div className="client-bar isl bar">
      <div className="seg">
        {BPS.map((b) => (
          <button key={b.id} className={bp === b.id ? 'sel' : ''} onClick={() => setUi({ bp: b.id })}>
            <Icon n={ICON[b.id]} s />
            {b.label}
          </button>
        ))}
      </div>
      <span className="vr" />
      <span className="bp-note">{bp === 'desktop' ? 'Desktop to styl bazowy dla mniejszych ekranów' : 'Zmiany trafią tylko do aktywnego ekranu'}</span>
    </div>
  );
}

function frameLabel(b: (typeof BPS)[number]) {
  return b.id === 'desktop' ? `${b.label}, od ${b.width}` : `${b.label}, ${b.width}`;
}

export function webFit(vw: number, left: boolean, right: boolean) {
  const total = BPS.reduce((a, b) => a + b.width, 0) + (BPS.length - 1) * 48;
  return (vw - (left ? 310 : 50) - (right ? 330 : 50)) / total;
}

export function WebFrames({ doc, ctx }: { doc: FormaDocument; ctx: Ctx }) {
  const ui = useStore((s) => s.ui);
  const active = useMemo(() => ({ mode: 'edit' as const, vals: ui.vals, deco: editorDecorations }), [ui.vals]);
  const passive = useMemo(() => ({ mode: 'edit' as const, vals: ui.vals }), [ui.vals]);
  return (
    <div className="wframes">
      {BPS.map((b) => {
        const on = ui.bp === b.id;
        const n = b.id === 'desktop' ? 0 : overrideCount(doc, b.id);
        return (
          <div key={b.id} className="wcol" style={{ width: b.width }}>
            <div className={`wlabel${on ? ' on' : ''}`} onMouseDown={(e) => (e.stopPropagation(), setUi({ bp: b.id }))}>
              <span>
                <Icon n={ICON[b.id]} s />
                {frameLabel(b)}
              </span>
              <span className="ov">{b.id === 'desktop' ? 'styl bazowy' : n ? `● ${n} ${plural(n, ['nadpisanie', 'nadpisania', 'nadpisań'])}` : 'bez nadpisań'}</span>
            </div>
            <div
              className={`wframe${on ? ' on' : ''}`}
              onMouseDownCapture={
                on
                  ? undefined
                  : (e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      const bid = (e.target as HTMLElement).closest('[data-bid]')?.getAttribute('data-bid');
                      setUi({ bp: b.id });
                      select(bid ?? null);
                    }
              }
            >
              <WebPage doc={doc} ctx={ctx} options={on ? active : passive} bp={b.id} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Frame({ html, width, scale }: { html: string; width: number; scale: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(800);
  const measure = () => {
    const d = ref.current?.contentDocument;
    if (d?.documentElement) setH(d.documentElement.scrollHeight);
  };
  return (
    <div className="wframe preview" style={{ width: width * scale, height: h * scale }}>
      <iframe
        ref={ref}
        title="Podgląd strony"
        srcDoc={html}
        style={{ width, height: h, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        onLoad={() => (measure(), setTimeout(measure, 300))}
        sandbox="allow-same-origin"
      />
    </div>
  );
}

export function WebPreview() {
  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const ctx = useCtx();
  const html = useMemo(() => exportWebHtml(doc, ctx, { local: true }), [doc, ctx]);
  const [vw, setVw] = useState(() => window.innerWidth);
  useLayoutEffect(() => {
    const h = () => setVw(window.innerWidth);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);
  if (ui.mode === 'split') {
    const scale = Math.min(1, webFit(vw, false, false));
    return (
      <div className="canvas">
        <div className="wsplit">
          {BPS.map((b) => (
            <div key={b.id} className="wcol">
              <div className="wlabel">
                <span>
                  <Icon n={ICON[b.id]} s />
                  {frameLabel(b)}
                </span>
                <span className="ov">HTML z media queries</span>
              </div>
              <Frame html={html} width={b.width} scale={scale} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  const b = BPS.find((x) => x.id === ui.bp)!;
  const scale = Math.min(1, (vw - 80) / b.width);
  return (
    <>
      <div className="canvas">
        <div className="wsplit single">
          <div className="wcol">
            <div className="wlabel">
              <span>
                <Icon n={ICON[b.id]} s />
                {frameLabel(b)}
              </span>
              <span className="ov">{Math.round(scale * 100)}%</span>
            </div>
            <Frame html={html} width={b.width} scale={scale} />
          </div>
        </div>
      </div>
      <div className="bot-c top">
        <BpBar />
      </div>
    </>
  );
}
