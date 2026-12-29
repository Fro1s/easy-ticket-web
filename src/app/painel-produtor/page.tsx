'use client';

import Link from 'next/link';
import { ChevronRight, Plus } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { StatList } from '@/components/stat-list';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useProducerControllerDashboard,
  useProducerControllerListEvents,
} from '@/generated/api';
import type { ProducerEventSummary } from '@/generated/api';
import { formatBRLFromCents, formatEventDate, formatTime } from '@/lib/format';
import { posterStyle } from '@/lib/poster';

export default function PainelProdutorPage() {
  return (
    <RoleGate allow={['PRODUCER', 'ADMIN', 'STAFF']}>
      {(user) => (user.role === 'STAFF' ? <StaffEventsView /> : <ProducerDashboardView />)}
    </RoleGate>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <ProducerHeader scope="producer" />
      <main className="page-container flex-1 pt-8 pb-16 sm:pt-12">{children}</main>
    </div>
  );
}

function StaffEventsView() {
  const { data, isLoading, isError, refetch } = useProducerControllerListEvents();
  const events = data?.data?.items ?? [];
  return (
    <Shell>
      <PageHeader
        title="Eventos"
        description="Escolha um evento para vender ingressos ou encontrar um comprador."
      />
      {isLoading ? (
        <EventListSkeleton />
      ) : isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : events.length === 0 ? (
        <EmptyState
          title="Nenhum evento ainda"
          description="Quando houver um evento, ele aparece aqui."
        />
      ) : (
        <EventList events={events} />
      )}
    </Shell>
  );
}

function ProducerDashboardView() {
  const { data, isLoading, refetch } = useProducerControllerDashboard();
  const dash = data?.data;

  return (
    <Shell>
      <PageHeader
        title="Meus eventos"
        description="Abra um evento para ver os pedidos, os compradores e os lotes."
        actions={
          <Button asChild variant="accent" className="max-sm:w-full">
            <Link href="/painel-produtor/eventos/novo">
              <Plus aria-hidden />
              Criar evento
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <EventListSkeleton />
      ) : !dash ? (
        <LoadError onRetry={() => refetch()} />
      ) : dash.events.length === 0 ? (
        <EmptyState
          title="Você ainda não tem eventos"
          description="Crie o primeiro com nome, data, local e preço. Ele só aparece para o público depois que você publicar."
          action={
            <Button asChild>
              <Link href="/painel-produtor/eventos/novo">Criar evento</Link>
            </Button>
          }
        />
      ) : (
        <>
          <EventList events={dash.events} />
          <section className="mt-14">
            <h2 className="mb-5 text-2xl font-bold">Soma de todos os eventos</h2>
            <StatList
              items={[
                {
                  label: 'Ingressos vendidos',
                  value: dash.totalTicketsSold.toLocaleString('pt-BR'),
                },
                { label: 'Total vendido', value: formatBRLFromCents(dash.totalGrossRevenueCents) },
                {
                  label: 'Taxa',
                  value: formatBRLFromCents(dash.totalPlatformFeeCents),
                  hint: 'Paga por quem compra',
                },
                { label: 'Você recebe', value: formatBRLFromCents(dash.totalNetCents) },
              ]}
            />
          </section>
        </>
      )}
    </Shell>
  );
}

function EventList({ events }: { events: ProducerEventSummary[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {events.map((e) => (
        <li key={e.id}>
          <EventRow event={e} />
        </li>
      ))}
    </ul>
  );
}

function EventRow({ event }: { event: ProducerEventSummary }) {
  const pending = event.kpis?.pendingManualOrdersCount ?? 0;
  return (
    <Link
      href={`/painel-produtor/eventos/${event.slug}`}
      className="group grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 rounded-lg py-5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_auto] sm:gap-x-6"
    >
      <div
        className="aspect-[3/4] w-full self-start rounded-md border border-foreground/10"
        style={posterStyle(event.posterUrl)}
        aria-hidden
      />
      <div className="min-w-0">
        <h2 className="text-lg leading-snug font-bold break-words underline-offset-4 group-hover:underline sm:text-xl">
          {event.title}
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {formatEventDate(event.startsAt)}, às {formatTime(event.startsAt)}
          <br />
          {event.venue.city}, {event.venue.state}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <StatusBadge kind="event" status={event.status} />
          {pending > 0 && (
            <Badge variant="warning">
              {pending === 1 ? '1 pagamento a confirmar' : `${pending} pagamentos a confirmar`}
            </Badge>
          )}
        </div>
      </div>
      <ChevronRight className="size-5 text-muted-foreground sm:order-last" aria-hidden />
      {/* A equipe de vendas não recebe os valores do evento. */}
      {event.kpis && (
        <dl className="col-span-3 grid grid-cols-2 gap-4 sm:col-span-1 sm:grid-cols-[6rem_9rem] sm:text-right">
          <div>
            <dt className="text-sm text-muted-foreground">Vendidos</dt>
            <dd className="text-lg font-bold tabular-nums">
              {event.kpis.ticketsSold.toLocaleString('pt-BR')}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Você recebe</dt>
            <dd className="text-lg font-bold tabular-nums">
              {formatBRLFromCents(event.kpis.netCents)}
            </dd>
          </div>
        </dl>
      )}
    </Link>
  );
}

function EventListSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando eventos">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-5">
          <Skeleton className="h-24 w-18" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      title="Não foi possível carregar os eventos"
      description="Confira sua conexão e tente de novo."
      action={<Button onClick={onRetry}>Tentar de novo</Button>}
    />
  );
}
