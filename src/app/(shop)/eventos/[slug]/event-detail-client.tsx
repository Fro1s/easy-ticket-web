'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { CalendarDays, ChevronLeft, MapPin, Minus, Plus, UserRound } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import {
  OfferPicker,
  OfferRow,
  shouldShowOfferPicker,
  type OfferOption,
} from '@/components/offer-picker';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useEventsControllerFindBySlug,
  useEventsControllerAvailability,
  useOrdersControllerCreate,
  type SectorResponse,
  type EventBatchInfo,
} from '@/generated/api';
import { getAccessToken } from '@/lib/auth';
import { formatBRLFromCents, formatEventDateLong, formatTime } from '@/lib/format';
import { posterStyle } from '@/lib/poster';
import { displaySectorLabel } from '@/lib/sector-label';

export default function EventDetailClient({ slug }: { slug: string }) {
  const router = useRouter();

  const eventQuery = useEventsControllerFindBySlug(slug);
  const availabilityQuery = useEventsControllerAvailability(slug, {
    query: { refetchInterval: 30_000, enabled: Boolean(eventQuery.data) },
  });

  const event = eventQuery.data?.data;
  const availability = availabilityQuery.data?.data;

  const [sectorId, setSectorId] = React.useState<string | null>(null);
  // batchId do combo selecionado; null = comprar o lote avulso ativo do setor
  const [selectedComboId, setSelectedComboId] = React.useState<string | null>(null);
  const [qty, setQty] = React.useState(2);
  const [orderError, setOrderError] = React.useState<string | null>(null);
  const createOrder = useOrdersControllerCreate();

  React.useEffect(() => {
    if (!event || sectorId) return;
    const firstWithStock = event.sectors.find((s) => {
      const live = availability?.sectors.find((a) => a.id === s.id);
      const avail = live?.available ?? s.capacity - s.sold - s.reserved;
      return avail > 0;
    });
    setSectorId((firstWithStock ?? event.sectors[0])?.id ?? null);
  }, [event, availability, sectorId]);

  if (eventQuery.isLoading) {
    return (
      <Shell>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
          <div>
            <Skeleton className="aspect-[3/4] max-w-60 rounded-lg" />
            <Skeleton className="mt-8 h-14 w-3/4" />
            <Skeleton className="mt-4 h-6 w-1/2" />
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </Shell>
    );
  }

  if (eventQuery.isError || !event) {
    // Falha de rede não é "evento não existe": dizer isso faria a pessoa
    // desistir de um link que está certo.
    const missing = isAxiosError(eventQuery.error) && eventQuery.error.response?.status === 404;
    return (
      <Shell>
        <EmptyState
          title={missing ? 'Evento não encontrado' : 'Não foi possível abrir o evento'}
          description={
            missing
              ? 'O link pode estar errado ou o evento saiu do ar.'
              : 'Confira sua conexão e tente de novo.'
          }
          action={
            missing ? (
              <Button asChild>
                <Link href="/eventos">Ver outros eventos</Link>
              </Button>
            ) : (
              <Button onClick={() => eventQuery.refetch()}>Tentar de novo</Button>
            )
          }
        />
      </Shell>
    );
  }

  // Produtor pediu para não expor o estoque: a API já devolve as contagens
  // mascaradas (só disponível/esgotado), então aqui é só trocar os rótulos que
  // mostrariam números.
  const hideRemaining = event.hideRemainingTickets ?? false;

  const selected = event.sectors.find((s) => s.id === sectorId) ?? event.sectors[0];

  const selectedCombo =
    selectedComboId != null
      ? selected.comboBatches?.find((c) => c.id === selectedComboId) ?? null
      : null;
  const offerBatch = selectedCombo ?? selected.activeBatch;
  const offerTpu = offerBatch?.ticketsPerUnit ?? 1;
  const isComboOffer = offerTpu > 1;

  // Combos não têm número "live" no availability — o backend só publica o
  // agregado do setor, então o estoque de cada combo vem do próprio payload.
  const comboOptions: OfferOption[] = (selected.comboBatches ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    priceCents: c.priceCents,
    ticketsPerUnit: c.ticketsPerUnit,
    available: c.available,
  }));

  // Estoque do lote avulso: usa o número "live" do setor, que é o que o
  // backend recalcula a cada 30s a partir do lote ativo.
  const individualStock = getOfferAvailability(
    selected,
    selected.activeBatch,
    null,
    availability?.sectors,
  );

  // Estoque da OFERTA selecionada (lote avulso ou combo), não do setor agregado.
  // Lote/combo têm estoques independentes — combo de 3 não compartilha com o lote único.
  const liveStock = getOfferAvailability(selected, offerBatch, selectedCombo, availability?.sectors);

  const maxQty = isComboOffer ? 1 : Math.min(2, Math.max(1, liveStock));
  const safeQty = Math.min(qty, maxQty);

  // Ingressos que o pedido emite de fato: 2 unidades de um combo de 4 = 8.
  const totalTickets = safeQty * offerTpu;

  const unitCents = offerBatch?.priceCents ?? 0;
  const unit = unitCents / 100;
  const subtotal = unit * safeQty;
  const feeRate = event.platformFeeRate ?? 0;
  const fee = unit * feeRate * safeQty;
  const total = subtotal + fee;
  const feePctLabel = (feeRate * 100).toFixed(2).replace(/[.,]?0+$/, '').replace('.', ',');

  async function goToCheckout() {
    if (createOrder.isPending) return; // anti-flood: ignora cliques repetidos
    setOrderError(null);
    if (!getAccessToken()) {
      const next = encodeURIComponent(`/eventos/${event!.slug}`);
      router.push(`/entrar?next=${next}`);
      return;
    }
    try {
      const res = await createOrder.mutateAsync({
        data: {
          eventSlug: event!.slug,
          items: [
            {
              sectorId: selected.id,
              qty: safeQty,
              ...(selectedComboId ? { batchId: selectedComboId } : {}),
            },
          ],
        },
      });
      router.push(`/checkout/${res.data.id}`);
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as { message?: string | string[] } | undefined;
        const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
        if (status === 409) {
          setOrderError(message ?? 'Esse setor acabou de esgotar. Escolha outro.');
        } else if (status === 401) {
          const next = encodeURIComponent(`/eventos/${event!.slug}`);
          router.push(`/entrar?next=${next}`);
        } else {
          setOrderError(message ?? 'Não foi possível iniciar a compra agora.');
        }
      } else {
        setOrderError('Não foi possível iniciar a compra agora.');
      }
    }
  }

  const soldOut = liveStock <= 0;
  const buyLabel = soldOut
    ? 'Esgotado'
    : createOrder.isPending
      ? 'Reservando…'
      : 'Ir para o pagamento';

  // Muitos eventos repetem o artista no título; só mostramos quando acrescenta.
  const showArtist =
    event.artist && !event.title.toLowerCase().includes(event.artist.toLowerCase());

  return (
    <Shell mobileBar>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
        <div className="min-w-0">
          <div className="grid gap-6 sm:grid-cols-[15rem_minmax(0,1fr)] sm:gap-8">
            <div
              className="aspect-[3/4] w-full max-w-60 rounded-lg border border-foreground/10"
              style={posterStyle(event.posterUrl)}
            />
            <div className="min-w-0">
          <h1 className="font-poster text-[44px] leading-[0.95] break-words sm:text-6xl">
            {event.title}
          </h1>
          {showArtist && <p className="mt-2 text-xl">{event.artist}</p>}

          <ul className="mt-6 space-y-4 text-[17px]">
            <Fact icon={CalendarDays} title={formatEventDateLong(event.startsAt)}>
              Começa às {formatTime(event.startsAt)}. Portões abrem às {formatTime(event.doorsAt)}.
            </Fact>
            <Fact icon={MapPin} title={event.venue.name}>
              {event.venue.city}, {event.venue.state}
            </Fact>
            <Fact
              icon={UserRound}
              title={
                event.ageRating > 0
                  ? `Classificação: ${event.ageRating} anos`
                  : 'Classificação livre'
              }
            />
          </ul>
            </div>
          </div>

          <div className="mt-10 space-y-10 border-t border-border pt-10">
            {/* Com um setor só não há setor a escolher: a lista repetiria o que
                o seletor de ingresso abaixo já mostra. */}
            {event.sectors.length > 1 && (
              <section>
                <h2 className="text-2xl font-bold">Escolha o setor</h2>
                <div
                  role="radiogroup"
                  aria-label="Setores"
                  className="mt-5 flex flex-col gap-3"
                >
                  {event.sectors.map((sector) => {
                    const avail = getOfferAvailability(
                      sector,
                      sector.activeBatch,
                      null,
                      availability?.sectors,
                    );
                    const tpu = sector.activeBatch?.ticketsPerUnit ?? 1;
                    const priceCents = sector.activeBatch?.priceCents ?? 0;
                    // Com o estoque escondido, um setor comprável não diz nada:
                    // estar clicável já é o sinal. Só o esgotado avisa.
                    const stock =
                      avail <= 0
                        ? 'Esgotado'
                        : hideRemaining
                          ? null
                          : `${avail.toLocaleString('pt-BR')} disponíveis`;
                    const perTicket =
                      tpu > 1
                        ? `${formatBRLFromCents(Math.round(priceCents / tpu))} por ingresso`
                        : null;
                    const batchName = displaySectorLabel(sector);
                    return (
                      <OfferRow
                        key={sector.id}
                        name="sector"
                        label={
                          batchName === sector.name ? sector.name : `${sector.name}, ${batchName}`
                        }
                        badge={tpu > 1 ? `${tpu} ingressos` : undefined}
                        hint={[perTicket, stock].filter(Boolean).join(', ')}
                        priceCents={sector.activeBatch ? priceCents : null}
                        checked={sector.id === selected.id}
                        disabled={avail <= 0}
                        onSelect={() => {
                          setSectorId(sector.id);
                          setSelectedComboId(null);
                        }}
                      />
                    );
                  })}
                </div>
              </section>
            )}

            {/* Lote individual e combos são ofertas paralelas do setor, com
                estoque e preço próprios, e só uma é comprada por pedido. */}
            {shouldShowOfferPicker({
              sectorCount: event.sectors.length,
              comboCount: comboOptions.length,
            }) && (
              <OfferPicker
                combos={comboOptions}
                individual={
                  selected.activeBatch
                    ? {
                        name: displaySectorLabel(selected),
                        priceCents: selected.activeBatch.priceCents,
                        available: individualStock,
                      }
                    : null
                }
                selectedComboId={selectedComboId}
                onSelect={setSelectedComboId}
                hideRemaining={hideRemaining}
              />
            )}
          </div>
        </div>

        <aside className="lg:row-span-2">
          <div className="rounded-xl border border-foreground lg:sticky lg:top-6">
            <div className="p-5 sm:p-6">
              <h2 className="text-xl font-bold">Resumo da compra</h2>
              <p className="mt-3 text-[17px] font-semibold">
                {selectedCombo ? selectedCombo.name : displaySectorLabel(selected)}
              </p>
              {/* Total real de ingressos do pedido (quantidade × ingressos por
                  unidade). O setor só entra quando há mais de um. */}
              <p className="text-[15px] text-muted-foreground">
                {totalTickets === 1 ? '1 ingresso' : `${totalTickets} ingressos`}
                {event.sectors.length > 1 && `, setor ${selected.name}`}
              </p>

              <div className="mt-5 flex items-center justify-between gap-4">
                <span className="text-base">
                  Quantidade
                  {/* O backend aceita no máximo 1 combo por pedido; sem o aviso
                      o botão + parece quebrado. */}
                  {isComboOffer && (
                    <span className="block text-sm text-muted-foreground">
                      1 combo por pedido
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Diminuir quantidade"
                    onClick={() => setQty(Math.max(1, safeQty - 1))}
                    disabled={safeQty <= 1}
                  >
                    <Minus />
                  </Button>
                  <span
                    aria-live="polite"
                    className="w-10 text-center text-lg font-bold tabular-nums"
                  >
                    {safeQty}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Aumentar quantidade"
                    onClick={() => setQty(Math.min(maxQty, safeQty + 1))}
                    disabled={safeQty >= maxQty}
                  >
                    <Plus />
                  </Button>
                </div>
              </div>
              {!hideRemaining && liveStock > 0 && liveStock <= 10 ? (
                <p className="mt-3 text-[15px] font-medium text-warning">
                  {liveStock === 1 ? 'Resta 1 disponível' : `Restam ${liveStock} disponíveis`}
                </p>
              ) : null}

              <dl className="mt-6 space-y-2 text-base tabular-nums">
                <div className="flex justify-between gap-4">
                  <dt>
                    {safeQty} × {formatBRLFromCents(unitCents)}
                  </dt>
                  <dd>{formatBRLFromCents(subtotal * 100)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>{feeRate > 0 ? `Taxa de ${feePctLabel}%` : 'Taxa'}</dt>
                  <dd>{feeRate > 0 ? formatBRLFromCents(fee * 100) : 'Sem taxa'}</dd>
                </div>
              </dl>
            </div>

            <div className="relative border-t-2 border-dashed border-foreground/30">
              <span
                aria-hidden
                className="absolute -top-2.5 -left-[11px] size-5 rounded-full border border-foreground bg-background [clip-path:inset(0_0_0_50%)]"
              />
              <span
                aria-hidden
                className="absolute -top-2.5 -right-[11px] size-5 rounded-full border border-foreground bg-background [clip-path:inset(0_50%_0_0)]"
              />
            </div>

            <div className="p-5 sm:p-6">
              <p className="flex items-baseline justify-between gap-4">
                <span className="text-base">Total</span>
                <span className="text-3xl font-bold tabular-nums">
                  {formatBRLFromCents(total * 100)}
                </span>
              </p>
              <Button
                variant="accent"
                size="lg"
                full
                className="mt-5"
                onClick={goToCheckout}
                disabled={soldOut || createOrder.isPending}
              >
                {buyLabel}
              </Button>
              {/* A API só calcula a taxa do meio de pagamento no checkout, e o
                  evento público não diz se ela existe. */}
              <p className="mt-3 text-sm text-muted-foreground">
                Se o meio de pagamento tiver taxa própria, você a vê na próxima tela, antes de
                pagar.
              </p>
              {orderError ? (
                <Alert variant="destructive" className="mt-4">
                  <AlertDescription>{orderError}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          </div>
        </aside>

        {event.description && (
          <section className="min-w-0 border-t border-border pt-10">
            <h2 className="text-2xl font-bold">Sobre o evento</h2>
            {/* Texto livre do produtor: uma URL longa estoura a largura da
                página se não puder quebrar no meio. */}
            <p className="mt-4 max-w-[68ch] text-[17px] leading-relaxed whitespace-pre-line wrap-anywhere">
              {event.description}
            </p>
          </section>
        )}
      </div>

      {/* Barra de compra fixa no celular: o total com taxa e o botão ficam
          sempre à vista. O padding soma a safe-area do iPhone. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        {orderError ? (
          <p role="alert" className="mb-2 text-[15px] text-destructive">
            {orderError}
          </p>
        ) : null}
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">
              Total{feeRate > 0 ? ' com a taxa' : ''}
            </p>
            <p className="truncate text-[22px] leading-tight font-bold tabular-nums">
              {formatBRLFromCents(total * 100)}
            </p>
          </div>
          <Button
            variant="accent"
            onClick={goToCheckout}
            disabled={soldOut || createOrder.isPending}
            className="shrink-0"
          >
            {buyLabel}
          </Button>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children, mobileBar }: { children: React.ReactNode; mobileBar?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container pt-5 pb-14 sm:pb-20">
        <Link
          href="/eventos"
          className="tap-target mb-4 inline-flex items-center gap-1 text-[15px] underline-offset-4 hover:underline"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Todos os eventos
        </Link>
        {children}
      </main>
      <SiteFooter />
      {/* Espaço para a barra fixa não cobrir o rodapé. */}
      {mobileBar && <div className="h-24 lg:hidden" />}
    </div>
  );
}

function Fact({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <Icon className="mt-0.5 size-5.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <p className="text-base text-muted-foreground">{children}</p>}
      </div>
    </li>
  );
}

// Estoque da OFERTA específica (lote avulso ou combo), nunca do setor agregado.
// Cada lote/combo tem capacidade própria e independente — um combo de 3 pessoas
// não compartilha estoque com o lote único, então cada um exibe o seu próprio número.
function getOfferAvailability(
  sector: SectorResponse,
  offer: EventBatchInfo | null,
  combo: EventBatchInfo | null,
  live: { id: string; available: number }[] | undefined
) {
  // Combos não têm availability "live" por lote — usa o estoque do próprio combo.
  if (combo) return Math.max(0, combo.available);
  // Lote avulso: prefere o número "live" do setor (que o backend calcula a partir
  // do lote ativo) e cai no estoque do próprio activeBatch quando ainda não chegou.
  const match = live?.find((a) => a.id === sector.id);
  if (match) return Math.max(0, match.available);
  return Math.max(0, offer?.available ?? 0);
}
