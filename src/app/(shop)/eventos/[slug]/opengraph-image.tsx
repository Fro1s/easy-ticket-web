import { ImageResponse } from 'next/og';
import { OG_ACCENT, OG_INK, OgBrand, ogFonts } from '@/lib/og-brand';
import { fetchEventForMeta } from '@/lib/seo';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Evento no Easy Ticket';

// O servidor roda em UTC: sem o fuso, um show às 22h sairia com o dia seguinte.
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

export default async function EventOgImage(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const event = await fetchEventForMeta(slug);
  const title = event?.title ?? 'Ingressos com taxa de 2,5%';
  const place = [event?.venue?.name, event?.venue?.city].filter(Boolean).join(', ');
  const date = event?.startsAt ? dateFormatter.format(new Date(event.startsAt)) : '';
  const titleSize = title.length > 60 ? 84 : title.length > 32 ? 100 : 144;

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
        <OgBrand fontSize={52} onAccent />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'block',
              fontSize: titleSize,
              lineHeight: 0.95,
              letterSpacing: -1,
              lineClamp: 3,
            }}
          >
            {title}
          </div>
          {date ? <div style={{ marginTop: 32, fontSize: 44 }}>{date}</div> : null}
          {place ? <div style={{ marginTop: 8, fontSize: 44 }}>{place}</div> : null}
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
