'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { EmptyState } from '@/components/empty-state';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTicketsControllerShare, type SharedTicketResponse } from '@/generated/api';
import { formatEventDateLong, formatTime } from '@/lib/format';
import { posterStyle } from '@/lib/poster';

export default function SharedTicketPage() {
  const { shortId } = useParams<{ shortId: string }>();
  const code = (shortId ?? '').toUpperCase();
  const query = useTicketsControllerShare(code, {
    query: { enabled: Boolean(code), retry: false },
  });

  const ticket = query.data?.data;
  const notFound =
    isAxiosError(query.error) && query.error.response?.status === 404;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container flex-1 py-8 sm:py-14">
        {query.isLoading ? (
          <div
            className="grid max-w-[60rem] gap-6 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-12"
            aria-busy="true"
            aria-label="Carregando ingresso"
          >
            <Skeleton className="aspect-[3/4] w-full max-w-44 rounded-lg sm:max-w-none" />
            <div>
              <Skeleton className="h-12 w-3/4" />
              <Skeleton className="mt-4 h-6 w-1/2" />
            </div>
          </div>
        ) : ticket ? (
          <SharedView ticket={ticket} />
        ) : notFound || !query.isError ? (
          <EmptyState
            title="Ingresso não encontrado"
            description="Confira se o link está completo. O ingresso também pode ter sido cancelado."
            action={
              <Button asChild>
                <Link href="/eventos">Ver eventos</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Não foi possível abrir o ingresso"
            description="Confira sua conexão e tente de novo."
            action={<Button onClick={() => query.refetch()}>Tentar de novo</Button>}
          />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function SharedView({ ticket }: { ticket: SharedTicketResponse }) {
  const { event, sector, holderFirstName } = ticket;
  return (
    <div className="grid max-w-[60rem] items-start gap-6 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-12">
      <div
        className="aspect-[3/4] w-full max-w-44 rounded-lg border border-foreground/10 sm:max-w-none"
        style={posterStyle(event.posterUrl)}
      />

      <div className="min-w-0">
        <p className="text-[17px] font-semibold">
          {holderFirstName ? `Ingresso de ${holderFirstName} para` : 'Ingresso para'}
        </p>
        <h1 className="font-poster mt-1 text-[44px] leading-[0.95] break-words sm:text-6xl">
          {event.title}
        </h1>

        <p className="mt-5 text-[17px] font-semibold">{formatEventDateLong(event.startsAt)}</p>
        <p className="text-base">
          Começa às {formatTime(event.startsAt)}. Portões abrem às {formatTime(event.doorsAt)}.
        </p>
        <p className="mt-3 text-[17px] font-semibold">{event.venueName}</p>
        <p className="text-base">
          {event.venueCity}, {event.venueState}
        </p>

        <dl className="mt-6 space-y-3 border-y border-border py-5 text-base">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">Situação</dt>
            <dd>
              <StatusBadge kind="ticket" status={ticket.status} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Setor</dt>
            <dd className="text-right">{sector.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Código</dt>
            <dd className="tabular-nums">{ticket.shortCode}</dd>
          </div>
        </dl>
        <p className="mt-4 text-[15px] text-muted-foreground">
          Esta página não vale como entrada. O QR Code fica só com quem tem o ingresso.
        </p>

        <h2 className="mt-10 text-2xl font-bold">Quer ir também?</h2>
        <p className="mt-2 text-base">Você vê o preço, a taxa e o total antes de pagar.</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="accent">
            <Link href={`/eventos/${event.slug}`}>Comprar meu ingresso</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/manifesto">Como funciona a taxa</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
