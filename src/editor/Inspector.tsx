import { useState } from 'react';
import type { Block, BlockStyle, ButtonBlock, ColumnsBlock, ImageBlock, NavBlock, CondOp, Condition, Inline, LogoBlock, QrBlock, SpacerBlock, TableBlock, TableColumn, TextBlock } from '../core/types';
import { TYPE_ICON, TYPE_LABEL, blockLabel, locate } from '../core/tree';
import { createCtx, evalCondition, evalSource, flattenSchema, resolveFx, tryEval, walk, type Ctx } from '../core/resolve';
import { formatByType } from '../core/format';
import { col, text, t, uid } from '../core/build';
import { Icon } from './Icon';
import { useCtx } from './Canvas';
import { VARIANTS } from './Deco';
import { FieldSelect, MiniInline, fieldOptions } from './MiniInline';
import { setUi, startEditing, update, updateBlock, useStore, type InspectorTab } from './store';
import { CompatPanel, MailInspector } from './Compat';
import { WebStyleTable } from './WebStyle';
import { effStyle, setStyle } from '../core/web';

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'content', label: 'Treść' },
  { id: 'style', label: 'Styl' },
  { id: 'data', label: 'Dane' },
  { id: 'cond', label: 'Warunki' },
];
const EMAIL_TABS: { id: InspectorTab; label: string }[] = [...TABS, { id: 'compat', label: 'Zgodność' }];

function ColorRow({ label, value, fallback, onChange, clear = 'domyślny' }: { label: string; value: string | undefined; fallback: string; onChange: (v: string | undefined) => void; clear?: string }) {
  return (
    <div className="rw">
      <span>{label}</span>
      <span className="colorin">
        {value && (
          <button className="bt link" onClick={() => onChange(undefined)}>
            {clear}
          </button>
        )}
        <input type="color" value={value ?? fallback} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      </span>
    </div>
  );
}

