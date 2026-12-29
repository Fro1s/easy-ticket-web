import { ImageResponse } from 'next/og';
import { OG_ACCENT, OG_INK, OgBrand, ogFonts } from '@/lib/og-brand';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Easy Ticket: ingressos com taxa de 2,5%';

export default async function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: OG_ACCENT,
          color: OG_INK,
          padding: '64px 72px',
          fontFamily: 'Archivo',
        }}
      >
        <OgBrand fontSize={64} onAccent />
        <div style={{ display: 'flex', fontSize: 184, lineHeight: 0.92, letterSpacing: -2 }}>
          Ingressos com taxa de 2,5%
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
