'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { CalendarPlus, Check, ChevronRight, Download, Share2 } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { RequireAuth } from '@/components/require-auth';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useOrdersControllerFindOne,
  useMeControllerTickets,
  useMeControllerProfile,
} from '@/generated/api';
import { formatBRLFromCents, formatEventDateLong, formatTime } from '@/lib/format';
import { ORDER_STATUS_PT, tr } from '@/lib/i18n';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { posterStyle } from '@/lib/poster';
import { ticketLabel } from '@/lib/sector-label';
import { downloadOrderTicketsPdf } from '@/lib/ticket-pdf';

export default function SuccessPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <RequireAuth>{(user) => <SuccessContent name={user.name ?? user.email} />}</RequireAuth>
      <SiteFooter />
    </div>
  );
}

function SuccessContent({ name }: { name: string }) {
  const { orderId } = useParams<{ orderId: string }>();
  const orderQuery = useOrdersControllerFindOne(orderId);
  const ticketsQuery = useMeControllerTickets({ page: 1, pageSize: 60 });
  const profileQuery = useMeControllerProfile();

  const order = orderQuery.data?.data;
  const myTickets = ticketsQuery.data?.data.items ?? [];
  const orderTickets = myTickets.filter((t) => t.orderId === orderId);
  const referralCode = profileQuery.data?.data.referralCode ?? null;
  const [shareState, setShareState] = React.useState<'idle' | 'copied' | 'error'>('idle');

  if (!order) {
    if (orderQuery.isError) {
      const status = isAxiosError(orderQuery.error) ? orderQuery.error.response?.status : undefined;
      const missing = status === 404 || status === 403;
      return (
        <main className="page-container py-8 sm:py-12">
          <EmptyState
            title={missing ? 'Pedido não encontrado' : 'Não foi possível abrir o pedido'}
            description={
              missing
                ? 'O link pode estar errado, ou o pedido foi feito com outra conta.'
                : 'Confira sua conexão e tente de novo.'
            }
            action={
              missing ? (
                <Button asChild>
                  <Link href="/meus-ingressos">Ver meus ingressos</Link>
                </Button>
              ) : (
                <Button onClick={() => orderQuery.refetch()}>Tentar de novo</Button>
              )
            }
          />
        </main>
      );
    }
    return (
      <main
        className="page-container py-8 sm:py-12"
        aria-busy="true"
        aria-label="Carregando pedido"
      >
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="mt-4 h-6 w-1/2" />
        <Skeleton className="mt-8 h-80 max-w-[52rem] rounded-xl" />
      </main>
    );
  }

  if (order.status !== 'PAID') {
    return (
      <main className="page-container py-8 sm:py-12">
        <EmptyState
          title="O pagamento ainda não foi confirmado"
          description={`Situação do pedido: ${tr(ORDER_STATUS_PT, order.status).toLowerCase()}.`}
          action={
            <Button asChild variant="accent">
              <Link href={`/checkout/${orderId}`}>Voltar ao pagamento</Link>
            </Button>
          }
        />
      </main>
    );
  }

  const firstName = name.split(' ')[0];
  const shortOrderId = `ET-${orderId.slice(-8).toUpperCase()}`;
  const hasTickets = orderTickets.length > 0;
  const hasGuests = order.items.some((i) => (i.attendees ?? []).length > 0);

  function addToCalendar() {
    const t = orderTickets[0];
    if (!t) return;
    const ics = buildIcs({
      uid: `easy-ticket-${orderId}@easy-ticket.com.br`,
      title: t.event.title,
      description: `Ingresso: ${ticketLabel(t.batchName, t.sector.name)}. Portões abrem às ${formatTime(t.event.doorsAt)}. Pedido ${shortOrderId}.`,
      location: `${t.event.venueName}, ${t.event.venueCity} - ${t.event.venueState}`,
      startsAt: t.event.startsAt,
      endsAt: new Date(new Date(t.event.startsAt).getTime() + 4 * 60 * 60_000).toISOString(),
    });
    const slug = (t.event.slug || 'evento').replace(/[^a-z0-9-]/gi, '-');
    downloadIcs(`easy-ticket-${slug}.ics`, ics);
  }

  async function inviteFriends() {
    if (!referralCode) return;
    const t = orderTickets[0];
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/?ref=${encodeURIComponent(referralCode)}`;
    const text = t
      ? `Vou em ${t.event.title}. Compre seu ingresso no Easy Ticket: ${url}`
      : `Compre ingressos no Easy Ticket: ${url}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: 'Easy Ticket',
          text,
          url,
        });
        setShareState('idle');
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareState('copied');
      setTimeout(() => setShareState('idle'), 2500);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setShareState('error');
      setTimeout(() => setShareState('idle'), 2500);
    }
  }

  return (
    <main className="page-container py-8 sm:py-14">
      <div className="max-w-[52rem]">
        <h1 className="font-poster text-5xl leading-[0.95] sm:text-6xl">Compra confirmada</h1>
        <p className="mt-4 max-w-[52ch] text-[17px]">
          {firstName}, na entrada do evento mostre o QR Code de cada ingresso. Eles ficam em Meus
          ingressos e também vão por e-mail
          {hasGuests ? ', cada um para o endereço que você informou' : ''}.
        </p>
        <Button asChild variant="accent" size="lg" className="mt-6 w-full sm:w-auto">
          <Link href="/meus-ingressos">Ver meus ingressos</Link>
        </Button>

        <section
          aria-labelledby="order-event"
          className="mt-10 rounded-xl border border-foreground"
        >
          <div className="flex gap-4 p-5 sm:gap-6 sm:p-6">
            <div
              className="aspect-[3/4] w-20 shrink-0 self-start rounded-md border border-foreground/10 sm:w-28"
              style={posterStyle(order.event.posterUrl)}
            />
            <div className="min-w-0">
              <h2
                id="order-event"
                className="text-xl leading-snug font-bold break-words sm:text-2xl"
              >
                {order.event.title}
              </h2>
              <p className="mt-2 text-base font-medium">
                {formatEventDateLong(order.event.startsAt)}
              </p>
              <p className="text-base">
                Começa às {formatTime(order.event.startsAt)}. Portões abrem às{' '}
                {formatTime(order.event.doorsAt)}.
              </p>
              <p className="mt-2 text-base text-muted-foreground">
                {order.event.venueName}, {order.event.venueCity}
              </p>
            </div>
          </div>

          <div className="border-t-2 border-dashed border-foreground/30">
            {hasTickets ? (
              <ul className="divide-y divide-border">
                {orderTickets.map((t, i) => (
                  <li key={t.id}>
                    <Link
                      href={`/meus-ingressos/${t.id}`}
                      className="group flex min-h-16 items-center justify-between gap-4 px-5 py-4 hover:bg-muted sm:px-6"
                    >
                      <span className="min-w-0">
                        <span className="block text-[17px] font-semibold break-words">
                          {t.holderName || `Ingresso ${i + 1} de ${orderTickets.length}`}
                        </span>
                        <span className="block text-[15px] text-muted-foreground">
                          {ticketLabel(t.batchName, t.sector.name)}, código{' '}
                          <span className="whitespace-nowrap tabular-nums">{t.shortCode}</span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[15px] font-semibold underline-offset-4 group-hover:underline">
                        <span className="max-sm:sr-only">Ver QR Code</span>
                        <ChevronRight aria-hidden className="size-5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5 sm:p-6">
                <p className="text-lg font-bold">Estamos gerando seus ingressos</p>
                <p className="mt-1 text-base text-muted-foreground">
                  Se eles não aparecerem em instantes, atualize a página.
                </p>
                <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
                  Atualizar página
                </Button>
              </div>
            )}
          </div>
        </section>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            variant="outline"
            disabled={!hasTickets}
            onClick={() => void downloadOrderTicketsPdf(orderTickets)}
          >
            <Download aria-hidden />
            Baixar em PDF
          </Button>
          <Button variant="outline" disabled={!hasTickets} onClick={addToCalendar}>
            <CalendarPlus aria-hidden />
            Adicionar à agenda
          </Button>
          <Button variant="outline" disabled={!referralCode} onClick={inviteFriends}>
            {shareState === 'copied' ? <Check aria-hidden /> : <Share2 aria-hidden />}
            <span aria-live="polite">
              {shareState === 'copied'
                ? 'Link copiado'
                : shareState === 'error'
                  ? 'Não deu certo, tente de novo'
                  : 'Convidar amigos'}
            </span>
          </Button>
        </div>

        <dl className="mt-10 space-y-2 border-t border-border pt-6 text-base">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Número do pedido</dt>
            <dd className="tabular-nums">{shortOrderId}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Total do pedido, com taxas</dt>
            <dd className="font-semibold tabular-nums">{formatBRLFromCents(order.totalCents)}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
