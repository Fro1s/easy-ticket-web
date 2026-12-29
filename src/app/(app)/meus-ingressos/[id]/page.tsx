'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarPlus, ChevronLeft, FileDown, Send, WalletCards } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { isAxiosError } from 'axios';
import { EmptyState } from '@/components/empty-state';
import { RequireAuth } from '@/components/require-auth';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { TransferTicketDialog } from '@/components/transfer-ticket-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMeControllerTicket,
  type MyTicketItem,
} from '@/generated/api';
import {
  formatBRLFromCents,
  formatEventDateLong,
  formatTime,
} from '@/lib/format';
import { TICKET_STATUS_PT, tr } from '@/lib/i18n';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { downloadTicketPdf } from '@/lib/ticket-pdf';
import { cn } from '@/lib/utils';
import { ticketLabel } from '@/lib/sector-label';
import {
  appleWalletEnabled,
  downloadApplePass,
  googleWalletEnabled,
  openGoogleWallet,
} from '@/lib/wallet';

export default function TicketDetailPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container flex-1 pt-3 pb-14 sm:pt-6 sm:pb-20">
        <RequireAuth>{() => <TicketDetailContent />}</RequireAuth>
      </main>
      <SiteFooter />
    </div>
  );
}

function TicketDetailContent() {
  const { id } = useParams<{ id: string }>();
  const ticketQuery = useMeControllerTicket(id, {
    query: { enabled: Boolean(id), retry: false },
  });
  const ticket = ticketQuery.data?.data;
  const notFound =
    isAxiosError(ticketQuery.error) && ticketQuery.error.response?.status === 404;

  if (ticketQuery.isLoading) {
    return (
      <div aria-busy="true" className="mx-auto max-w-[26rem] pt-11 lg:mx-0">
        <Skeleton className="h-[600px] rounded-xl" />
      </div>
    );
  }

  // Falha de rede não é ingresso inexistente: na portaria, a diferença importa.
  if (!ticket && !notFound) {
    return (
      <EmptyState
        className="mt-6"
        title="Não foi possível abrir o ingresso"
        description="Confira sua internet e tente de novo."
        action={
          <>
            <Button variant="accent" onClick={() => void ticketQuery.refetch()}>
              Tentar de novo
            </Button>
            <Button asChild variant="outline">
              <Link href="/meus-ingressos">Ver meus ingressos</Link>
            </Button>
          </>
        }
      />
    );
  }

  if (!ticket || notFound) {
    return (
      <EmptyState
        className="mt-6"
        title="Ingresso não encontrado"
        description="Ele pode ter sido transferido ou removido."
        action={
          <Button asChild variant="accent">
            <Link href="/meus-ingressos">Ver meus ingressos</Link>
          </Button>
        }
      />
    );
  }

  return <TicketView ticket={ticket} />;
}

const INVALID_MESSAGE: Record<string, string> = {
  USED: 'Este ingresso já foi usado',
  TRANSFERRED: 'Este ingresso foi transferido',
  REFUNDED: 'Este ingresso foi reembolsado',
};

function addToCalendar(ticket: MyTicketItem) {
  const { event } = ticket;
  const ics = buildIcs({
    uid: `easy-ticket-${ticket.id}@easy-ticket.com.br`,
    title: event.title,
    description: `${ticketLabel(ticket.batchName, ticket.sector.name)}. Abertura dos portões: ${formatTime(event.doorsAt)}. Ingresso ${ticket.shortCode}.`,
    location: `${event.venueName}, ${event.venueCity} - ${event.venueState}`,
    startsAt: event.startsAt,
  });
  const slug = (event.slug || 'evento').replace(/[^a-z0-9-]/gi, '-');
  downloadIcs(`easy-ticket-${slug}.ics`, ics);
}

