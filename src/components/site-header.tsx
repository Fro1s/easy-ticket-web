'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountMenu } from '@/components/account-menu';
import { BrandMark } from '@/components/brand-mark';
import { MobileNav } from '@/components/mobile-nav';
import { ThemeMenu } from '@/components/theme-switcher';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/eventos', label: 'Eventos' },
  { href: '/manifesto', label: 'Como funciona a taxa' },
  { href: '/produtores', label: 'Vender ingressos' },
];

export function SiteHeader() {
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const links = user
    ? [NAV_LINKS[0], { href: '/meus-ingressos', label: 'Meus ingressos' }, ...NAV_LINKS.slice(1)]
    : NAV_LINKS;

  return (
    <header className="relative z-30 border-b border-border bg-background">
      <div className="page-container flex h-17 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 md:gap-9">
          <MobileNav links={links}>
            {!user && ready && (
              <Link
                href="/cadastro"
                className="flex min-h-12 items-center rounded-lg px-4 text-base font-medium hover:bg-muted"
              >
                Criar conta
              </Link>
            )}
          </MobileNav>
          <BrandMark />
          <nav aria-label="Principal" className="hidden items-center gap-6 md:flex">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'text-[15px] font-medium underline-offset-[6px] hover:underline',
                    active && 'underline decoration-2',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeMenu className="hidden md:grid" />
          {!ready ? (
            <Skeleton className="h-10 w-24" />
          ) : user ? (
            <AccountMenu />
          ) : (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href="/entrar">Entrar</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/cadastro">Criar conta</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