function readImage(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

function Seg<T extends string>({ value, options, onChange, lg }: { value: T; options: { id: T; label: React.ReactNode; title?: string }[]; onChange: (v: T) => void; lg?: boolean }) {
  return (
    <div className={`seg${lg ? ' lg' : ''}`}>
      {options.map((o) => (
        <button key={o.id} className={o.id === value ? 'sel' : ''} onClick={() => onChange(o.id)} title={o.title}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className="rw" style={{ width: '100%' }} onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <span>{label}</span>
      <span className={`sw${on ? ' y' : ''}`} />
    </button>
  );
}

function Num({ value, onChange, min = 0, max = 400, suffix = 'px' }: { value: number | undefined; onChange: (v: number) => void; min?: number; max?: number; suffix?: string }) {
  return (
    <span className="fd xs" style={{ width: 84 }}>
      <input
        type="number"
        value={value ?? 0}
        min={min}
        max={max}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
        style={{ border: 0, background: 'none', width: '100%', outline: 'none' }}
      />
      <span style={{ color: 'var(--sub)' }}>{suffix}</span>
    </span>
  );
}


function ContentTab({ block, ctx }: { block: Block; ctx: Ctx }) {
  const doc = useStore((s) => s.doc);
  const opts = fieldOptions(doc);
  switch (block.type) {
    case 'text':
      return (
        <>
          <div className="sec">
            <div className="rw">
              <span>Styl tekstu</span>
              <select className="fd w" value={block.variant} onChange={(e) => updateBlock<TextBlock>(block.id, (b) => void (b.variant = e.target.value as TextBlock['variant']))}>
                {VARIANTS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="sec">
            <div className="sh">
              Treść
              <button className="bt link" onClick={() => startEditing(block.id)}>
                Edytuj na płótnie
              </button>
            </div>
            <MiniInline content={block.content} ctx={ctx} options={opts} onChange={(c) => updateBlock<TextBlock>(block.id, (b) => void (b.content = c), `mini:${block.id}`)} />
            <p className="hint">Przeciągnij pole z panelu Dane albo wpisz „{'{{'}” podczas edycji na płótnie.</p>
          </div>
        </>
      );
    case 'table':
      return <TableColumns block={block} ctx={ctx} />;
    case 'columns':
      return <ColumnsContent block={block} />;
    case 'logo':
      return (
        <div className="sec">
          <div className="sh">Nazwa</div>
          <MiniInline content={block.title} ctx={ctx} options={opts} onChange={(c) => updateBlock<LogoBlock>(block.id, (b) => void (b.title = c), `logo:${block.id}`)} />
          <div className="sh">Podpis</div>
          <MiniInline content={block.subtitle} ctx={ctx} options={opts} onChange={(c) => updateBlock<LogoBlock>(block.id, (b) => void (b.subtitle = c), `logo2:${block.id}`)} />
          <p className="hint">Kolor znaku ustawisz w zakładce Marka.</p>
        </div>
      );
    case 'qr':
      return (
        <div className="sec">
          <div className="rw">
            <span>Zawartość kodu</span>
            <FieldSelect className="fd w" options={opts.filter((o) => o.node.t === 'var')} value={block.value} onChange={(v) => updateBlock<QrBlock>(block.id, (b) => void (b.value = v))} />
          </div>
          <div className="sh">Etykieta</div>
          <MiniInline content={block.label} ctx={ctx} options={opts} onChange={(c) => updateBlock<QrBlock>(block.id, (b) => void (b.label = c), `qr1:${block.id}`)} />
          <div className="sh">Podpis</div>
          <MiniInline content={block.caption} ctx={ctx} options={opts} onChange={(c) => updateBlock<QrBlock>(block.id, (b) => void (b.caption = c), `qr2:${block.id}`)} />
        </div>
      );
    case 'spacer':
      return (
        <div className="sec">
          <div className="rw">
            <span>Wysokość</span>
            <Num value={block.height} min={2} max={400} onChange={(v) => updateBlock<SpacerBlock>(block.id, (b) => void (b.height = v), `sp:${block.id}`)} />
          </div>
        </div>
      );
    case 'section':
      return (
        <div className="sec">
          <div className="sh">Sekcja</div>
          <p className="hint">
            Zawiera {block.children.length} {block.children.length === 1 ? 'blok' : 'bloków'}. Ramkę i odstępy ustawisz w zakładce Styl, a widoczność w zakładce Warunki.
          </p>
        </div>
      );
    case 'divider':
      return (
        <div className="sec">
          <p className="hint">Linia ma kolor „Linie” z zakładki Marka.</p>
        </div>
      );
    case 'button': {
      const links = opts.filter((o) => o.node.t === 'var');
      const isField = links.some((o) => o.node.t === 'var' && o.node.path === block.href);
      return (
        <div className="sec">
          <div className="sh">Napis</div>
          <MiniInline content={block.label} ctx={ctx} options={opts} onChange={(c) => updateBlock<ButtonBlock>(block.id, (b) => void (b.label = c), `btn:${block.id}`)} />
          <div className="rw">
            <span>Link z pola</span>
            <FieldSelect className="fd w" options={links} value={isField ? block.href : ''} onChange={(v) => updateBlock<ButtonBlock>(block.id, (b) => void (b.href = v))} />
          </div>
          <div className="rw">
            <span>albo adres</span>
            <input className="fd w" placeholder="https://" value={isField ? '' : block.href} onChange={(e) => updateBlock<ButtonBlock>(block.id, (b) => void (b.href = e.target.value), `href:${block.id}`)} />
          </div>
          <div className="rw">
            <span>Wygląd</span>
            <Seg
              value={block.variant ?? 'solid'}
              options={[
                { id: 'solid', label: 'Pełny' },
                { id: 'outline', label: 'Obrys' },
              ]}
              onChange={(v) => updateBlock<ButtonBlock>(block.id, (b) => void (b.variant = v))}
            />
          </div>
          <Toggle label="Na całą szerokość" on={!!block.full} onChange={(v) => updateBlock<ButtonBlock>(block.id, (b) => void (b.full = v))} />
          <Toggle label="Wersja VML dla Outlooka" on={!!block.vml} onChange={(v) => updateBlock<ButtonBlock>(block.id, (b) => void (b.vml = v))} />
          <p className="hint">VML rysuje zaokrąglony przycisk w Outlooku na Windows. Pozostałe klienty używają zwykłego HTML.</p>
        </div>
      );
    }
    case 'nav':
      return (
        <div className="sec">
          <div className="sh">Nazwa</div>
          <MiniInline content={block.title} ctx={ctx} options={opts} onChange={(c) => updateBlock<NavBlock>(block.id, (b) => void (b.title = c), `nav:${block.id}`)} />
          <div className="sh">Linki</div>
          {block.links.map((l, i) => (
            <div className="rw" key={i}>
              <input className="fd w" value={l} onChange={(e) => updateBlock<NavBlock>(block.id, (b) => void (b.links[i] = e.target.value), `navl:${block.id}:${i}`)} aria-label={`Link ${i + 1}`} />
              <button className="ib" title="Usuń link" onClick={() => updateBlock<NavBlock>(block.id, (b) => void b.links.splice(i, 1))}>
                <Icon n="x" s />
              </button>
            </div>
          ))}
          <button className="bt link" onClick={() => updateBlock<NavBlock>(block.id, (b) => void b.links.push('Nowy link'))}>
            <Icon n="plus" />
            Dodaj link
          </button>
          <p className="hint">Na telefonie linki chowają się pod przyciskiem „Menu”.</p>
        </div>
      );
    case 'image':
      return (
        <div className="sec">
          <div className="sh">Obraz</div>
          <div className="rw">
            <span>Adres</span>
            <input className="fd w" placeholder="https://…/logo.png" value={block.src.startsWith('data:') ? '(wgrany plik)' : block.src} onChange={(e) => updateBlock<ImageBlock>(block.id, (b) => void (b.src = e.target.value), `src:${block.id}`)} />
          </div>
          <div className="rw">
            <span>Plik</span>
            <label className="bt link" style={{ cursor: 'pointer' }}>
              Wgraj z dysku
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const url = await readImage(f);
                    updateBlock<ImageBlock>(block.id, (b) => void (b.src = url));
                  }
                }}
              />
            </label>
          </div>
          <div className="rw">
            <span>Tekst alternatywny</span>
            <input className="fd w" value={block.alt} onChange={(e) => updateBlock<ImageBlock>(block.id, (b) => void (b.alt = e.target.value), `alt:${block.id}`)} />
          </div>
          <div className="rw">
            <span>Szerokość</span>
            <Num value={block.width} min={16} max={720} onChange={(v) => updateBlock<ImageBlock>(block.id, (b) => void (b.width = v), `iw:${block.id}`)} />
          </div>
          <div className="rw">
            <span>Link</span>
            <input className="fd w" placeholder="https://" value={block.href ?? ''} onChange={(e) => updateBlock<ImageBlock>(block.id, (b) => void (b.href = e.target.value || undefined), `ih:${block.id}`)} />
          </div>
          {block.src.startsWith('data:') && <p className="hint">Wgrany plik trafi do HTML jako data URI. Gmail takich obrazów nie pokazuje, w produkcji podaj adres https.</p>}
        </div>
      );
  }
}

function TableColumns({ block, ctx }: { block: TableBlock; ctx: Ctx }) {
  const doc = useStore((s) => s.doc);
  const [open, setOpen] = useState<string | null>(null);
  const opts = fieldOptions(doc, block.itemName, block.source);
  const items = evalSource(ctx, block.source);
  const rowCtx = items.length ? { ...ctx, ...withItemCtx(ctx, block, items[0]) } : ctx;
  const upd = (mut: (b: TableBlock) => void, key?: string) => updateBlock<TableBlock>(block.id, mut, key);
  return (
    <>
      <div className="sec">
        <div className="sh">
          Kolumny
          <button
            className="ib"
            title="Dodaj kolumnę"
            onClick={() => {
              const c = col('Nowa kolumna', [{ t: 'text', v: '' }], 'left', 1);
              upd((b) => void b.columns.push(c));
              setOpen(c.id);
            }}
          >
            <Icon n="plus" />
          </button>
        </div>
        {block.columns.map((c, i) => (
          <div key={c.id}>
            <div className={`colrow${open === c.id ? ' open' : ''}`}>
              <span className="grip" title="Kolejność">
                <Icon n="grip" s />
              </span>
              <input value={c.header} onChange={(e) => upd((b) => void (b.columns[i].header = e.target.value), `colh:${c.id}`)} aria-label="Nagłówek kolumny" />
              <button onClick={() => setOpen(open === c.id ? null : c.id)} title="Zawartość komórki" style={{ display: 'flex', gap: 3, maxWidth: 110, overflow: 'hidden' }}>
                {cellSummary(c, doc, block)}
              </button>
              <button className="ib" style={{ width: 22, height: 22 }} onClick={() => setOpen(open === c.id ? null : c.id)} aria-label="Szczegóły">
                <Icon n="chev" s />
              </button>
            </div>
            {open === c.id && (
              <div className="coled">
                <MiniInline content={c.cell} ctx={rowCtx} options={opts} onChange={(cell) => upd((b) => void (b.columns[i].cell = cell), `cell:${c.id}`)} />
                <div className="rw">
                  <span>Wyrównanie</span>
                  <Seg
                    value={c.align}
                    options={[
                      { id: 'left', label: 'Lewo' },
                      { id: 'center', label: 'Środek' },
                      { id: 'right', label: 'Prawo' },
                    ]}
                    onChange={(v) => upd((b) => void (b.columns[i].align = v))}
                  />
                </div>
                <div className="rw">
                  <span>Szerokość</span>
                  <Num value={Math.round(c.width * 10)} min={1} max={100} suffix="cz." onChange={(v) => upd((b) => void (b.columns[i].width = v / 10), `colw:${c.id}`)} />
                </div>
                <div className="rw">
                  <span />
                  <span style={{ display: 'flex', gap: 2 }}>
                    <button className="ib" disabled={i === 0} onClick={() => upd((b) => void b.columns.splice(i - 1, 0, b.columns.splice(i, 1)[0]))} title="W lewo">
                      <Icon n="up" s />
                    </button>
                    <button
                      className="ib"
                      disabled={i === block.columns.length - 1}
                      onClick={() => upd((b) => void b.columns.splice(i + 1, 0, b.columns.splice(i, 1)[0]))}
                      title="W prawo"
                    >
                      <Icon n="down" s />
                    </button>
                    <button className="bt danger" onClick={() => upd((b) => void b.columns.splice(i, 1))}>
                      <Icon n="trash" s />
                      Usuń
                    </button>
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="sec">
        <Toggle
          label="Wiersz podsumowania"
          on={!!block.footer}
          onChange={(on) => upd((b) => void (b.footer = on ? { label: 'Razem', cells: {} } : undefined))}
        />
        {block.footer && (
          <>
            <div className="rw">
              <span>Etykieta</span>
              <input className="fd w" value={block.footer.label} onChange={(e) => upd((b) => void (b.footer!.label = e.target.value), `fl:${block.id}`)} />
            </div>
            {block.columns.slice(1).map((c, k) => (
              <div key={c.id} className="rw" style={{ alignItems: 'flex-start' }}>
                <span style={{ paddingTop: 5 }}>{c.header}</span>
                <div style={{ width: 168 }}>
                  <MiniInline
                    content={block.footer!.cells[String(k + 1)] ?? []}
                    ctx={ctx}
                    options={fieldOptions(doc)}
                    onChange={(cell) => upd((b) => void (b.footer!.cells[String(k + 1)] = cell), `fc:${c.id}`)}
                  />
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      <div className="sec">
        <div className="sh">Gdy brak elementów</div>
        <select className="fd" value={block.whenEmpty} onChange={(e) => upd((b) => void (b.whenEmpty = e.target.value as TableBlock['whenEmpty']))}>
          <option value="hide">Ukryj całą tabelę</option>
          <option value="message">Pokaż pustą tabelę</option>
        </select>
      </div>
    </>
  );
}

function withItemCtx(ctx: Ctx, block: TableBlock, item: unknown): Partial<Ctx> {
  const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
  const base = ctx.scope;
  return {
    aliases: { ...ctx.aliases, [block.itemName]: block.source },
    scope: {
      has: (n) => n === block.itemName || n === 'index' || base.has(n),
      get: (n) => (n === block.itemName ? obj : n === 'index' ? 1 : (obj[n] ?? base.get(n))),
    },
  };
}

function cellSummary(c: TableColumn, doc: import('../core/types').FormaDocument, block: TableBlock) {
  const fields = flattenSchema(doc.schema);
  const fieldLabel = (path: string) => {
    const [head, ...rest] = path.split('.');
    if (head === block.itemName && rest.length) return fields.find((f) => f.path === `${block.source}[].${rest.join('.')}`)?.label ?? path;
    return fields.find((f) => f.path === path)?.label ?? path;
  };
  return c.cell.slice(0, 2).map((n, k) => {
    if (n.t === 'text') return n.v.trim() ? <span key={k}>{n.v.trim()}</span> : null;
    const label =
      n.t === 'var'
        ? n.path === 'index'
          ? 'auto'
          : fieldLabel(n.path)
        : n.t === 'fx'
          ? doc.computed.find((x) => x.id === n.id)?.label ?? n.id
          : n.t === 'expr'
            ? n.label
            : 'strona';
    if (n.t === 'var' && n.path === 'index') return <span key={k} style={{ color: 'var(--sub)' }}>automatycznie</span>;
    return (
      <span key={k} className={`chip${n.t === 'fx' || n.t === 'expr' ? ' f' : ''}`} style={{ cursor: 'pointer', height: 20 }}>
        {label}
      </span>
    );
  });
}

function ColumnsContent({ block }: { block: ColumnsBlock }) {
  const upd = (mut: (b: ColumnsBlock) => void, key?: string) => updateBlock<ColumnsBlock>(block.id, mut, key);
  return (
    <div className="sec">
      <div className="sh">
        Kolumny
        <span style={{ display: 'flex', gap: 2 }}>
          <button
            className="ib"
            disabled={block.columns.length <= 1}
            title="Usuń ostatnią kolumnę"
            onClick={() =>
              upd((b) => {
                const last = b.columns.pop()!;
                b.columns[b.columns.length - 1].push(...last);
                b.widths.pop();
              })
            }
          >
            <Icon n="minus" />
          </button>
          <button
            className="ib"
            disabled={block.columns.length >= 6}
            title="Dodaj kolumnę"
            onClick={() =>
              upd((b) => {
                b.columns.push([text('body', [t('Nowa kolumna')])]);
                b.widths.push(1);
              })
            }
          >
            <Icon n="plus" />
          </button>
        </span>
      </div>
      {block.widths.map((w, i) => (
        <div className="rw" key={i}>
          <span>
            Kolumna {i + 1} · {block.columns[i]?.length ?? 0} {(block.columns[i]?.length ?? 0) === 1 ? 'blok' : 'bloki'}
          </span>
          <Num value={Math.round(w * 10)} min={1} max={100} suffix="cz." onChange={(v) => upd((b) => void (b.widths[i] = v / 10), `cw:${block.id}:${i}`)} />
        </div>
      ))}
      <div className="rw">
        <span>Odstęp między</span>
        <Num value={block.style?.gap ?? 24} max={120} onChange={(v) => upd((b) => void (b.style = { ...b.style, gap: v }), `gap:${block.id}`)} />
      </div>
    </div>
  );
}

function StyleTab({ block }: { block: Block }) {
  const email = useStore((s) => s.doc.target === 'email');
  const web = useStore((s) => s.doc.target === 'web');
  const bp = useStore((s) => (s.doc.target === 'web' ? s.ui.bp : 'desktop'));
  const brand = useStore((s) => s.doc.brand);
  const s = effStyle(block.style, bp);
  const setS = (patch: Partial<BlockStyle>, key: string) => updateBlock(block.id, (b) => setStyle(b, bp, patch), `st:${block.id}:${bp}:${key}`);
  const boxy = block.type === 'section' || block.type === 'columns';
  return (
    <>
      {web && <WebStyleTable block={block} />}
      {(block.type === 'button' || block.type === 'image') && (
        <div className="sec">
          <div className="sh">{block.type === 'button' ? 'Przycisk' : 'Obraz'}</div>
          <div className="rw">
            <span>Wyrównanie</span>
            <Seg
              value={s.align ?? 'left'}
              options={[
                { id: 'left', label: 'Lewo' },
                { id: 'center', label: 'Środek' },
                { id: 'right', label: 'Prawo' },
              ]}
              onChange={(v) => setS({ align: v }, 'align')}
            />
          </div>
          {block.type === 'button' && (
            <>
              <ColorRow label="Tło" value={s.background} fallback={brand.accent} onChange={(v) => setS({ background: v }, 'bg')} clear="z marki" />
              <ColorRow label="Napis" value={s.color} fallback="#ffffff" onChange={(v) => setS({ color: v }, 'color')} />
            </>
          )}
          <div className="rw">
            <span>Zaokrąglenie</span>
            <Num value={s.radius} max={40} onChange={(v) => setS({ radius: v || undefined }, 'radius')} />
          </div>
        </div>
      )}
      {email && (block.type === 'text' || block.type === 'logo') && (
        <div className="sec">
          <div className="sh">Dark mode</div>
          <ColorRow label="Kolor w dark mode" value={s.darkColor} fallback="#ececec" onChange={(v) => setS({ darkColor: v }, 'dark')} clear="automatyczny" />
          <p className="hint">Apple Mail i iOS Mail użyją tego koloru, gdy odbiorca ma ciemny motyw.</p>
        </div>
      )}
      {(block.type === 'text' || block.type === 'section' || block.type === 'columns') && (
        <div className="sec">
          <div className="sh">Tekst</div>
          <div className="rw">
            <span>Wyrównanie</span>
            <Seg
              value={s.align ?? 'left'}
              options={[
                { id: 'left', label: 'Lewo' },
                { id: 'center', label: 'Środek' },
                { id: 'right', label: 'Prawo' },
              ]}
              onChange={(v) => setS({ align: v }, 'align')}
            />
          </div>
          <div className="rw">
            <span>Kolor</span>
            <span className="colorin">
              {s.color && (
                <button className="bt link" onClick={() => setS({ color: undefined }, 'color')}>
                  domyślny
                </button>
              )}
              <input type="color" value={s.color ?? '#16181d'} onChange={(e) => setS({ color: e.target.value }, 'color')} aria-label="Kolor tekstu" />
            </span>
          </div>
        </div>
      )}
      {!web && (
      <div className="sec">
        <div className="sh">Odstępy</div>
        <div className="rw">
          <span>Nad blokiem</span>
          <Num value={s.marginTop} onChange={(v) => setS({ marginTop: v }, 'mt')} />
        </div>
        <div className="rw">
          <span>Pod blokiem</span>
          <Num value={s.marginBottom} onChange={(v) => setS({ marginBottom: v }, 'mb')} />
        </div>
        {boxy && (
          <div className="rw">
            <span>Wypełnienie</span>
            <Num value={s.padding} onChange={(v) => setS({ padding: v }, 'pad')} />
          </div>
        )}
      </div>
      )}
      {boxy && (
        <div className="sec">
          <div className="sh">Ramka i tło</div>
          <div className="rw">
            <span>Ramka</span>
            <select className="fd w" value={s.border ?? 'none'} onChange={(e) => setS({ border: e.target.value as BlockStyle['border'] }, 'border')}>
              <option value="none">Brak</option>
              <option value="line">Linia pod spodem</option>
              <option value="box">Ramka</option>
              <option value="hatch">Ramka ostrzegawcza</option>
            </select>
          </div>
          <div className="rw">
            <span>Tło</span>
            <span className="colorin">
              {s.background && (
                <button className="bt link" onClick={() => setS({ background: undefined }, 'bg')}>
                  brak
                </button>
              )}
              <input type="color" value={s.background ?? '#ffffff'} onChange={(e) => setS({ background: e.target.value }, 'bg')} aria-label="Tło" />
            </span>
          </div>
          <div className="rw">
            <span>Zaokrąglenie</span>
            <Num value={s.radius} max={40} onChange={(v) => setS({ radius: v || undefined }, 'radius')} />
          </div>
          {block.type === 'section' && (
            <>
              <div className="rw">
                <span>Obraz w tle</span>
                <input className="fd w" placeholder="https://… albo pusty" value={s.backgroundImage?.startsWith('data:') ? '(wzór wbudowany)' : s.backgroundImage ?? ''} onChange={(e) => setS({ backgroundImage: e.target.value || undefined }, 'bgi')} />
              </div>
              {s.backgroundImage && (
                <button className="bt link" onClick={() => setS({ backgroundImage: undefined }, 'bgi')}>
                  Usuń obraz w tle
                </button>
              )}
              {s.backgroundImage && !s.background && <p className="hint">Ustaw też kolor tła. Outlook pominie obraz i pokaże tylko kolor.</p>}
            </>
          )}
        </div>
      )}
      {block.type === 'table' && (
        <div className="sec">
          <div className="sh">Wiersze</div>
          <Toggle label="Linie między wierszami" on={block.rowLine} onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.rowLine = v))} />
          <Toggle label="Ukryj nagłówek" on={!!block.hideHeader} onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.hideHeader = v))} />
          <div className="rw">
            <span>Pokaż najwyżej</span>
            <Num value={block.limit} max={500} suffix="poz." onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.limit = v || undefined), `lim:${block.id}`)} />
          </div>
          {block.limit ? <p className="hint">Reszta zamieni się w wiersz „i jeszcze N pozycji”. 0 wyłącza limit.</p> : null}
        </div>
      )}
      {!email && !web && (
      <div className="sec">
        <div className="sh">Podział na strony</div>
        {block.type === 'table' ? (
          <>
            <Toggle label="Powtarzaj nagłówek" on={block.repeatHeader} onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.repeatHeader = v))} />
            <Toggle label="Nie dziel wiersza" on={block.noSplitRow} onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.noSplitRow = v))} />
            <div className="rw">
              <span>Min. wierszy na stronie</span>
              <Num value={block.minRows} min={1} max={20} suffix="" onChange={(v) => updateBlock<TableBlock>(block.id, (b) => void (b.minRows = v), `mr:${block.id}`)} />
            </div>
          </>
        ) : (
          <Toggle label="Nie dziel między strony" on={!!block.keepTogether} onChange={(v) => updateBlock(block.id, (b) => void (b.keepTogether = v))} />
        )}
      </div>
      )}
    </>
  );
}

