import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { Providers } from '@/components/providers';
import { SITE_URL } from '@/lib/seo';
import { archivo } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Easy Ticket: ingressos com taxa de 2,5%',
    template: '%s | Easy Ticket',
  },
  description:
    'Compre ingressos para shows, festas e festivais com taxa de 2,5%. O valor da taxa aparece antes de você pagar.',
  keywords: ['ingressos', 'eventos', 'shows', 'festas', 'comprar ingresso', 'Easy Ticket'],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Easy Ticket',
    title: 'Easy Ticket: ingressos com taxa de 2,5%',
    description: 'O valor da taxa aparece antes de você pagar.',
  },
  twitter: { card: 'summary_large_image', title: 'Easy Ticket', description: 'Ingressos com taxa de 2,5%.' },
  robots: { index: true, follow: true },
};

// Camada de viewport móvel. `viewportFit: cover` é pré-requisito para
// env(safe-area-inset-*) resolver diferente de zero em iPhone com notch — sem
// ele, qualquer barra fixa no rodapé fica embaixo da barra de gestos.
// Nada de maximumScale/userScalable: bloquear zoom é regressão de acessibilidade
// — o zoom involuntário do iOS ao focar input é resolvido com font-size 16px.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={archivo.variable}
    >
      <body>
        <Providers>{children}</Providers>
        <Toaster richColors position="top-center" theme="light" />
      </body>
    </html>
  );
}
