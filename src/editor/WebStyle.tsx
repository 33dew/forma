import type { Block, BlockStyle, TextVariant } from '../core/types';
import { BPS, effStyle, overrides, resetBp, setStyle, type Bp } from '../core/web';
import { Icon } from './Icon';
import { setUi, updateBlock, useStore } from './store';

type Kind = 'num' | 'align' | 'bool' | 'weight' | 'dir' | 'stack' | 'visible';
interface Row {
  key: keyof BlockStyle;
  label: string;
  kind: Kind;
  def?: number | string;
  suffix?: string;
}

const TEXT_DEF: Record<TextVariant, [number, number, number]> = {
  title: [64, 68, 600],
  h2: [34, 42, 600],
  h3: [20, 28, 600],
  body: [18, 27, 400],
  strong: [18, 27, 600],
  label: [14, 20, 400],
  small: [14, 20, 400],
  amount: [28, 34, 600],
};

function groups(b: Block): { title: string; rows: Row[] }[] {
  const out: { title: string; rows: Row[] }[] = [];
  if (b.type === 'text') {
    const [fs, lh, fw] = TEXT_DEF[b.variant];
    out.push({
      title: 'Tekst',
      rows: [
        { key: 'fontSize', label: 'Rozmiar', kind: 'num', def: fs },
        { key: 'lineHeight', label: 'Interlinia', kind: 'num', def: lh },
        { key: 'fontWeight', label: 'Grubość', kind: 'weight', def: fw },
        { key: 'align', label: 'Wyrównanie', kind: 'align', def: 'left' },
      ],
    });
  }
  const layout: Row[] = [];
  if (b.type === 'text' || b.type === 'section' || b.type === 'columns' || b.type === 'button') layout.push({ key: 'maxWidth', label: 'Maks. szer.', kind: 'num', def: '100%' });
  if (b.type === 'section' || b.type === 'columns' || b.type === 'nav') layout.push({ key: 'padX', label: 'Margines', kind: 'num', def: 0 });
  if (b.type === 'section' || b.type === 'columns') layout.push({ key: 'padding', label: 'Wypełnienie', kind: 'num', def: 0 });
  if (b.type === 'image') layout.push({ key: 'width', label: 'Szerokość', kind: 'num', def: b.width });
  if (b.type === 'section' && !b.repeat) layout.push({ key: 'width', label: 'Szerokość', kind: 'num', def: 'auto' });
  layout.push({ key: 'marginTop', label: 'Odstęp wyżej', kind: 'num', def: 0 }, { key: 'marginBottom', label: 'Odstęp niżej', kind: 'num', def: 0 });
  layout.push({ key: 'hidden', label: 'Widoczny', kind: 'visible' });
  out.push({ title: 'Układ', rows: layout });
  const arr: Row[] = [];
  if (b.type === 'section' && b.repeat) {
    arr.push({ key: 'cols', label: 'Kolumny', kind: 'num', def: 3, suffix: '' }, { key: 'direction', label: 'Karta', kind: 'dir', def: 'column' }, { key: 'gap', label: 'Odstęp kart', kind: 'num', def: 20 });
  } else if (b.type === 'section') {
    arr.push({ key: 'direction', label: 'Kierunek', kind: 'dir', def: 'column' }, { key: 'gap', label: 'Odstęp', kind: 'num', def: 0 }, { key: 'height', label: 'Min. wysokość', kind: 'num', def: 0 });
  }
  if (b.type === 'columns') arr.push({ key: 'stack', label: 'Kolumny', kind: 'stack' }, { key: 'gap', label: 'Odstęp', kind: 'num', def: 24 });
  if (b.type === 'button') arr.push({ key: 'fullWidth', label: 'Pełna szer.', kind: 'bool' });
  if (arr.length) out.push({ title: b.type === 'section' && b.repeat ? 'Siatka kart' : 'Rozkład', rows: arr });
  return out;
}