function usedNodes(block: Block): Inline[] {
  const out: Inline[] = [];
  walk([block], (b) => {
    if (b.type === 'text') out.push(...b.content);
    if (b.type === 'logo') out.push(...b.title, ...b.subtitle);
    if (b.type === 'qr') out.push({ t: 'var', path: b.value }, ...b.label, ...b.caption);
    if (b.type === 'table') b.columns.forEach((c) => out.push(...c.cell));
  });
  const seen = new Set<string>();
  return out.filter((n) => {
    if (n.t === 'text') return false;
    const k = JSON.stringify(n);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function RepeatData({ block, ctx }: { block: Extract<Block, { type: 'section' }>; ctx: Ctx }) {
  const doc = useStore((s) => s.doc);
  const arrays = flattenSchema(doc.schema).filter((f) => f.isArray);
  const rep = block.repeat;
  const n = rep ? evalSource(ctx, rep.source).length : 0;
  const itemFields = rep ? flattenSchema(doc.schema).filter((f) => f.arrayPath === rep.source) : [];
  return (
    <div className="sec">
      <div className="sh">Powtarzaj dla</div>
      <div className="loopsrc">
        <Icon n="loop" />
        <select
          value={rep?.source ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            updateBlock(block.id, (b) => {
              if (b.type !== 'section') return;
              if (!v) delete b.repeat;
              else b.repeat = { source: v, itemName: b.repeat?.itemName ?? 'item' };
            });
          }}
        >
          <option value="">Nie powtarzaj</option>
          {arrays.map((a) => (
            <option key={a.path} value={a.path}>
              {a.path}[]
            </option>
          ))}
        </select>
        {rep && (
          <span>
            {n} {n === 1 ? 'karta' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'karty' : 'kart'}
          </span>
        )}
      </div>
      {rep && (
        <div className="rw">
          <span>Nazwa elementu</span>
          <input
            className="fd w mono"
            value={rep.itemName}
            onChange={(e) => updateBlock(block.id, (b) => void (b.type === 'section' && b.repeat && (b.repeat.itemName = e.target.value.replace(/[^\p{L}\p{N}_]/gu, '') || 'item')), `rin:${block.id}`)}
          />
        </div>
      )}
      <p className="hint">{rep ? 'Zawartość sekcji to szablon jednej karty. Liczbę kolumn na każdym ekranie ustawisz w zakładce Styl.' : 'Sekcja może powtórzyć swoją zawartość dla każdego elementu tablicy, np. jako karty produktów.'}</p>
      {!rep && itemFields.length === 0 && (
        <div className="rw">
          <span>Tło z pola</span>
          <input className="fd w mono" placeholder="np. product.color" value={block.bgFrom ?? ''} onChange={(e) => updateBlock(block.id, (b) => void (b.type === 'section' && (b.bgFrom = e.target.value || undefined)), `bgf:${block.id}`)} />
        </div>
      )}
    </div>
  );
}

function DataTab({ block, ctx }: { block: Block; ctx: Ctx }) {
  if (block.type === 'section') {
    return (
      <>
        <RepeatData block={block} ctx={ctx} />
        <DataTabRest block={block} ctx={ctx} />
      </>
    );
  }
  return <DataTabRest block={block} ctx={ctx} />;
}

function DataTabRest({ block, ctx }: { block: Block; ctx: Ctx }) {
  const doc = useStore((s) => s.doc);
  if (block.type === 'table') {
    const arrays = flattenSchema(doc.schema).filter((f) => f.isArray);
    const n = evalSource(ctx, block.source).length;
    const isCustom = !arrays.some((a) => a.path === block.source);
    const itemFields = arrays.find((a) => a.path === block.source);
    const childFields = itemFields ? flattenSchema(doc.schema).filter((f) => f.arrayPath === block.source) : [];
    const sums = doc.computed.filter((c) => !c.scope && new RegExp(`\\b${block.source.replace(/[.[\]]/g, '\\$&')}\\b`).test(c.expr));
    const loopFx = doc.computed.filter((c) => c.scope === block.source);
    const filterOk = block.filter ? tryEval(block.filter, ctx.scope) : null;
    return (
      <>
        <div className="sec">
          <div className="sh">Powtarzaj dla</div>
          <div className="loopsrc">
            <Icon n="loop" />
            <select
              value={isCustom ? '__custom' : block.source}
              onChange={(e) => {
                const v = e.target.value;
                updateBlock<TableBlock>(block.id, (b) => void (b.source = v === '__custom' ? `filtr(${b.source}, true)` : v));
              }}
            >
              {arrays.map((a) => (
                <option key={a.path} value={a.path}>
                  {a.path}[]
                </option>
              ))}
              <option value="__custom">wyrażenie…</option>
            </select>
            <span>
              {n} {n === 1 ? 'element' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'elementy' : 'elementów'}
            </span>
          </div>
          {isCustom && (
            <input className="fd mono" value={block.source} onChange={(e) => updateBlock<TableBlock>(block.id, (b) => void (b.source = e.target.value), `src:${block.id}`)} />
          )}
          <div className="rw">
            <span>Nazwa elementu</span>
            <input className="fd w mono" value={block.itemName} onChange={(e) => updateBlock<TableBlock>(block.id, (b) => void (b.itemName = e.target.value.replace(/[^\p{L}\p{N}_]/gu, '') || 'item'), `in:${block.id}`)} />
          </div>
          <div className="rw">
            <span>Kolejność</span>
            <select
              className="fd w"
              value={block.sort ? `${block.sort.by}:${block.sort.dir}` : ''}
              onChange={(e) => {
                const v = e.target.value;
                updateBlock<TableBlock>(block.id, (b) => {
                  if (!v) delete b.sort;
                  else {
                    const [by, dir] = v.split(':');
                    b.sort = { by, dir: dir as 'asc' | 'desc' };
                  }
                });
              }}
            >
              <option value="">Jak w danych</option>
              {childFields.flatMap((f) => {
                const key = f.path.split('.').pop()!;
                return [
                  <option key={`${key}a`} value={`${key}:asc`}>
                    {f.label}, rosnąco
                  </option>,
                  <option key={`${key}d`} value={`${key}:desc`}>
                    {f.label}, malejąco
                  </option>,
                ];
              })}
            </select>
          </div>
          <div className="rw">
            <span>Filtr</span>
            <input
              className="fd w mono"
              placeholder="np. item.vat == 23"
              value={block.filter ?? ''}
              onChange={(e) => updateBlock<TableBlock>(block.id, (b) => void (b.filter = e.target.value || undefined), `flt:${block.id}`)}
              style={filterOk && !filterOk.ok ? { boxShadow: '0 0 0 1.5px var(--err)' } : undefined}
            />
          </div>
          {block.carryOver !== undefined || block.type === 'table' ? (
            <div className="rw">
              <span>Do przeniesienia</span>
              <select
                className="fd w"
                value={block.carryOver ?? ''}
                onChange={(e) => updateBlock<TableBlock>(block.id, (b) => void (b.carryOver = e.target.value || undefined))}
              >
                <option value="">Nie pokazuj</option>
                {loopFx.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        <div className="sec">
          <div className="sh">Pola w każdym wierszu</div>
          {loopFx.map((c) => (
            <div className="sumrow" key={c.id}>
              <span className="chip f" style={{ cursor: 'pointer' }} onClick={() => setUi({ formula: { id: c.id } })}>
                {c.label}
              </span>
              <span className="mono" style={{ fontSize: 10.5 }}>
                {c.expr.length > 26 ? `${c.expr.slice(0, 26)}…` : c.expr}
              </span>
            </div>
          ))}
          <button className="bt link" onClick={() => setUi({ formula: { id: null, scope: block.source } })}>
            <Icon n="plus" />
            Pole w wierszu
          </button>
        </div>
        <div className="sec">
          <div className="sh">Sumy z tej pętli</div>
          {sums.map((c) => (
            <div className="sumrow" key={c.id}>
              <span className="chip f" style={{ cursor: 'pointer' }} onClick={() => setUi({ formula: { id: c.id } })}>
                {c.label}
              </span>
              <span>{resolveFx(ctx, c.id)}</span>
            </div>
          ))}
          <button className="bt link" onClick={() => setUi({ formula: { id: null } })}>
            <Icon n="plus" />
            Pole wyliczane
          </button>
        </div>
      </>
    );
  }
  const used = usedNodes(block);
  return (
    <div className="sec">
      <div className="sh">Pola użyte w bloku</div>
      {used.length === 0 && <p className="hint">Ten blok nie używa danych. Przeciągnij pole z panelu Dane, żeby je dodać.</p>}
      {used.map((n, i) => {
        const label = n.t === 'var' ? fieldOptions(doc).find((o) => o.value === n.path)?.label ?? n.path : n.t === 'fx' ? doc.computed.find((c) => c.id === n.id)?.label ?? n.id : n.t === 'expr' ? n.label : 'Strona';
        const value =
          n.t === 'var'
            ? (() => {
                const r = tryEval(n.path, ctx.scope);
                return r.ok ? formatByType(r.value) : '';
              })()
            : n.t === 'fx'
              ? resolveFx(ctx, n.id)
              : '';
        return (
          <div className="sumrow" key={i}>
            <span
              className={`chip${n.t === 'fx' ? ' f' : ''}`}
              style={{ cursor: n.t === 'fx' ? 'pointer' : 'default' }}
              onClick={() => n.t === 'fx' && setUi({ formula: { id: n.id } })}
            >
              {label}
            </span>
            <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value || '—'}</span>
          </div>
        );
      })}
    </div>
  );
}

const OPS: { id: CondOp; label: string; noRight?: boolean }[] = [
  { id: 'gt', label: 'jest większe niż' },
  { id: 'gte', label: 'jest co najmniej' },
  { id: 'lt', label: 'jest mniejsze niż' },
  { id: 'lte', label: 'jest co najwyżej' },
  { id: 'eq', label: 'jest równe' },
  { id: 'neq', label: 'jest różne od' },
  { id: 'notEmpty', label: 'nie jest puste', noRight: true },
  { id: 'empty', label: 'jest puste', noRight: true },
];

function CondTab({ block }: { block: Block }) {
  const doc = useStore((s) => s.doc);
  const dsId = useStore((s) => s.ui.datasetId);
  const c = block.condition;
  const active = !!c?.rules.length;
  const opts = fieldOptions(doc).filter((o) => o.node.t === 'var' || o.node.t === 'fx');
  const setC = (mut: (c: Condition) => void, key?: string) =>
    updateBlock(
      block.id,
      (b) => {
        b.condition = b.condition ?? { join: 'and', rules: [], otherwise: 'hide' };
        mut(b.condition);
      },
      key,
    );
  const firstOpt = opts[0]?.value ?? '';
  return (
    <>
      <div className="sec">
        <div className="sh">Pokaż ten blok</div>
        <Seg
          lg
          value={active ? 'when' : 'always'}
          options={[
            { id: 'always', label: 'Zawsze' },
            { id: 'when', label: 'Gdy spełnione' },
          ]}
          onChange={(v) =>
            updateBlock(block.id, (b) => {
              if (v === 'always') delete b.condition;
              else b.condition = { join: 'and', rules: [{ left: firstOpt, op: 'notEmpty', right: '' }], otherwise: 'hide' };
            })
          }
        />
        {active && c && (
          <>
            <div className="condbox">
              {c.rules.map((r, i) => {
                const op = OPS.find((o) => o.id === r.op);
                return (
                  <div key={i}>
                    {i > 0 && (
                      <div style={{ margin: '0 0 8px', width: 120 }}>
                        <Seg
                          value={c.join}
                          options={[
                            { id: 'and', label: 'i' },
                            { id: 'or', label: 'lub' },
                          ]}
                          onChange={(v) => setC((cc) => void (cc.join = v))}
                        />
                      </div>
                    )}
                    <div className="rule">
                      <div className="rr">
                        <FieldSelect options={opts} value={r.left} onChange={(v) => setC((cc) => void (cc.rules[i].left = v))} />
                        <button className="ib" title="Usuń warunek" onClick={() => setC((cc) => void cc.rules.splice(i, 1))}>
                          <Icon n="x" s />
                        </button>
                      </div>
                      <div className="rr">
                        <select className="fd" value={r.op} onChange={(e) => setC((cc) => void (cc.rules[i].op = e.target.value as CondOp))}>
                          {OPS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        {!op?.noRight && (
                          <input className="fd" style={{ width: 110, flex: 'none' }} value={r.right} onChange={(e) => setC((cc) => void (cc.rules[i].right = e.target.value), `cr:${block.id}:${i}`)} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <button className="bt link" onClick={() => setC((cc) => void cc.rules.push({ left: firstOpt, op: 'notEmpty', right: '' }))}>
              <Icon n="plus" />
              Dodaj warunek
            </button>
          </>
        )}
      </div>
      {active && c && (
        <>
          <div className="sec">
            <div className="sh">W przeciwnym razie</div>
            <Seg
              lg
              value={c.otherwise}
              options={[
                { id: 'hide', label: 'Ukryj' },
                { id: 'alt', label: 'Pokaż inną treść' },
              ]}
              onChange={(v) =>
                setC((cc) => {
                  cc.otherwise = v;
                  if (v === 'alt' && !cc.alt?.length) cc.alt = [text('body', [t('Treść, gdy warunek nie jest spełniony')], { id: uid() })];
                })
              }
            />
            {c.otherwise === 'alt' && <p className="hint">Inna treść jest w warstwach pod tym blokiem. Na płótnie pokazuje się wariant pasujący do aktywnych danych.</p>}
          </div>
          <div className="sec">
            <div className="sh">Wynik w zestawach danych</div>
            {doc.datasets.map((d) => {
              const dctx = createCtx(doc, d.data);
              const ok = evalCondition(dctx, c);
              const first = c.rules[0];
              const lv = first ? tryEval(first.left, dctx.scope) : null;
              const fxv = first && doc.computed.some((x) => x.id === first.left) ? resolveFx(dctx, first.left) : lv?.ok ? formatByType(lv.value) : '';
              return (
                <button key={d.id} className={`ds-row${d.id === dsId ? ' cur' : ''}`} onClick={() => setUi({ datasetId: d.id })}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                  <span className="v" style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {fxv || '—'}
                  </span>
                  <span className={`yn${ok ? ' y' : ''}`}>{ok ? 'Tak' : 'Nie'}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function EmptyInspector() {
  const doc = useStore((s) => s.doc);
  const ctx = useCtx();
  const blocks = (() => {
    let n = 0;
    walk([...doc.body, ...doc.page.header, ...doc.page.footer], () => n++);
    return n;
  })();
  return (
    <div className="empty-ins">
      <h3>{doc.title}</h3>
      <div className="kv">
        <span>Typ</span>
        <span>{doc.target === 'web' ? 'Strona www, 3 ekrany' : doc.target === 'email' ? 'Email' : `PDF, ${doc.page.size}`}</span>
        <span>Bloki</span>
        <span>{blocks}</span>
        <span>Pola wyliczane</span>
        <span>{doc.computed.length}</span>
        <span>Zestawy danych</span>
        <span>{doc.datasets.length}</span>
        {doc.computed.some((c) => c.id === 'toPay') && (
          <>
            <span>Do zapłaty</span>
            <span>{resolveFx(ctx, 'toPay')}</span>
          </>
        )}
      </div>
      <p>Kliknij blok na płótnie albo w warstwach, żeby go edytować.</p>
      <div className="kv">
        <span className="kbd">⌘K</span>
        <span>szukaj i wstaw</span>
        <span className="kbd">/</span>
        <span>wstaw blok w pustym tekście</span>
        <span className="kbd">{'{{'}</span>
        <span>wstaw pole w tekście</span>
        <span className="kbd">Esc</span>
        <span>zaznacz rodzica</span>
        <span className="kbd">⌘Z</span>
        <span>cofnij</span>
      </div>
    </div>
  );
}

export function Inspector() {
  const doc = useStore((s) => s.doc);
  const selectedId = useStore((s) => s.selectedId);
  const tab = useStore((s) => s.ui.inspectorTab);
  const ctx = useCtx();
  const l = selectedId ? locate(doc, selectedId) : null;
  const email = doc.target === 'email';
  const tabs = email ? EMAIL_TABS : TABS;
  if (!l && email) return <MailInspector />;
  if (!l) {
    return (
      <div className="rightp isl">
        <div className="scroll">
          <EmptyInspector />
        </div>
      </div>
    );
  }
  const block = l.block;
  const bctx = ctx;
  return (
    <div className="rightp isl">
      <div className="ins-h">
        <Icon n={TYPE_ICON[block.type]} />
        <input value={block.name ?? ''} placeholder={blockLabel(block)} onChange={(e) => update((d) => void (locate(d, block.id)!.block.name = e.target.value || undefined), `name:${block.id}`)} aria-label="Nazwa bloku" />
        <span className="ty">{TYPE_LABEL[block.type]}</span>
      </div>
      <div className="tabs">
        {tabs.map((x) => (
          <button key={x.id} className={tab === x.id ? 'sel' : ''} onClick={() => setUi({ inspectorTab: x.id })}>
            {x.label}
            {x.id === 'cond' && block.condition?.rules.length ? <span className="dot" style={{ display: 'inline-block', marginLeft: 5, verticalAlign: 2, background: 'var(--cond)' }} /> : null}
          </button>
        ))}
      </div>
      <div className="scroll">
        {tab === 'content' && <ContentTab block={block} ctx={bctx} />}
        {tab === 'style' && <StyleTab block={block} />}
        {tab === 'data' && <DataTab block={block} ctx={bctx} />}
        {tab === 'cond' && <CondTab block={block} />}
        {tab === 'compat' && (email ? <CompatPanel /> : <ContentTab block={block} ctx={bctx} />)}
      </div>
    </div>
  );
}
