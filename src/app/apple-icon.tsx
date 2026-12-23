import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Mesmo desenho do icon.svg: o "e" da marca (Archivo condensada) já em curvas,
// para o ícone não depender de fonte carregada. Sem cantos: o iOS arredonda.
const LETTER =
  'M16.11 26.5Q13.33 26.5 11.5 25.43Q9.67 24.37 8.78 22.04Q7.88 19.72 7.88 15.98Q7.88 12.21 8.83 9.9Q9.79 7.6 11.64 6.55Q13.48 5.5 16.19 5.5Q18.9 5.5 20.65 6.47Q22.4 7.44 23.26 9.67Q24.12 11.9 24.12 15.71L24.12 17.01L13.52 17.01Q13.52 18.84 13.77 20.04Q14.02 21.24 14.59 21.81Q15.16 22.38 16.15 22.38Q16.8 22.38 17.26 22.17Q17.72 21.96 18.02 21.55Q18.32 21.13 18.46 20.46Q18.59 19.79 18.63 18.88L24.08 18.88Q24.08 20.82 23.57 22.25Q23.05 23.68 22.06 24.61Q21.07 25.55 19.58 26.02Q18.1 26.5 16.11 26.5ZM13.56 14.08L18.44 14.08Q18.44 12.86 18.32 12Q18.21 11.14 17.94 10.61Q17.68 10.07 17.24 9.84Q16.8 9.62 16.15 9.62Q15.24 9.62 14.69 10.09Q14.13 10.57 13.87 11.56Q13.6 12.55 13.56 14.08Z';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#D1FF4D' }}>
        <svg width="180" height="180" viewBox="0 0 32 32">
          <path fill="#111111" d={LETTER} />
        </svg>
      </div>
    ),
    { ...size },
  );
}
