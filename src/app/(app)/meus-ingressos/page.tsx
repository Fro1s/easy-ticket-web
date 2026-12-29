'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { FilterChips } from '@/components/filter-chips';
import { PageHeader } from '@/components/page-header';
import { RequireAuth } from '@/components/require-auth';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMeControllerTickets,
  MyTicketItemStatus,
  type MyTicketItem,
} from '@/generated/api';
import { formatEventDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { posterStyle } from '@/lib/poster';
import { ticketLabel } from '@/lib/sector-label';

type StatusFilter = 'TODOS' | keyof typeof MyTicketItemStatus;

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'VALID', label: 'Válidos' },
  { key: 'USED', label: 'Usados' },
  { key: 'TRANSFERRED', label: 'Transferidos' },
  { key: 'REFUNDED', label: 'Reembolsados' },
];

// A API não informa o fim do evento. A folga mantém em "Próximos" o ingresso de
// quem chega à portaria depois do horário de início.
const PAST_AFTER_MS = 12 * 60 * 60_000;

type EventGroup = { event: MyTicketItem['event']; tickets: MyTicketItem[] };

function groupByEvent(tickets: MyTicketItem[]): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const ticket of tickets) {
    const group = groups.get(ticket.event.id);
    if (group) group.tickets.push(ticket);
    else groups.set(ticket.event.id, { event: ticket.event, tickets: [ticket] });
  }
  return [...groups.values()];
}

export default function MeusIngressosPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container flex-1 pt-8 pb-14 sm:pt-12 sm:pb-20">
        <RequireAuth>{() => <TicketsContent />}</RequireAuth>
      </main>
      <SiteFooter />
    </div>
  );
}

function TicketsContent() {
  const [filter, setFilter] = React.useState<StatusFilter>('TODOS');
  const [now] = React.useState(() => Date.now());

  const ticketsQuery = useMeControllerTickets({
    page: 1,
    pageSize: 60,
    ...(filter !== 'TODOS' ? { status: filter } : {}),
  });

  const groups = groupByEvent(ticketsQuery.data?.data.items ?? []);
  const isPast = (g: EventGroup) =>
    new Date(g.event.startsAt).getTime() + PAST_AFTER_MS < now;
  const upcoming = groups.filter((g) => !isPast(g));
  // A API ordena do mais antigo ao mais novo; nos passados interessa o recente.
  const past = groups.filter(isPast).reverse();

  return (
    <>
      <PageHeader
        title="Meus ingressos"
        description="Toque no ingresso para abrir o QR Code que você mostra na portaria."
      />

      <FilterChips
        label="Situação do ingresso"
        options={STATUS_FILTERS}
        value={filter}
        onChange={setFilter}
        className="mb-8"
      />

      {ticketsQuery.isLoading ? (
        <TicketsSkeleton />
      ) : ticketsQuery.isError ? (
        <LoadError onRetry={() => void ticketsQuery.refetch()} />
      ) : groups.length === 0 ? (
        <NoTickets filter={filter} onClear={() => setFilter('TODOS')} />
      ) : (
        <div className="space-y-12">
          {upcoming.length > 0 && (
            <EventSection id="proximos" title="Próximos eventos" groups={upcoming} />
          )}
          {past.length > 0 && (
            <EventSection id="passados" title="Eventos que já passaram" groups={past} muted />
          )}
        </div>
      )}
    </>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-4">
      <Alert variant="destructive">
        <AlertDescription>
          Não foi possível carregar seus ingressos. Confira sua internet e tente de novo.
        </AlertDescription>
      </Alert>
      <Button variant="outline" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

function NoTickets({ filter, onClear }: { filter: StatusFilter; onClear: () => void }) {
  if (filter === 'TODOS') {
    return (
      <EmptyState
        title="Você ainda não tem ingressos"
        description="Depois da compra, seus ingressos aparecem aqui com o QR Code de entrada."
        action={
          <Button asChild variant="accent">
            <Link href="/eventos">Ver eventos</Link>
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      title="Nenhum ingresso nesta situação"
      action={
        <Button variant="outline" onClick={onClear}>
          Ver todos os ingressos
        </Button>
      }
    />
  );
}

function EventSection({
  id,
  title,
  groups,
  muted,
}: {
  id: string;
  title: string;
  groups: EventGroup[];
  muted?: boolean;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-4 text-2xl font-bold">
        {title}
      </h2>
      <ul className="grid items-start gap-5 lg:grid-cols-2">
        {groups.map((group) => (
          <EventTickets key={group.event.id} group={group} muted={muted} />
        ))}
      </ul>
    </section>
  );
}

/** Um evento e os ingressos da pessoa para ele, cada um com seu QR Code. */
function EventTickets({ group, muted }: { group: EventGroup; muted?: boolean }) {
  const { event, tickets } = group;
  return (
    <li
      className={cn(
        'min-w-0 overflow-hidden rounded-xl border',
        muted ? 'border-border' : 'border-foreground',
      )}
    >
      <div className="flex gap-4 p-4 sm:p-5">
        <div
          aria-hidden
          className={cn('h-24 w-20 shrink-0 rounded-lg', muted && 'grayscale')}
          style={posterStyle(event.posterUrl)}
        />
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-xl leading-tight font-bold break-words">
            {event.title}
          </h3>
          <p className="mt-1.5 text-base">
            {formatEventDate(event.startsAt)}, {formatTime(event.startsAt)}
          </p>
          <p className="text-[15px] text-muted-foreground">
            {event.venueName}, {event.venueCity}
          </p>
        </div>
      </div>

      <ul
        className={cn(
          'border-t-2 border-dashed',
          muted ? 'border-border' : 'border-foreground/30',
        )}
      >
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} />
        ))}
      </ul>
    </li>
  );
}

function TicketRow({ ticket }: { ticket: MyTicketItem }) {
  const offer = ticketLabel(ticket.batchName, ticket.sector.name);
  return (
    <li className="border-t border-border first:border-t-0">
      <Link
        href={`/meus-ingressos/${ticket.id}`}
        className="flex items-center gap-3 px-4 py-3.5 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <p className="text-base leading-snug font-semibold wrap-anywhere">{ticket.holderName ?? offer}</p>
          {ticket.holderName && <p className="truncate text-[15px]">{offer}</p>}
          <p className="text-sm text-muted-foreground tabular-nums">{ticket.shortCode}</p>
        </div>
        {ticket.status === 'VALID' ? (
          <span className="shrink-0 text-[15px] font-semibold">Abrir QR Code</span>
        ) : (
          <StatusBadge kind="ticket" status={ticket.status} />
        )}
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}

function TicketsSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-5 lg:grid-cols-2">
      <Skeleton className="h-52 rounded-xl" />
      <Skeleton className="h-52 rounded-xl" />
    </div>
  );
}
