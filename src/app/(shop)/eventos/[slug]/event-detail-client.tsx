'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { FeeBadge } from '@/components/ui/fee-badge';
import {
  OfferPicker,
  shouldShowOfferPicker,
  type OfferOption,
} from '@/components/offer-picker';
import { isAxiosError } from 'axios';
import {
  useEventsControllerFindBySlug,
  useEventsControllerAvailability,
  useOrdersControllerCreate,
  type SectorResponse,
  type EventBatchInfo,
} from '@/generated/api';
import { getAccessToken } from '@/lib/auth';
import { formatBRLFromCents, formatEventDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { posterStyle } from '@/lib/poster';
import { displaySectorLabel } from '@/lib/sector-label';

const CATEGORY_LABEL: Record<string, string> = {
  SHOW: 'Shows',
  FESTIVAL: 'Festivais',
  BALADA: 'Baladas',
  INFANTIL: 'Infantil',
  TEATRO: 'Teatro',
};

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
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="max-w-[1440px] mx-auto px-6 md:px-16 py-16">
          <div className="aspect-[4/5] md:aspect-[21/9] rounded-[24px] bg-card border border-border animate-pulse mb-10" />
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-10">
            <div className="h-[600px] bg-card border border-border rounded-[20px] animate-pulse" />
            <div className="h-[500px] bg-card border border-border rounded-[20px] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="max-w-[800px] mx-auto px-6 py-24 text-center">
          <div className="font-display text-3xl font-bold mb-3">Evento não encontrado</div>
          <p className="text-ink-muted mb-8">
            Esse link pode ter expirado ou o evento foi removido.
          </p>
          <Link href="/eventos">
            <Button variant="accent">Ver outros eventos</Button>
          </Link>
        </div>
      </div>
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
  const competitorFee = unit * 0.2 * safeQty;
  const total = subtotal + fee;
  const installment = total / 10;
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

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-6 md:px-16 pt-6 pb-2 text-[13px] text-ink-muted flex items-center gap-2">
        <Link
          href="/eventos"
          className="hover:text-foreground flex shrink-0 items-center gap-1.5 transition-colors"
        >
          <ChevIcon className="w-3 h-3 rotate-180" /> Voltar
        </Link>
        <span className="text-ink-dim mx-1 shrink-0">/</span>
        <span className="shrink-0">{CATEGORY_LABEL[event.category] ?? event.category}</span>
        <span className="text-ink-dim mx-1 shrink-0">/</span>
        {/* min-w-0 no elemento que trunca: com nowrap o min-content do flex item
            é o texto inteiro, então sem isso ele empurra a linha e vaza. */}
        <span className="text-foreground truncate min-w-0">{event.artist}</span>
      </div>

      {/* POSTER HERO */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-16 pt-6">
        <div
          className="relative rounded-[24px] md:rounded-[28px] overflow-hidden aspect-[4/5] sm:aspect-[16/10] md:aspect-[21/9] border border-border"
          style={posterStyle(event.posterUrl)}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/85" />
          <div className="absolute bottom-0 left-0 right-0 p-6 md:p-12">
            <div className="font-mono text-[12px] text-accent tracking-[1.2px] mb-4 uppercase">
              {formatEventDate(event.startsAt)} · {formatTime(event.startsAt)} ·{' '}
              {event.venue.name.toUpperCase()}
            </div>
            <h1 className="font-display text-[40px] sm:text-[56px] md:text-[92px] lg:text-[110px] font-extrabold tracking-[-2px] md:tracking-[-4px] leading-[0.9] text-white break-words">
              {event.artist}
            </h1>
            <div className="font-display text-[18px] md:text-[28px] font-medium italic text-white/70 mt-2">
              {event.title}
            </div>
          </div>
        </div>
      </section>

      {/* MAIN */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-16 py-12 grid lg:grid-cols-[1fr_420px] gap-10">
        {/* LEFT */}
        <div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            <InfoCard icon={<CalIcon />} label="Data" value={formatEventDate(event.startsAt)} />
            <InfoCard icon={<TicketIcon />} label="Abertura" value={formatTime(event.doorsAt)} />
            <InfoCard icon={<PinIcon />} label="Local" value={event.venue.name} />
            <InfoCard
              icon={<InfoIconSvg />}
              label="Idade"
              value={event.ageRating > 0 ? `${event.ageRating}+` : 'Livre'}
            />
          </div>

          {/* Com um setor só não há setor a escolher: o card viraria uma linha
              morta repetindo o que o seletor de ingresso abaixo já mostra. */}
          {event.sectors.length > 1 && (
          <div className="bg-card border border-border rounded-[20px] p-6 md:p-7 mb-6">
            <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between mb-5 sm:gap-3">
              <h3 className="font-display text-[22px] font-bold tracking-[-0.4px]">
                Escolha seu setor
              </h3>
              <span className="text-xs text-ink-muted font-mono">
                {event.venue.name.toUpperCase()} · {event.venue.capacity.toLocaleString('pt-BR')} LUGARES
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {event.sectors.map((sector) => {
                const avail = getOfferAvailability(sector, sector.activeBatch, null, availability?.sectors);
                const soldOut = avail <= 0;
                const isSelected = sector.id === selected.id;
                const tpu = sector.activeBatch?.ticketsPerUnit ?? 1;
                const isCombo = tpu > 1;
                const priceCents = sector.activeBatch?.priceCents ?? 0;
                return (
                    <button
                      key={sector.id}
                      type="button"
                      onClick={() => { if (!soldOut) { setSectorId(sector.id); setSelectedComboId(null); } }}
                      disabled={soldOut}
                      className={cn(
                        'flex items-center gap-2.5 sm:gap-3.5 px-3 sm:px-4 py-3.5 rounded-xl border text-left transition-colors',
                        isSelected
                          ? 'border-accent bg-accent/[0.08]'
                          : 'border-border bg-transparent hover:border-foreground',
                        soldOut && 'opacity-40 cursor-not-allowed hover:border-border'
                      )}
                    >
                      <div
                        className="w-3 h-3 rounded-[3px] shrink-0"
                        style={{ backgroundColor: sector.colorHex }}
                      />
                      <div className="flex-1 min-w-0">
                        {/* `truncate` no container flex não corta nada: o
                            ellipsis precisa estar no próprio span de texto. */}
                        <div className="text-[15px] font-semibold flex items-center gap-2 min-w-0">
                          <span className="truncate min-w-0">{displaySectorLabel(sector)}</span>
                          {isCombo && (
                            <span className="shrink-0 text-[10px] font-mono uppercase tracking-[1.5px] bg-accent/15 text-accent px-1.5 py-0.5 rounded-[3px]">
                              Combo {tpu}x
                            </span>
                          )}
                        </div>
                        {/* Com o estoque escondido, um setor comprável não diz
                            nada: estar clicável já é o sinal. Só o esgotado
                            continua avisando. */}
                        {(soldOut || !hideRemaining) && (
                          <div className="text-[11px] text-ink-muted font-mono mt-0.5">
                            {soldOut
                              ? 'ESGOTADO'
                              : `${avail.toLocaleString('pt-BR')} disponíveis`}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-display text-[18px] sm:text-[20px] font-bold tracking-[-0.4px] tabular-nums">
                          {formatBRLFromCents(priceCents)}
                        </div>
                        {isCombo && (
                          <div className="text-[10px] text-ink-muted font-mono">
                            {formatBRLFromCents(Math.round(priceCents / tpu))} por ingresso
                          </div>
                        )}
                      </div>
                      <div
                        className={cn(
                          'w-5 h-5 rounded-full border-2 grid place-items-center shrink-0',
                          isSelected ? 'border-accent' : 'border-border'
                        )}
                      >
                        {isSelected ? <div className="w-2 h-2 rounded-full bg-accent" /> : null}
                      </div>
                    </button>
                );
              })}
            </div>
          </div>
          )}

          {/* Lote individual e combos são ofertas paralelas do setor, com
              estoque e preço próprios, e só uma é comprada por pedido — por
              isso são irmãs no mesmo seletor, e não o combo aninhado na linha
              do lote (onde parecia pertencer a ele). */}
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
            meta={`${event.venue.name.toUpperCase()} · ${event.venue.capacity.toLocaleString('pt-BR')} LUGARES`}
            hideRemaining={hideRemaining}
          />
          )}

          <div className="bg-card border border-border rounded-[20px] p-6 md:p-7">
            <h3 className="font-display text-[22px] font-bold tracking-[-0.4px] mb-3">
              Sobre o evento
            </h3>
            {/* Descrição é texto livre do produtor e costuma trazer link de
                Instagram/mapa — uma URL longa é um token sem espaço e estoura
                a largura da página se não puder quebrar no meio. */}
            <p className="text-[15px] text-ink-muted leading-[1.6] whitespace-pre-line wrap-anywhere">
              {event.description}
            </p>
          </div>
        </div>

        {/* RIGHT — sticky summary */}
        <aside>
          <div className="lg:sticky lg:top-6 bg-card border border-border rounded-[20px] p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs text-ink-muted font-mono tracking-[0.5px] uppercase">
                Seu pedido
              </span>
              {feeRate > 0 ? (
                <FeeBadge fee={unit * feeRate} competitor={unit * 0.2} size="sm" />
              ) : (
                <span className="font-mono text-[10px] tracking-[1px] uppercase px-2 py-1 rounded-full bg-accent/10 text-accent">
                  Sem taxa
                </span>
              )}
            </div>

            {/* Uma oferta só é comprada por pedido: quando há combo, ele É o
                produto — o lote vira contexto secundário, não um segundo item. */}
            <div className="py-4 border-b border-dashed border-border">
              <div className="text-[13px] text-ink-muted mb-1">
                {selectedCombo ? 'Combo selecionado' : 'Lote selecionado'}
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: selected.colorHex }}
                />
                <span className="font-display text-[20px] font-bold">
                  {selectedCombo ? selectedCombo.name : displaySectorLabel(selected)}
                </span>
              </div>
              {/* Total real de ingressos do pedido (quantidade × ingressos por
                  unidade), não o "por unidade": fixo em "1 ingresso" com
                  quantidade 2 logo acima do stepper, o número mentia.
                  O combo é um lote próprio, então não repetimos aqui o nome do
                  lote avulso — isso sugeriria que ele pertence àquele lote. O
                  setor só entra quando há mais de um e passa a importar. */}
              <div className="text-[12px] text-ink-muted font-mono mt-1">
                {totalTickets === 1 ? '1 ingresso' : `${totalTickets} ingressos`}
                {event.sectors.length > 1 && ` · ${selected.name}`}
              </div>
            </div>

            <div className="py-5 border-b border-dashed border-border">
              <div className="flex items-center justify-between">
                {/* Com combo o stepper fica travado em 1 (regra do backend:
                    "máximo de 1 combo por pedido") — sem legenda o botão + só
                    parecia quebrado. */}
                <span className="text-sm">
                  Quantidade
                  {isComboOffer && (
                    <span className="block text-[11px] text-ink-muted font-mono mt-0.5">
                      1 combo por pedido
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={safeQty <= 1}
                    className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border border-border text-foreground grid place-items-center hover:border-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <MinusIcon className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-display text-[18px] font-bold">
                    {safeQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    disabled={safeQty >= maxQty}
                    className="w-11 h-11 sm:w-8 sm:h-8 rounded-full bg-accent text-accent-foreground grid place-items-center disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {!hideRemaining && liveStock > 0 && liveStock <= 10 ? (
                <div className="text-[11px] text-accent-2 font-mono mt-2 tracking-[0.5px]">
                  Restam apenas {liveStock} nesse setor
                </div>
              ) : null}
            </div>

            <div className="py-4 flex flex-col gap-2 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>
                  {safeQty}× {formatBRLFromCents(unitCents)}
                </span>
                <span className="text-foreground">{formatBRLFromCents(subtotal * 100)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Taxa{feeRate > 0 ? ` · ${feePctLabel}%` : ''}</span>
                <span className="text-accent">{formatBRLFromCents(fee * 100)}</span>
              </div>
              {feeRate > 0 ? (
                <div className="flex justify-between text-ink-dim text-xs">
                  <span>Taxa concorrentes</span>
                  <span className="line-through">{formatBRLFromCents(competitorFee * 100)}</span>
                </div>
              ) : null}
            </div>

            <div className="py-4 border-t border-border flex justify-between items-baseline mb-4">
              <span className="text-sm">Total</span>
              <span className="font-display text-[28px] font-extrabold tracking-[-0.8px]">
                {formatBRLFromCents(total * 100)}
              </span>
            </div>
            <div className="text-[11px] text-ink-muted font-mono mb-4 text-center">
              ou 10× {formatBRLFromCents(installment * 100)} sem juros
            </div>

            <Button
              variant="accent"
              size="lg"
              full
              onClick={goToCheckout}
              disabled={liveStock <= 0 || createOrder.isPending}
            >
              {liveStock <= 0
                ? 'Esgotado'
                : createOrder.isPending
                  ? 'Reservando…'
                  : 'Ir para pagamento →'}
            </Button>

            {orderError ? (
              <div className="mt-3 border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-[12px] text-foreground">
                {orderError}
              </div>
            ) : null}

            <div className="flex items-center gap-2 justify-center mt-3.5 text-[11px] text-ink-muted font-mono tracking-[0.4px]">
              <CheckIcon className="w-3 h-3 text-[var(--success)]" />
              COMPRA 100% SEGURA · ANTIFRAUDE
            </div>
          </div>
        </aside>
      </section>

      {/* Barra de compra fixa no mobile. O resumo do aside só vira coluna
          lateral em lg; abaixo disso ele fica DEPOIS de toda a lista de setores
          e do "Sobre o evento", então o total e o botão nascem abaixo da dobra.
          O padding inferior soma a safe-area para não ficar sob a barra de
          gestos do iPhone (depende do viewportFit: cover do root layout). */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-ink-muted font-mono tracking-[0.5px] uppercase">
              Total{feeRate > 0 ? ' com taxa' : ''}
            </div>
            <div className="font-display text-[22px] font-extrabold tracking-[-0.6px] tabular-nums truncate">
              {formatBRLFromCents(total * 100)}
            </div>
          </div>
          <Button
            variant="accent"
            size="md"
            onClick={goToCheckout}
            disabled={liveStock <= 0 || createOrder.isPending}
            className="shrink-0"
          >
            {liveStock <= 0
              ? 'Esgotado'
              : createOrder.isPending
                ? 'Reservando…'
                : 'Ir para pagamento →'}
          </Button>
        </div>
      </div>

      <SiteFooter />

      {/* Espaço morto no fim da página para a barra fixa não cobrir o rodapé
          quando o usuário rola até o final. */}
      <div className="h-24 lg:hidden" />
    </div>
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

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-card border border-border rounded-[14px] p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] text-ink-muted font-mono mb-1.5 tracking-[0.5px] uppercase">
        <span className="w-3 h-3 shrink-0 grid place-items-center">{icon}</span>
        {label}
      </div>
      {/* Em 360px a célula tem ~137px: truncar cortava o nome da casa de show
          já na primeira palavra. Duas linhas cabem melhor que reticências. */}
      <div className="text-[15px] font-semibold leading-tight break-words line-clamp-2 sm:truncate">
        {value}
      </div>
    </div>
  );
}

function CalIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 9h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function TicketIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3">
      <path
        d="M3 9a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4V9z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3">
      <path
        d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
function InfoIconSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8h.01M12 11v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function MinusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function PlusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M5 12l5 5 9-11"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function ChevIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M9 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