function Cell({ block, row, bp, active }: { block: Block; row: Row; bp: Bp; active: boolean }) {
  const eff = effStyle(block.style, bp);
  const v = eff[row.key] as number | string | boolean | undefined;
  const own = bp === 'desktop' ? block.style?.[row.key] !== undefined : overrides(block, bp).includes(row.key);
  const cls = `wc${active ? ' act' : ''}${own && bp !== 'desktop' ? ' ovr' : ''}${!own && bp !== 'desktop' ? ' inh' : ''}`;
  const set = (val: unknown, key = row.key) => updateBlock(block.id, (b) => setStyle(b, bp, { [key]: val } as Partial<BlockStyle>), `wst:${block.id}:${bp}:${key}`);
  const focus = () => setUi({ bp });
  switch (row.kind) {
    case 'num': {
      const shown = v === undefined || v === 0 ? '' : String(v);
      return (
        <td className={cls}>
          <input
            inputMode="numeric"
            value={shown}
            placeholder={v === 0 && row.key === 'maxWidth' ? '100%' : String(row.def ?? '')}
            onFocus={focus}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^0-9]/g, '');
              set(raw === '' ? (bp === 'desktop' ? undefined : row.key === 'maxWidth' || row.key === 'width' ? 0 : undefined) : Number(raw));
            }}
            aria-label={`${row.label}, ${bp}`}
          />
        </td>
      );
    }
    case 'weight':
      return (
        <td className={cls}>
          <select value={String(v ?? row.def)} onFocus={focus} onChange={(e) => set(Number(e.target.value))} aria-label={`${row.label}, ${bp}`}>
            {[400, 500, 600, 700].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </td>
      );
    case 'align':
      return (
        <td className={cls}>
          <select value={String(v ?? 'left')} onFocus={focus} onChange={(e) => set(e.target.value)} aria-label={`${row.label}, ${bp}`}>
            <option value="left">Lewo</option>
            <option value="center">Środek</option>
            <option value="right">Prawo</option>
          </select>
        </td>
      );
    case 'dir':
      return (
        <td className={cls}>
          <select value={String(v ?? 'column')} onFocus={focus} onChange={(e) => set(e.target.value)} aria-label={`${row.label}, ${bp}`}>
            <option value="column">{block.type === 'section' && block.repeat ? 'Pion' : 'Pod sobą'}</option>
            <option value="row">{block.type === 'section' && block.repeat ? 'Poziom' : 'Obok'}</option>
          </select>
        </td>
      );
    case 'stack':
      return (
        <td className={cls}>
          <button onClick={() => (focus(), set(!v))}>{v ? 'Pod sobą' : 'Obok'}</button>
        </td>
      );
    case 'bool':
      return (
        <td className={cls}>
          <button onClick={() => (focus(), set(!v))}>{v ? 'Tak' : 'Nie'}</button>
        </td>
      );
    case 'visible':
      return (
        <td className={cls}>
          <button onClick={() => (focus(), set(!v))}>{v ? 'Nie' : 'Tak'}</button>
        </td>
      );
  }
}

export function WebStyleTable({ block }: { block: Block }) {
  const bp = useStore((s) => s.ui.bp);
  const own = overrides(block, bp);
  return (
    <div className="wst">
      {groups(block).map((g) => (
        <div className="sec" key={g.title}>
          <table>
            <thead>
              <tr>
                <th className="gt">{g.title}</th>
                {BPS.map((b) => (
                  <th key={b.id} className={bp === b.id ? 'act' : ''} onClick={() => setUi({ bp: b.id })}>
                    {b.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r) => (
                <tr key={r.key}>
                  <td className="rl">{r.label}</td>
                  {BPS.map((b) => (
                    <Cell key={b.id} block={block} row={r} bp={b.id} active={bp === b.id} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <div className="sec wst-foot">
        {bp === 'desktop' ? (
          <p className="hint">Desktop to styl bazowy. Tablet i Mobile dziedziczą go, dopóki czegoś nie nadpiszesz.</p>
        ) : (
          <>
            <div className="rw">
              <span>
                <span className="odot" />
                {own.length ? `Nadpisane tutaj: ${own.length}` : 'Nic nie nadpisano'}
              </span>
              {own.length > 0 && (
                <button className="bt link" onClick={() => updateBlock(block.id, (b) => resetBp(b, bp))}>
                  <Icon n="reset" s />
                  Przywróć bazowe
                </button>
              )}
            </div>
            <p className="hint">Szare wartości są dziedziczone z większego ekranu. Wpisz nową, aby ją nadpisać.</p>
          </>
        )}
      </div>
    </div>
  );
}
