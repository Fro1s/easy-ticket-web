/// <reference types="vitest/globals" />
import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MobileNav } from './mobile-nav';

let pathname = '/painel-produtor';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
}));
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: React.ComponentProps<'a'>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const LINKS = [
  { href: '/painel-produtor', label: 'Visão geral' },
  { href: '/painel-produtor/eventos/novo', label: 'Novo evento' },
];

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /abrir menu/i }));

beforeEach(() => {
  pathname = '/painel-produtor';
});

describe('MobileNav', () => {
  it('começa fechado, sem expor os links', () => {
    render(<MobileNav links={LINKS} />);
    expect(screen.getByRole('button', { name: /abrir menu/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('link', { name: 'Novo evento' })).not.toBeInTheDocument();
  });

  it('abre no toque e revela os links bloqueados no mobile', () => {
    render(<MobileNav links={LINKS} />);
    openMenu();

    expect(screen.getByRole('button', { name: /fechar menu/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('link', { name: 'Novo evento' })).toHaveAttribute(
      'href',
      '/painel-produtor/eventos/novo',
    );
  });

  it('fecha ao tocar num link (senão o painel cobre a página destino)', () => {
    render(<MobileNav links={LINKS} />);
    openMenu();
    fireEvent.click(screen.getByRole('link', { name: 'Novo evento' }));

    expect(screen.queryByRole('link', { name: 'Novo evento' })).not.toBeInTheDocument();
  });

  it('fecha com Escape', () => {
    render(<MobileNav links={LINKS} />);
    openMenu();
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('link', { name: 'Novo evento' })).not.toBeInTheDocument();
  });

  it('fecha quando a rota muda por fora (voltar do navegador)', () => {
    const { rerender } = render(<MobileNav links={LINKS} />);
    openMenu();
    expect(screen.getByRole('link', { name: 'Novo evento' })).toBeInTheDocument();

    pathname = '/painel-produtor/eventos/novo';
    rerender(<MobileNav links={LINKS} />);

    expect(screen.queryByRole('link', { name: 'Novo evento' })).not.toBeInTheDocument();
  });

  it('marca o link da rota atual com aria-current', () => {
    render(<MobileNav links={LINKS} />);
    openMenu();

    expect(screen.getByRole('link', { name: 'Visão geral' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Novo evento' })).not.toHaveAttribute('aria-current');
  });

  it('renderiza conteúdo extra passado como children (busca, criar conta)', () => {
    render(
      <MobileNav links={LINKS}>
        <button type="button">Criar conta</button>
      </MobileNav>,
    );
    openMenu();

    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument();
  });
});
