import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';

const FOOTER_LINKS = [
  { href: '/eventos', label: 'Eventos' },
  { href: '/meus-ingressos', label: 'Meus ingressos' },
  { href: '/manifesto', label: 'Como funciona a taxa' },
  { href: '/produtores', label: 'Vender ingressos' },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="page-container flex flex-col gap-8 py-10 md:flex-row md:justify-between">
        <div className="space-y-3">
          <BrandMark />
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Easy Ticket
            <br />
            CNPJ 59.090.323/0001-66
          </p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-col text-[15px] sm:gap-2">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="tap-target underline-offset-4 hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="text-[15px]">
          <p className="font-semibold">Precisa de ajuda?</p>
          <a href="tel:+5512991231603" className="tap-target underline underline-offset-4">
            (12) 99123-1603
          </a>
        </div>
      </div>
    </footer>
  );
}
