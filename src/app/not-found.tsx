import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/empty-state';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Página não encontrada' };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container py-10 sm:py-14">
        <EmptyState
          title="Página não encontrada"
          description="O endereço pode estar errado ou a página saiu do ar."
          action={
            <>
              <Button asChild>
                <Link href="/eventos">Ver eventos</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/meus-ingressos">Meus ingressos</Link>
              </Button>
            </>
          }
        />
      </main>
      <SiteFooter />
    </div>
  );
}
