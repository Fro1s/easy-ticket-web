'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { StatList } from '@/components/stat-list';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useProducerControllerDashboard,
  useAdminControllerListProducers,
  useAdminControllerReassignEvent,
  useAdminControllerArchiveEvent,
  useAdminControllerUnarchiveEvent,
} from '@/generated/api';
import type { ProducerEventSummary } from '@/generated/api';
import { formatBRLFromCents, formatEventDate, formatTime } from '@/lib/format';
import { PAYMENT_PROVIDER_PT, tr } from '@/lib/i18n';

export default function AdminPage() {
  const { data, isLoading, refetch } = useProducerControllerDashboard();
  const dash = data?.data;
  const producersQuery = useAdminControllerListProducers();
  const orgs = producersQuery.data?.data.items ?? [];
  const reassign = useAdminControllerReassignEvent();
  const archive = useAdminControllerArchiveEvent();
  const unarchive = useAdminControllerUnarchiveEvent();

  function handleReassign(eventId: string, producerId: string) {
    reassign.mutate(
      { eventId, data: { producerId } },
      {
        onSuccess: () => {
          toast.success('Evento passado para outro produtor');
          refetch();
        },
        onError: () => toast.error('Não foi possível passar o evento. Tente de novo.'),
      },
    );
  }

  function handleArchiveToggle(eventId: string, isArchived: boolean) {
    const mut = isArchived ? unarchive : archive;
    mut.mutate(
      { id: eventId },
      {
        onSuccess: () => {
          toast.success(isArchived ? 'Evento reativado' : 'Evento desativado');
          refetch();
        },
        onError: () =>
          toast.error(isArchived
              ? 'Não foi possível reativar o evento. Tente de novo.'
              : 'Não foi possível desativar o evento. Tente de novo.'),
      },
    );
  }

  return (
    <RoleGate allow={['ADMIN']}>
      {() => (
        <>
          <ProducerHeader scope="admin" />
          <main className="page-container pt-8 pb-16 sm:pt-10">
            <PageHeader
              title="Resumo da plataforma"
              description="As vendas e os eventos de todos os produtores."
              actions={
                <Button asChild variant="accent">
                  <Link href="/painel-produtor/eventos/novo">Criar evento</Link>
                </Button>
              }
            />

            {isLoading ? (
              <div aria-busy="true" aria-label="Carregando resumo" className="space-y-4">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : dash ? (
              <>
                <StatList
                  className="mb-10"
                  items={[
                    { label: 'Vendas', value: formatBRLFromCents(dash.totalGrossRevenueCents) },
                    {
                      label: 'Taxa da Easy Ticket',
                      value: formatBRLFromCents(dash.totalPlatformFeeCents),
                    },
                    {
                      label: 'Líquido dos produtores',
                      value: formatBRLFromCents(dash.totalNetCents),
                    },
                    {
                      label: 'Ingressos vendidos',
                      value: dash.totalTicketsSold.toLocaleString('pt-BR'),
                    },
                  ]}
                />

                <h2 className="text-2xl font-bold">Todos os eventos</h2>
                <p className="mt-1 mb-5 max-w-[60ch] text-base text-muted-foreground">
                  Desativar tira o evento do site. Você pode reativar quando quiser.
                </p>

                {dash.events.length === 0 ? (
                  <EmptyState
                    title="Nenhum evento ainda"
                    description="Os eventos criados pelos produtores aparecem aqui."
                  />
                ) : (
                  <>
                    <Table className="max-lg:hidden">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-0">Evento</TableHead>
                          <TableHead>Situação</TableHead>
                          <TableHead className="text-right">Vendidos</TableHead>
                          <TableHead className="text-right">Líquido</TableHead>
                          <TableHead>Produtor</TableHead>
                          <TableHead className="pr-0">
                            <span className="sr-only">Ativar ou desativar</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dash.events.map((e) => (
                          <TableRow key={e.id}>
                            <TableCell className="pl-0 whitespace-normal">
                              <EventInfo event={e} />
                            </TableCell>
                            <TableCell>
                              <EventBadges event={e} />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {(e.kpis?.ticketsSold ?? 0).toLocaleString('pt-BR')}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatBRLFromCents(e.kpis?.netCents ?? 0)}
                            </TableCell>
                            <TableCell>
                              <ProducerSelect
                                event={e}
                                orgs={orgs}
                                onSelect={handleReassign}
                                className="w-44 data-[size=default]:h-10"
                              />
                            </TableCell>
                            <TableCell className="pr-0 text-right">
                              <ArchiveButton event={e} onToggle={handleArchiveToggle} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    <ul className="border-t border-border lg:hidden">
                      {dash.events.map((e) => (
                        <li key={e.id} className="space-y-4 border-b border-border py-5">
                          <EventBadges event={e} />
                          <EventInfo event={e} />
                          <dl className="flex gap-10">
                            <div>
                              <dt className="text-sm text-muted-foreground">Vendidos</dt>
                              <dd className="text-lg font-bold tabular-nums">
                                {(e.kpis?.ticketsSold ?? 0).toLocaleString('pt-BR')}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-sm text-muted-foreground">Líquido</dt>
                              <dd className="text-lg font-bold tabular-nums">
                                {formatBRLFromCents(e.kpis?.netCents ?? 0)}
                              </dd>
                            </div>
                          </dl>
                          <div className="flex gap-2">
                            <ProducerSelect
                              event={e}
                              orgs={orgs}
                              onSelect={handleReassign}
                              className="min-w-0 flex-1 data-[size=default]:h-11"
                            />
                            <ArchiveButton event={e} onToggle={handleArchiveToggle} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : (
              <Alert variant="destructive">
                <AlertDescription>
                  Não foi possível carregar o resumo. Recarregue a página para tentar de novo.
                </AlertDescription>
              </Alert>
            )}
          </main>
        </>
      )}
    </RoleGate>
  );
}

function EventInfo({ event: e }: { event: ProducerEventSummary }) {
  return (
    <div className="min-w-0">
      <Link
        href={`/painel-produtor/eventos/${e.slug}`}
        className="text-[17px] font-semibold break-words underline-offset-4 hover:underline max-lg:underline"
      >
        {e.title}
      </Link>
      <p className="mt-0.5 text-[15px] text-muted-foreground">{e.artist}</p>
      <p className="text-[15px] text-muted-foreground">
        {formatEventDate(e.startsAt)} de {new Date(e.startsAt).getFullYear()}, às{' '}
        {formatTime(e.startsAt)}, {e.venue.city}/{e.venue.state}
      </p>
    </div>
  );
}

function EventBadges({ event: e }: { event: ProducerEventSummary }) {
  const pending = e.kpis?.pendingManualOrdersCount ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-start lg:gap-1.5">
      <StatusBadge kind="event" status={e.status} />
      {pending > 0 && (
        <Badge variant="warning">
          {pending === 1 ? '1 pedido a confirmar' : `${pending} pedidos a confirmar`}
        </Badge>
      )}
      <span className="text-sm text-muted-foreground">
        {tr(PAYMENT_PROVIDER_PT, e.paymentProvider)}
      </span>
    </div>
  );
}

function ProducerSelect({
  event,
  orgs,
  onSelect,
  className,
}: {
  event: ProducerEventSummary;
  orgs: { id: string; name: string }[];
  onSelect: (eventId: string, producerId: string) => void;
  className?: string;
}) {
  return (
    <Select
      value=""
      onValueChange={(producerId) => producerId && onSelect(event.id, producerId)}
      items={orgs.map((o) => ({ value: o.id, label: o.name }))}
    >
      <SelectTrigger aria-label={`Passar ${event.title} para outro produtor`} className={className}>
        <SelectValue placeholder="Mudar produtor" />
      </SelectTrigger>
      <SelectContent>
        {orgs.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ArchiveButton({
  event: e,
  onToggle,
}: {
  event: ProducerEventSummary;
  onToggle: (eventId: string, isArchived: boolean) => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => onToggle(e.id, e.status === 'ARCHIVED')}
      disabled={e.status !== 'PUBLISHED' && e.status !== 'ARCHIVED'}
    >
      {e.status === 'ARCHIVED' ? 'Reativar' : 'Desativar'}
    </Button>
  );
}