function TicketView({ ticket }: { ticket: MyTicketItem }) {
  const isValid = ticket.status === 'VALID';

  return (
    <>
      <Link
        href="/meus-ingressos"
        className="tap-target inline-flex items-center gap-1 text-[15px] underline-offset-4 hover:underline sm:mb-4"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Meus ingressos
      </Link>

      <div className="grid items-start gap-10 lg:grid-cols-[26rem_minmax(0,28rem)] lg:gap-16">
        <TicketObject ticket={ticket} />

        <div className="mx-auto w-full max-w-[26rem] lg:mx-0 lg:max-w-none">
          <h2 className="text-xl font-bold">O que você pode fazer</h2>
          <div className="mt-4 flex flex-col gap-2 [&_button]:w-full [&_button]:justify-start">
            {isValid && (
              <TransferTicketDialog
                ticketId={ticket.id}
                shortCode={ticket.shortCode}
                sectorName={ticket.sector.name}
              >
                <Button variant="outline">
                  <Send aria-hidden />
                  Transferir para outra pessoa
                </Button>
              </TransferTicketDialog>
            )}
            <Button variant="outline" onClick={() => void downloadTicketPdf(ticket)}>
              <FileDown aria-hidden />
              Baixar PDF
            </Button>
            {googleWalletEnabled && (
              <Button
                variant="outline"
                onClick={() =>
                  openGoogleWallet(ticket.id).catch(() =>
                    toast.error('Google Wallet indisponível no momento.'),
                  )
                }
              >
                <WalletCards aria-hidden />
                Adicionar ao Google Wallet
              </Button>
            )}
            {appleWalletEnabled && (
              <Button
                variant="outline"
                onClick={() =>
                  downloadApplePass(ticket.id, ticket.shortCode).catch(() =>
                    toast.error('Apple Wallet indisponível no momento.'),
                  )
                }
              >
                <WalletCards aria-hidden />
                Adicionar ao Apple Wallet
              </Button>
            )}
            {isValid && (
              <Button variant="outline" onClick={() => addToCalendar(ticket)}>
                <CalendarPlus aria-hidden />
                Adicionar ao calendário
              </Button>
            )}
          </div>

          <h2 className="mt-10 text-xl font-bold">Dados da compra</h2>
          <dl className="mt-3 divide-y divide-border text-base">
            <PurchaseRow label="Preço do lote">
              {formatBRLFromCents(ticket.sector.priceCents)}
            </PurchaseRow>
            <PurchaseRow label="Data da compra">
              {new Date(ticket.createdAt).toLocaleDateString('pt-BR')}
            </PurchaseRow>
            <PurchaseRow label="Número do pedido">{ticket.orderId}</PurchaseRow>
          </dl>
        </div>
      </div>
    </>
  );
}

/** O ingresso em si. O QR Code vem primeiro porque é lido na fila, à noite. */
function TicketObject({ ticket }: { ticket: MyTicketItem }) {
  const { event } = ticket;
  const isValid = ticket.status === 'VALID';
  // Muitos eventos repetem o artista no título; só mostramos quando acrescenta.
  const showArtist =
    event.artist && !event.title.toLowerCase().includes(event.artist.toLowerCase());

  return (
    <article className="mx-auto w-full max-w-[26rem] rounded-xl border border-foreground lg:mx-0">
      <div className="p-5 sm:p-6">
        {!isValid && (
          <div className="mb-5 rounded-lg bg-muted px-4 py-3">
            <p className="text-[17px] font-bold">
              {INVALID_MESSAGE[ticket.status] ?? 'Este ingresso não é mais válido'}
            </p>
            {ticket.usedAt && (
              <p className="text-[15px]">
                Entrada registrada em {new Date(ticket.usedAt).toLocaleString('pt-BR')}
              </p>
            )}
          </div>
        )}
        {/* No escuro o QR precisa da própria margem branca para o leitor achar as bordas. */}
        <div className={cn('bg-white dark:rounded-lg dark:p-7', !isValid && 'opacity-25')}>
          <QRCodeSVG
            value={ticket.qrToken}
            size={360}
            level="M"
            marginSize={0}
            bgColor="#FFFFFF"
            fgColor="#000000"
            title={`QR Code do ingresso ${ticket.shortCode}`}
            className="mx-auto h-auto w-full max-w-[20rem]"
          />
        </div>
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
        {ticket.holderName && (
          <p className="mb-1 text-xl font-bold break-words">{ticket.holderName}</p>
        )}
        <h1 className="font-poster text-4xl leading-none break-words">{event.title}</h1>
        {showArtist && <p className="mt-1.5 text-[17px]">{event.artist}</p>}

        <dl className="mt-5 space-y-4 text-[17px]">
          <div>
            <dt className="text-[15px] text-muted-foreground">Data</dt>
            <dd className="font-semibold">{formatEventDateLong(event.startsAt)}</dd>
            <dd>
              Portões às {formatTime(event.doorsAt)}, início às {formatTime(event.startsAt)}
            </dd>
          </div>
          <div>
            <dt className="text-[15px] text-muted-foreground">Local</dt>
            <dd className="font-semibold">{event.venueName}</dd>
            <dd>
              {event.venueCity}, {event.venueState}
            </dd>
          </div>
          <div>
            <dt className="text-[15px] text-muted-foreground">Ingresso</dt>
            <dd className="flex items-center gap-2 font-semibold">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-sm"
                style={{ backgroundColor: ticket.sector.colorHex }}
              />
              <span className="min-w-0 break-words">
                {ticketLabel(ticket.batchName, ticket.sector.name)}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div
        className={cn(
          'flex items-center justify-between gap-3 rounded-b-[11px] px-5 py-4 sm:px-6',
          isValid ? 'bg-accent text-accent-foreground' : 'bg-muted',
        )}
      >
        <div>
          <p className="text-[15px]">Código</p>
          <p className="text-xl font-bold tabular-nums">{ticket.shortCode}</p>
        </div>
        <span className="text-[17px] font-bold">{tr(TICKET_STATUS_PT, ticket.status)}</span>
      </div>
    </article>
  );
}

function PurchaseRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-all tabular-nums">{children}</dd>
    </div>
  );
}
