import type { Brand } from '../core/types';
import { update, useStore } from './store';

const COLORS: { key: keyof Brand; label: string; hint: string }[] = [
  { key: 'primary', label: 'Główny', hint: 'logo, nagłówki tabel' },
  { key: 'accent', label: 'Akcent', hint: 'przyciski, wyróżnienia' },
  { key: 'ink', label: 'Tekst', hint: 'treść dokumentu' },
  { key: 'muted', label: 'Tekst drugorzędny', hint: 'etykiety, stopka' },
  { key: 'line', label: 'Linie', hint: 'obramowania wierszy' },
];

const FONTS = ['Instrument Sans', 'Inter', 'Georgia', 'Helvetica'];

export function BrandPanel() {
  const brand = useStore((s) => s.doc.brand);
  const page = useStore((s) => s.doc.page);
  const set = (patch: Partial<Brand>, key: string) => update((d) => void Object.assign(d.brand, patch), `brand:${key}`);
  return (
    <>
      <div className="sec">
        <div className="sh">Marka</div>
        <div className="rw">
          <span>Nazwa</span>
          <input className="fd w" value={brand.name} onChange={(e) => set({ name: e.target.value }, 'name')} />
        </div>
        <div className="rw">
          <span>Podpis logo</span>
          <input className="fd w" value={brand.logoText} onChange={(e) => set({ logoText: e.target.value }, 'logo')} />
        </div>
      </div>
      <div className="sec">
        <div className="sh">Kolory</div>
        {COLORS.map((c) => (
          <div className="rw" key={c.key}>
            <span title={c.hint}>{c.label}</span>
            <span className="colorin">
              <input className="fd" style={{ width: 90 }} value={brand[c.key]} onChange={(e) => set({ [c.key]: e.target.value }, c.key)} />
              <input type="color" value={brand[c.key]} onChange={(e) => set({ [c.key]: e.target.value }, c.key)} aria-label={c.label} />
            </span>
          </div>
        ))}
      </div>
      <div className="sec">
        <div className="sh">Typografia</div>
        <div className="rw">
          <span>Krój</span>
          <select className="fd w" value={brand.font} onChange={(e) => set({ font: e.target.value }, 'font')}>
            {FONTS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        <p className="hint">Te same tokeny trafią do maili i stron. W Outlooku krój zastąpi Arial.</p>
      </div>
      <div className="sec">
        <div className="sh">Strona PDF</div>
        <div className="rw">
          <span>Format</span>
          <select className="fd w" value={page.size} onChange={(e) => update((d) => void (d.page.size = e.target.value as 'A4' | 'Letter'))}>
            <option value="A4">A4, 210 × 297 mm</option>
            <option value="Letter">Letter, 8.5 × 11 in</option>
          </select>
        </div>
        <div className="rw">
          <span>Marginesy</span>
          <input
            className="fd xs"
            type="number"
            min={16}
            max={120}
            value={page.margin}
            onChange={(e) => update((d) => void (d.page.margin = Math.max(16, Math.min(120, Number(e.target.value) || 44))), 'margin')}
          />
        </div>
      </div>
    </>
  );
}
