import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';

const FOOTER_LINKS = [
  { href: '/manifesto', label: 'Sobre' },
  { href: '/manifesto', label: 'Carreiras' },
  { href: '/produtores', label: 'Produtores' },
  { href: '/manifesto', label: 'Segurança' },
  { href: '/manifesto', label: 'Termos' },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 md:px-16 py-12 max-w-[1440px] mx-auto">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-6 mb-6">
        <BrandMark size="sm" />
        {/* no celular cada link ganha px-2 + 40px de altura (tap-target); o -mx-2
            compensa o padding e o gap-x-3 mantém o mesmo respiro visual de 28px */}
        <div className="flex flex-wrap -mx-2 gap-x-3 gap-y-1 sm:mx-0 sm:gap-7 text-[13px] text-ink-muted">
          {FOOTER_LINKS.map((link, i) => (
            <Link
              key={`${link.label}-${i}`}
              href={link.href}
              className="tap-target px-2 sm:px-0 hover:text-foreground transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="text-[12px] sm:text-[11px] text-ink-muted sm:text-ink-dim font-mono">
        © {new Date().getFullYear()} Easy Ticket · CNPJ 59.090.323/0001-66 · Contato{' '}
        <a href="tel:+5512991231603" className="tap-target underline underline-offset-2 sm:no-underline">
          (12) 99123-1603
        </a>
      </div>
    </footer>
  );
}
