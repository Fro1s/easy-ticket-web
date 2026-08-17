'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type MobileNavLink = {
  href: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
};

/**
 * Menu de navegação para telas pequenas.
 *
 * Existe porque as duas barras do app (site e painel) escondem a navegação em
 * `hidden md:flex` sem oferecer alternativa: no celular o admin não alcançava
 * /admin/produtores e o produtor não alcançava "Novo evento" nem a volta para a
 * Loja. Era bloqueio funcional, não estético.
 *
 * O componente carrega o próprio `md:hidden` para que os dois chamadores não
 * possam divergir no breakpoint.
 */
export function MobileNav({
  links,
  className,
  children,
}: {
  links: MobileNavLink[];
  className?: string;
  /** Itens que só existem no mobile (busca, criar conta), abaixo dos links. */
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  // Guardamos a rota em que o menu foi aberto em vez de um booleano: assim
  // "fechar ao navegar" (botão voltar, redirect de sessão) é consequência da
  // rota mudar, não de um efeito que chama setState — que dispararia render em
  // cascata e é o que a regra react-hooks/set-state-in-effect proíbe.
  const [openedAt, setOpenedAt] = React.useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;

  const setOpen = React.useCallback(
    (next: boolean) => setOpenedAt(next ? pathname : null),
    [pathname],
  );

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  return (
    <div className={cn('md:hidden', className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? 'Fechar menu' : 'Abrir menu'}
        className="grid h-11 w-11 place-items-center rounded-[4px] border border-border text-foreground transition-colors hover:border-accent/60"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <>
          {/* Fecha ao tocar fora. Fica abaixo do painel no eixo z. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-black/40"
          />
          <div
            id="mobile-nav-panel"
            className="absolute inset-x-0 top-full z-50 border-b border-border bg-card shadow-[0_20px_60px_rgba(0,0,0,0.4)]"
          >
            {/* Fecha em qualquer link do painel, inclusive os passados via
                children — navegar sem fechar deixaria o painel cobrindo a
                página destino quando a rota de origem e destino coincidem. */}
            <nav
              className="flex flex-col p-2"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a')) setOpen(false);
              }}
            >
              {links.map((link) => {
                const Icon = link.icon;
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center gap-3 rounded-[4px] px-4 text-[15px] font-medium transition-colors',
                      active
                        ? 'bg-elevated text-foreground'
                        : 'text-ink-muted hover:bg-elevated/50 hover:text-foreground',
                    )}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    {link.label}
                  </Link>
                );
              })}
              {children}
            </nav>
          </div>
        </>
      )}
    </div>
  );
}
