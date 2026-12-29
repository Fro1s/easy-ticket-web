import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Imagem de compartilhamento não enxerga o CSS do site: as cores da marca são
// repetidas aqui e a fonte vem de um arquivo do repositório.
export const OG_ACCENT = '#D1FF4D';
export const OG_INK = '#111111';

export async function ogFonts() {
  const data = await readFile(join(process.cwd(), 'assets/archivo-condensed-800.ttf'));
  return [{ name: 'Archivo', data, weight: 800 as const, style: 'normal' as const }];
}

/** Marca sobre fundo limão: o bloco vira branco, senão some no fundo. */
export function OgBrand({ fontSize, onAccent }: { fontSize: number; onAccent?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', fontSize, lineHeight: 1, color: OG_INK }}>
      <span style={{ padding: `${fontSize * 0.02}px 0 ${fontSize * 0.12}px` }}>easy</span>
      <span
        style={{
          marginLeft: fontSize * 0.12,
          padding: `${fontSize * 0.02}px ${fontSize * 0.18}px ${fontSize * 0.12}px`,
          borderRadius: fontSize * 0.14,
          background: onAccent ? '#FFFFFF' : OG_ACCENT,
        }}
      >
        ticket
      </span>
    </div>
  );
}
