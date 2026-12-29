'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { CircleAlert, Mail, Pencil, ScanLine } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { StatList } from '@/components/stat-list';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ProducerControllerListOrdersStatus,
  useProducerControllerConfirmManualPayment,
  useProducerControllerGetEvent,
  useProducerControllerListOrders,
  useProducerControllerPublishEvent,
  useProducerControllerSearchAttendees,
} from '@/generated/api';
import { customInstance } from '@/lib/api';
import { formatBRLFromCents, formatEventDateLong, formatTime } from '@/lib/format';
import { posterStyle } from '@/lib/poster';
import { BatchesTab } from './batches-tab';
import { BuyersTab } from './buyers-tab';
import { EventSettingsPanel } from './event-settings-panel';
import { OrdersTab, type FilterValue } from './orders-tab';
import { cancelOrder, extractErr } from './producer-api';
import { SellByEmailDialog } from './sell-by-email-dialog';

/** Abas que podem ser abertas direto pelo endereço (?aba=compradores). */
const TAB_KEYS = ['pedidos', 'compradores', 'lotes', 'configuracoes'];

export default function EventoDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const requestedTab = useSearchParams().get('aba');
  const [tab, setTab] = useState(
    requestedTab && TAB_KEYS.includes(requestedTab) ? requestedTab : 'pedidos',
  );
  const [filter, setFilterRaw] = useState<FilterValue>('TODOS');
  const [page, setPage] = useState(1);
  const setFilter = (v: FilterValue) => {
    setFilterRaw(v);
    setPage(1);
  };
  const [publishErr, setPublishErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sellOpen, setSellOpen] = useState(false);
  const [attendeeQuery, setAttendeeQuery] = useState('');
  const [attendeePage, setAttendeePage] = useState(1);

  const ev = useProducerControllerGetEvent(slug);
  const orders = useProducerControllerListOrders(
    slug,
    {
      page,
      pageSize: 20,
      ...(filter === 'TODOS'
        ? {}
        : {
            status:
              ProducerControllerListOrdersStatus[
                filter as keyof typeof ProducerControllerListOrdersStatus
              ],
          }),
    },
  );
  const publish = useProducerControllerPublishEvent();
  const confirm = useProducerControllerConfirmManualPayment();
  const cancelMut = useMutation({
    mutationFn: cancelOrder,
    onSuccess: () => {
      orders.refetch();
      ev.refetch();
    },
  });

  const attendeesRes = useProducerControllerSearchAttendees(
    slug,
    { q: attendeeQuery, page: attendeePage, pageSize: 20 },
  );

  const validateManual = useMutation({
    mutationFn: (ticketId: string) =>
      customInstance('/api/v1/producer/tickets/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId }),
      }),
    onSuccess: () => {
      toast.success('Entrada validada');
      attendeesRes.refetch();
    },
    onError: (e: unknown) => {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 409) toast.error('Este ingresso já foi usado');
      else if (status === 404) toast.error('Ingresso não encontrado');
      else if (status === 403) toast.error('Este ingresso é de outro evento');
      else toast.error('Não foi possível validar. Tente de novo.');
    },
  });

  const detail = ev.data?.data;
  const list = orders.data?.data;

  async function onPublish() {
    if (!detail) return;
    setPublishErr(null);
    try {
      await publish.mutateAsync({ id: detail.id });
      toast.success('Evento publicado');
      ev.refetch();
    } catch (e) {
      setPublishErr(extractErr(e));
    }
  }

  async function handleConfirm(orderId: string, reference: string) {
    setErr(null);
    try {
      await confirm.mutateAsync({
        id: orderId,
        data: { reference: reference || undefined },
      });
      orders.refetch();
      ev.refetch();
    } catch (e) {
      setErr(extractErr(e));
      orders.refetch();
    }
  }

  async function handleCancel(orderId: string) {
    setErr(null);
    try {
      await cancelMut.mutateAsync(orderId);
    } catch (e) {
      setErr(extractErr(e));
      orders.refetch();
    }
  }

  function showPending() {
    setTab('pedidos');
    setFilter('PENDING');
  }

  return (
    <RoleGate allow={['PRODUCER', 'ADMIN', 'STAFF']}>
      {(user) => {
        const isStaff = user.role === 'STAFF';
        const pending = detail?.kpis?.pendingManualOrdersCount ?? 0;
        // Vender por e-mail só existe com o evento publicado; antes disso a
        // ação principal da tela é publicar.
        const isDraft = detail?.status === 'DRAFT';

        return (
          <div className="flex min-h-dvh flex-col">
            <ProducerHeader scope={user.role === 'ADMIN' ? 'admin' : 'producer'} />
            <main className="page-container flex-1 pt-5 pb-16 sm:pt-8">
              {ev.isLoading ? (
                <div aria-busy="true" aria-label="Carregando evento">
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="mt-5 h-12 w-3/4" />
                  <Skeleton className="mt-4 h-6 w-1/2" />
                  <Skeleton className="mt-8 h-28" />
                </div>
              ) : !detail ? (
                <EmptyState
                  title="Evento não encontrado"
                  description="O link pode estar errado, ou a conexão falhou."
                  action={
                    <>
                      <Button onClick={() => ev.refetch()}>Tentar de novo</Button>
                      <Button asChild variant="outline">
                        <Link href="/painel-produtor">Voltar aos eventos</Link>
                      </Button>
                    </>
                  }
                />
              ) : (
                <>
                  <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_8.5rem] sm:gap-10">
                    <div className="min-w-0">
                      <PageHeader
                        back={{ href: '/painel-produtor', label: 'Todos os eventos' }}
                        title={detail.title}
                        className="mb-0"
                      />
                      <div className="mt-4 space-y-1 text-[17px]">
                        <p>
                          {formatEventDateLong(detail.startsAt)}, às {formatTime(detail.startsAt)}
                        </p>
                        <p className="text-muted-foreground">
                          {detail.venue.name}, {detail.venue.city}, {detail.venue.state}
                        </p>
                      </div>
                      <div className="mt-4">
                        <StatusBadge kind="event" status={detail.status} />
                      </div>
                      <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {isDraft && !isStaff && (
                          <Button
                            onClick={onPublish}
                            variant="accent"
                            disabled={publish.isPending}
                            className="max-sm:col-span-2"
                          >
                            {publish.isPending ? 'Publicando…' : 'Publicar evento'}
                          </Button>
                        )}
                        <Button
                          onClick={() => setSellOpen(true)}
                          variant={isDraft ? 'outline' : 'accent'}
                          disabled={detail.status !== 'PUBLISHED'}
                          className="max-sm:col-span-2"
                        >
                          <Mail aria-hidden />
                          Vender por e-mail
                        </Button>
                        {/* A rota da portaria só aceita PRODUCER e ADMIN: para a
                            equipe o botão levaria de volta à página inicial. */}
                        {!isStaff && (
                          <Button asChild variant="outline">
                            <Link href={`/painel-produtor/eventos/${slug}/portaria`}>
                              <ScanLine aria-hidden />
                              Portaria
                            </Link>
                          </Button>
                        )}
                        {!isStaff && (
                          <Button asChild variant="outline">
                            <Link href={`/painel-produtor/eventos/${slug}/editar`}>
                              <Pencil aria-hidden />
                              Editar
                            </Link>
                          </Button>
                        )}
                      </div>
                      {publishErr && (
                        <Alert variant="destructive" className="mt-4">
                          <AlertDescription>{publishErr}</AlertDescription>
                        </Alert>
                      )}
                    </div>
                    <div
                      className="hidden aspect-[3/4] w-full rounded-lg border border-foreground/10 sm:block"
                      style={posterStyle(detail.posterUrl)}
                      aria-hidden
                    />
                  </div>

                  {pending > 0 && !isStaff && (
                    <div className="mt-8 flex flex-col gap-4 rounded-xl border border-warning/25 bg-warning-soft p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex gap-3">
                        <CircleAlert className="mt-0.5 size-6 shrink-0 text-warning" aria-hidden />
                        <div>
                          <p className="text-lg leading-snug font-bold">
                            {pending === 1
                              ? '1 pedido espera você confirmar o pagamento'
                              : `${pending} pedidos esperam você confirmar o pagamento`}
                          </p>
                          <p className="mt-1 text-[15px]">
                            O ingresso só é emitido depois da sua confirmação.
                          </p>
                        </div>
                      </div>
                      <Button onClick={showPending} className="shrink-0">
                        Ver pendentes
                      </Button>
                    </div>
                  )}

                  {detail.kpis && (
                    <StatList
                      className="mt-8"
                      items={[
                        {
                          label: 'Ingressos vendidos',
                          value: detail.kpis.ticketsSold.toLocaleString('pt-BR'),
                          hint: `${detail.kpis.ticketsValidated.toLocaleString('pt-BR')} já entraram`,
                        },
                        {
                          label: 'Total vendido',
                          value: formatBRLFromCents(detail.kpis.grossRevenueCents),
                        },
                        {
                          label: 'Taxa',
                          value: formatBRLFromCents(detail.kpis.platformFeeCents),
                          hint: `${(detail.platformFeeRate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% pagos por quem compra`,
                        },
                        {
                          label: 'Você recebe',
                          value: formatBRLFromCents(detail.kpis.netCents),
                          hint: 'O preço cheio dos ingressos',
                        },
                      ]}
                    />
                  )}

                  {sellOpen && (
                    <SellByEmailDialog
                      event={detail}
                      open={sellOpen}
                      onOpenChange={setSellOpen}
                      onSold={() => {
                        orders.refetch();
                        ev.refetch();
                      }}
                    />
                  )}

                  <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="mt-10 gap-0">
                    {/* No celular a faixa sangra até a borda da tela: se as abas
                        não couberem, o corte parece uma pista que rola. */}
                    <TabsList
                      variant="line"
                      className="max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:max-w-none max-sm:gap-5 max-sm:px-4"
                    >
                      <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
                      <TabsTrigger value="compradores">Compradores</TabsTrigger>
                      {!isStaff && <TabsTrigger value="lotes">Lotes</TabsTrigger>}
                      {!isStaff && <TabsTrigger value="configuracoes">Configurações</TabsTrigger>}
                    </TabsList>

                    <TabsContent value="pedidos">
                      <OrdersTab
                        list={list}
                        isLoading={orders.isLoading}
                        isFetching={orders.isFetching}
                        isError={orders.isError}
                        onRetry={() => orders.refetch()}
                        filter={filter}
                        onFilterChange={setFilter}
                        onPageChange={setPage}
                        canManage={!isStaff}
                        error={err}
                        cancelling={cancelMut.isPending}
                        onConfirm={handleConfirm}
                        onCancel={handleCancel}
                      />
                    </TabsContent>

                    <TabsContent value="compradores">
                      <BuyersTab
                        data={attendeesRes.data?.data}
                        isFetching={attendeesRes.isFetching}
                        isError={attendeesRes.isError}
                        onRetry={() => attendeesRes.refetch()}
                        query={attendeeQuery}
                        onQueryChange={(q) => {
                          setAttendeeQuery(q);
                          setAttendeePage(1);
                        }}
                        onPageChange={setAttendeePage}
                        validating={validateManual.isPending}
                        onValidate={(ticketId) => validateManual.mutate(ticketId)}
                      />
                    </TabsContent>

                    {!isStaff && (
                      <TabsContent value="lotes">
                        <BatchesTab event={detail} onChanged={() => ev.refetch()} />
                      </TabsContent>
                    )}
                    {!isStaff && (
                      <TabsContent value="configuracoes">
                        <EventSettingsPanel event={detail} onChanged={() => ev.refetch()} />
                      </TabsContent>
                    )}
                  </Tabs>
                </>
              )}
            </main>
          </div>
        );
      }}
    </RoleGate>
  );
}
