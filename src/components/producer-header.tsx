'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountMenu } from '@/components/account-menu';
import { BrandMark } from '@/components/brand-mark';
import { MobileNav } from '@/components/mobile-nav';
import { ThemeMenu } from '@/components/theme-switcher';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

type LinkRole = 'PRODUCER' | 'ADMIN' | 'STAFF';
type LinkDef = { href: string; label: string; roles: LinkRole[] };

const PRODUCER_LINKS: LinkDef[] = [
  { href: '/painel-produtor', label: 'Meus eventos', roles: ['PRODUCER', 'ADMIN', 'STAFF'] },
  { href: '/painel-produtor/eventos/novo', label: 'Criar evento', roles: ['PRODUCER', 'ADMIN'] },
];

const ADMIN_LINKS: LinkDef[] = [
  { href: '/admin', label: 'Resumo', roles: ['ADMIN'] },
  { href: '/admin/produtores', label: 'Produtores', roles: ['ADMIN'] },
  { href: '/painel-produtor/eventos/novo', label: 'Criar evento', roles: ['PRODUCER', 'ADMIN'] },
];

/**
 * Cabeçalho das áreas de trabalho. É preto de propósito: quem vende também
 * compra, e a cor diz na hora se a pessoa está na loja ou no painel. No tema
 * escuro a barra fica um tom acima do fundo pelo mesmo motivo.
 */
export function ProducerHeader({ scope = 'producer' }: { scope?: 'producer' | 'admin' }) {
  const { user } = useAuth();
  const pathname = usePathname();

  const allLinks = scope === 'admin' ? ADMIN_LINKS : PRODUCER_LINKS;
  const links = user ? allLinks.filter((l) => l.roles.includes(user.role as LinkRole)) : allLinks;

  return (
    <header className="dark relative z-30 bg-background text-foreground dark:bg-card">
      <div className="page-container flex h-17 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 md:gap-8">
          <MobileNav links={links}>
            <Link
              href="/"
              className="flex min-h-12 items-center rounded-lg px-4 text-base font-medium hover:bg-muted"
            >
              Ir para a loja
            </Link>
          </MobileNav>
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark href={scope === 'admin' ? '/admin' : '/painel-produtor'} />
            <span className="hidden truncate text-[15px] text-muted-foreground sm:block">
              {scope === 'admin' ? 'Administração' : 'Painel do produtor'}
            </span>
          </div>
          <nav aria-label="Painel" className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-3 py-2 text-[15px] font-medium transition-colors hover:bg-muted',
                    active && 'bg-muted',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link href="/" className="hidden text-[15px] underline-offset-4 hover:underline md:block">
            Ir para a loja
          </Link>
          <ThemeMenu className="hidden md:grid" />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
