'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { isAxiosError } from 'axios';
import { Check, Clock, Copy } from 'lucide-react';
import {
  AttendeesForm,
  attendeesAllValid,
  type AttendeesValue,
} from '@/components/attendees-form';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { RequireAuth } from '@/components/require-auth';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useOrdersControllerFindOne,
  useOrdersControllerCheckout,
  useOrdersControllerUpdateAttendees,
  useOrdersControllerCreate,
  OrderPaymentInfoMethod,
  type OrderResponse,
} from '@/generated/api';
import { useAuth } from '@/lib/auth';
import { formatBRLFromCents, formatEventDate, formatTime } from '@/lib/format';
import { posterStyle } from '@/lib/poster';
import { ticketLabel } from '@/lib/sector-label';
import { useOrderStream } from '@/lib/use-order-stream';
import { cn } from '@/lib/utils';

type Method = keyof typeof OrderPaymentInfoMethod;

const METHODS: { id: Method; label: string; sub: string }[] = [
  { id: 'PIX', label: 'Pix', sub: 'Pague pelo aplicativo do seu banco' },
  { id: 'CARD', label: 'Cartão', sub: 'À vista, na página da Abacate Pay' },
];

export default function CheckoutPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <RequireAuth>{() => <CheckoutContent />}</RequireAuth>
      <SiteFooter />
    </div>
  );
}

function CheckoutContent() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();

  const orderQuery = useOrdersControllerFindOne(orderId);
  const checkoutMut = useOrdersControllerCheckout();
  const attendeesMut = useOrdersControllerUpdateAttendees();
  const createOrder = useOrdersControllerCreate();
  const { user } = useAuth();

  const order = orderQuery.data?.data;

  const [method, setMethod] = React.useState<Method>('PIX');
  const [error, setError] = React.useState<string | null>(null);
  const [waPhone, setWaPhone] = React.useState('');
  const [attendeesByItem, setAttendeesByItem] = React.useState<
    Record<string, AttendeesValue>
  >({});

  const comboItems = React.useMemo(
    () => (order?.items ?? []).filter((i) => (i.ticketsPerUnit ?? 1) > 1),
    [order],
  );

  // Hydrate from server values (or defaults) when order or comboItems change.
  React.useEffect(() => {
    if (!order) return;
    setAttendeesByItem((prev) => {
      const next = { ...prev };
      for (const i of comboItems) {
        if (next[i.id]) continue;
        const existing = (i.attendees ?? []).map((a) => ({
          name: a.name ?? '',
          email: a.email ?? '',
        }));
        next[i.id] = existing;
      }
      return next;
    });
  }, [order, comboItems]);

  const attendeesValid = comboItems.every((i) =>
    attendeesAllValid(
      attendeesByItem[i.id] ?? [],
      i.qty * (i.ticketsPerUnit ?? 1),
      true,
    ),
  );

  // Live status updates via SSE — server pushes when producer/webhook flips
  // status to PAID/EXPIRED, the hook invalidates React Query and the redirect
  // effect below picks it up.
  const isTerminal = order?.status === 'PAID' || order?.status === 'EXPIRED' || order?.status === 'CANCELLED';
  useOrderStream(orderId, !isTerminal);

  // Auto-redirect if already paid
  React.useEffect(() => {
    if (order?.status === 'PAID') {
      router.replace(`/checkout/sucesso/${orderId}`);
    }
  }, [order, orderId, router]);

  // O prazo é sempre o da reserva: 10 minutos, ou 24 horas depois de gerar um
  // Pix que o organizador confirma. A cobrança pode valer mais, mas a API cancela o pedido em `reservedUntil` mesmo com o
  // pagamento iniciado: contar pelo prazo do Pix convidaria a pagar tarde demais.
  const deadline = order ? new Date(order.reservedUntil).getTime() : null;
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!deadline) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [deadline]);
  const secondsLeft = deadline ? Math.max(0, Math.floor((deadline - now) / 1000)) : 0;

  if (orderQuery.isLoading) {
    return (
      <main className="page-container py-8 sm:py-12" aria-busy="true" aria-label="Carregando pedido">
        <Skeleton className="h-12 w-64" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
          <Skeleton className="h-80 rounded-xl lg:order-last" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </main>
    );
  }

  // Só some com a tela quando não há pedido nenhum carregado: uma falha ao
  // atualizar (voltar do app do banco sem sinal) não pode esconder o código Pix.
  if (!order) {
    const httpStatus = isAxiosError(orderQuery.error)
      ? orderQuery.error.response?.status
      : undefined;
    const missing = httpStatus === 404 || httpStatus === 403;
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
                <Link href="/eventos">Ver eventos</Link>
              </Button>
            ) : (
              <Button onClick={() => orderQuery.refetch()}>Tentar de novo</Button>
            )
          }
        />
      </main>
    );
  }

  if (order.status === 'EXPIRED' || order.status === 'CANCELLED') {
    const expired = order.status === 'EXPIRED';
    return (
      <main className="page-container py-8 sm:py-12">
        <EmptyState
          title={expired ? 'O tempo da reserva acabou' : 'Este pedido foi cancelado'}
          description={
            <>
              {expired
                ? 'O pagamento não foi confirmado dentro do prazo da reserva. '
                : ''}
              Para comprar, volte ao evento e escolha os ingressos de novo.
              <span className="mt-3 block">
                Já tinha pago? Guarde o comprovante e ligue para a ajuda, no fim desta página.
              </span>
            </>
          }
          action={
            <Button asChild variant="accent">
              <Link href={`/eventos/${order.event.slug}`}>Voltar ao evento</Link>
            </Button>
          }
        />
      </main>
    );
  }

  const isAbacate = order.payment?.provider === 'ABACATE_PAY' || order.event?.paymentProvider === 'ABACATE_PAY';
  // Cartão só aparece em eventos ABACATE_PAY que não desabilitaram cartão. PIX sempre.
  const cardAllowed =
    order.event?.paymentProvider === 'ABACATE_PAY' &&
    (order.event?.cardEnabled ?? true);
  const methodsAvailable = METHODS.filter((m) => m.id !== 'CARD' || cardAllowed);
  const estimatedProcessingFeeCents = !isAbacate
    ? 0
    : method === 'PIX'
      ? 80
      : Math.round(order.subtotalCents * 0.035) + 60;
  const processingFeeCents = order.processingFeeCents > 0
    ? order.processingFeeCents
    : estimatedProcessingFeeCents;
  const finalTotal = order.processingFeeCents > 0
    ? order.totalCents
    : order.totalCents + estimatedProcessingFeeCents;
  const checkoutStarted = Boolean(order.payment);
  const timeUp = secondsLeft <= 0;
  const isManualPix = order.payment?.provider === 'MANUAL_PIX';

  async function handleConfirm() {
    setError(null);
    try {
      if (comboItems.length > 0) {
        await attendeesMut.mutateAsync({
          id: orderId,
          data: {
            items: comboItems.map((i) => ({
              orderItemId: i.id,
              attendees: (attendeesByItem[i.id] ?? []).map((a) => ({
                name: a.name.trim(),
                email: a.email.trim() || null,
              })),
            })),
          },
        });
      }
      await checkoutMut.mutateAsync({ id: orderId, data: { method, phone: waPhone.trim() || undefined } });
      // refetch to get the payment info
      await orderQuery.refetch();
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const data = err.response?.data as { message?: string } | undefined;
        const msg = data?.message ?? '';
        // Pedido expirou/saiu de pending enquanto a tela estava aberta: em vez
        // de travar a pessoa, recria um pedido novo com os mesmos itens e
        // manda pro checkout dele.
        if (/not pending|expired|expirou/i.test(msg) && order) {
          // O pedido não devolve qual lote era o combo: recriar sem ele viraria
          // ingresso avulso, com outro preço, sem a pessoa perceber.
          if (comboItems.length > 0) {
            setError('O tempo da reserva acabou. Volte ao evento e escolha o combo de novo.');
            return;
          }
          try {
            const res = await createOrder.mutateAsync({
              data: {
                eventSlug: order.event.slug,
                items: order.items.map((it) => ({
                  sectorId: it.sectorId,
                  qty: it.qty,
                })),
              },
            });
            router.replace(`/checkout/${res.data.id}`);
            return;
          } catch {
            setError('Sua reserva expirou. Volte ao evento e tente de novo.');
            return;
          }
        }
        setError(msg || 'Não foi possível iniciar o pagamento.');
      } else {
        setError('Erro inesperado. Tente novamente.');
      }
    }
  }

  const isPending = checkoutMut.isPending || attendeesMut.isPending;
  const attendeesMissing = comboItems.length > 0 && !attendeesValid;
  const payment = order.payment;
  const hasCard = methodsAvailable.length > 1;
  const payingByCard = (payment?.method ?? method) === 'CARD';

  return (
    <>
      <ReservationBar
        secondsLeft={secondsLeft}
        reservedUntil={order.reservedUntil}
        totalCents={finalTotal}
      />

      <main className="page-container pt-6 pb-14 sm:pt-10 sm:pb-20">
        <PageHeader
          back={{ href: `/eventos/${order.event.slug}`, label: 'Voltar ao evento' }}
          title={
            !checkoutStarted
              ? 'Confira e pague'
              : timeUp
                ? 'Reserva encerrada'
                : payingByCard
                  ? 'Pague com cartão'
                  : 'Pague com Pix'
          }
          className="mb-6 sm:mb-8"
        />

        {/* O resumo vem antes no DOM: no celular a pessoa precisa ver o total,
            já com as taxas, antes de chegar ao botão de pagar. */}
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
          <aside className="min-w-0 lg:sticky lg:top-20 lg:order-last">
            <OrderSummary
              order={order}
              finalTotal={finalTotal}
              processingFeeCents={processingFeeCents}
              processingFeeMethod={order.processingFeeMethod ?? (isAbacate ? method : null)}
            />
          </aside>

          <div className="min-w-0 space-y-10">
            {!checkoutStarted ? (
              <>
                {timeUp ? (
                  <Alert variant="warning">
                    <Clock aria-hidden />
                    <AlertTitle>O tempo da reserva acabou</AlertTitle>
                    <AlertDescription>
                      Se você continuar, tentamos reservar de novo. Confira os ingressos e o total
                      antes de pagar.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {comboItems.length > 0 && (
                  <section>
                    <h2 className="text-2xl font-bold">Quem vai usar cada ingresso</h2>
                    <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
                      Depois do pagamento, cada pessoa recebe o próprio ingresso por e-mail. Ela não
                      precisa ter conta aqui.
                    </p>
                    {comboItems.map((item) => (
                      <div key={item.id} className="mt-6">
                        {comboItems.length > 1 && (
                          <h3 className="mb-4 text-lg font-semibold">
                            {ticketLabel(item.batchName, item.sectorName)}
                          </h3>
                        )}
                        <AttendeesForm
                          expectedCount={item.qty * (item.ticketsPerUnit ?? 1)}
                          value={attendeesByItem[item.id] ?? []}
                          onChange={(v) =>
                            setAttendeesByItem((s) => ({ ...s, [item.id]: v }))
                          }
                          defaultFirst={
                            user
                              ? { name: user.name ?? '', email: user.email }
                              : undefined
                          }
                          requireEmail
                        />
                      </div>
                    ))}
                  </section>
                )}

                <section className={cn(comboItems.length > 0 && 'border-t border-border pt-10')}>
                  <h2 className="text-2xl font-bold">
                    {hasCard ? 'Como você quer pagar' : 'Pagamento por Pix'}
                  </h2>
                  {hasCard && (
                    <RadioGroup
                      aria-label="Forma de pagamento"
                      value={method}
                      onValueChange={(v) => setMethod(v as Method)}
                      className="mt-5 gap-3 sm:grid-cols-2"
                    >
                      {methodsAvailable.map((m) => (
                        <label
                          key={m.id}
                          className={cn(
                            'flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-4 transition-colors hover:border-foreground',
                            method === m.id
                              ? 'border-foreground bg-accent-soft ring-1 ring-foreground'
                              : 'border-border-strong',
                          )}
                        >
                          <RadioGroupItem value={m.id} />
                          <span className="min-w-0">
                            <span className="block text-[17px] font-semibold">{m.label}</span>
                            <span className="block text-sm text-muted-foreground">{m.sub}</span>
                          </span>
                        </label>
                      ))}
                    </RadioGroup>
                  )}

                  <NextSteps
                    className={hasCard ? 'mt-6' : 'mt-4'}
                    steps={
                      method === 'CARD'
                        ? [
                            'Você vai para a página da Abacate Pay e paga com o cartão.',
                            'O pagamento é confirmado e a compra termina.',
                            'Os ingressos aparecem em Meus ingressos e vão por e-mail.',
                          ]
                        : [
                            'Mostramos aqui o código Pix e o QR Code.',
                            'Você paga no aplicativo do seu banco.',
                            order.event?.paymentProvider === 'MANUAL_PIX'
                              ? 'O organizador confirma que recebeu. Aí os ingressos aparecem em Meus ingressos e vão por e-mail.'
                              : 'Com o pagamento confirmado, os ingressos aparecem em Meus ingressos e vão por e-mail.',
                          ]
                    }
                  />

                  {/* Campo de WhatsApp desligado de propósito; `waPhone` segue
                      no envio para quando voltar.
                  <Field
                    label="WhatsApp (opcional)"
                    htmlFor="wa-phone"
                    hint="Receba seus ingressos também no WhatsApp assim que o pagamento confirmar."
                  >
                    <Input
                      id="wa-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="(14) 99999-9999"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                    />
                  </Field> */}

                  <Button
                    variant="accent"
                    size="lg"
                    full
                    onClick={handleConfirm}
                    disabled={isPending || attendeesMissing}
                    aria-describedby={attendeesMissing ? 'pay-blocked' : undefined}
                    className="mt-8 sm:w-auto sm:min-w-72"
                  >
                    {method === 'PIX'
                      ? isPending
                        ? 'Gerando código…'
                        : 'Gerar código Pix'
                      : isPending
                        ? 'Abrindo pagamento…'
                        : 'Pagar com cartão'}
                  </Button>
                  {attendeesMissing && (
                    <p id="pay-blocked" className="mt-3 text-[15px] text-muted-foreground">
                      Preencha o nome e o e-mail de todos os ingressos para continuar.
                    </p>
                  )}
                  {error ? <ErrorAlert message={error} /> : null}
                </section>
              </>
            ) : (
              <>
                {timeUp ? (
                  // Pagar um pedido vencido não gera ingresso: o código sai da
                  // tela assim que o prazo acaba, sem esperar a API expirar.
                  <Alert variant="warning">
                    <Clock aria-hidden />
                    <AlertTitle>O tempo da reserva acabou. Não pague mais este pedido.</AlertTitle>
                    <AlertDescription>
                      <p>
                        Se você já pagou, deixe esta página aberta: ela muda sozinha se o pagamento
                        for confirmado.
                      </p>
                      <p>
                        Se não pagou,{' '}
                        <Link href={`/eventos/${order.event.slug}`}>volte ao evento</Link> e escolha
                        os ingressos de novo.
                      </p>
                    </AlertDescription>
                  </Alert>
                ) : (
                  <section>
                    {payment?.method === 'PIX' ? (
                      payment.copyPaste ? (
                        <PixView copyPaste={payment.copyPaste} amountCents={finalTotal} />
                      ) : (
                        <Alert variant="warning">
                          <AlertTitle>Não conseguimos mostrar o código Pix</AlertTitle>
                          <AlertDescription>
                            Se você já pagou, deixe esta página aberta. Se não pagou, espere o tempo
                            da reserva acabar e faça a compra de novo.
                          </AlertDescription>
                        </Alert>
                      )
                    ) : null}
                    {payment?.method === 'CARD' ? (
                      <CardView
                        redirectUrl={(payment.redirectUrl as unknown as string | null) ?? null}
                      />
                    ) : null}
                    {error ? <ErrorAlert message={error} /> : null}
                  </section>
                )}

                {!timeUp && (
                  <section className="border-t border-border pt-8">
                    <h2 className="text-xl font-bold">Depois de pagar</h2>
                    <p className="mt-2 max-w-[60ch] text-base">
                      {isManualPix
                        ? 'O organizador do evento confere o recebimento e confirma a compra em até 24 horas. '
                        : ''}
                      {isManualPix
                        ? 'Você pode fechar esta página. '
                        : 'Deixe esta página aberta: ela muda sozinha quando o pagamento for confirmado. '}
                      Os ingressos ficam em Meus ingressos e também vão por e-mail.
                    </p>
                  </section>
                )}

                <AttendeesSummary order={order} />
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

/** Prazo da reserva e total, sempre à vista enquanto a pessoa rola a página. */
function ReservationBar({
  secondsLeft,
  reservedUntil,
  totalCents,
}: {
  secondsLeft: number;
  reservedUntil: string;
  totalCents: number;
}) {
  const timeUp = secondsLeft <= 0;
  const ending = secondsLeft <= 120;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  return (
    <div
      className={cn(
        'sticky top-0 z-20 border-b',
        ending
          ? 'border-warning/25 bg-warning-soft text-warning'
          : 'border-accent-strong bg-accent text-accent-foreground',
      )}
    >
      <div className="page-container flex min-h-12 items-center justify-between gap-4 py-2 text-[15px] sm:text-base">
        <p role="timer" className="flex items-center gap-2">
          <Clock aria-hidden className="size-4.5 shrink-0" />
          {timeUp ? (
            'Reserva encerrada'
          ) : secondsLeft > 3600 ? (
            <span>
              Reservado até <strong>{formatDeadline(reservedUntil)}</strong>
            </span>
          ) : (
            <span>
              Reserva acaba em <strong className="tabular-nums">{`${mm}:${ss}`}</strong>
            </span>
          )}
        </p>
        <p className="shrink-0 lg:hidden">
          Total <strong className="tabular-nums">{formatBRLFromCents(totalCents)}</strong>
        </p>
      </div>
    </div>
  );
}

function formatDeadline(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${day}, às ${time}`;
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <Alert variant="destructive" className="mt-4">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

function NextSteps({ steps, className }: { steps: string[]; className?: string }) {
  return (
    <ol
      className={cn(
        'max-w-[60ch] list-decimal space-y-2 pl-6 text-base marker:font-semibold',
        className,
      )}
    >
      {steps.map((step) => (
        <li key={step} className="pl-1">
          {step}
        </li>
      ))}
    </ol>
  );
}

function PixView({ copyPaste, amountCents }: { copyPaste: string; amountCents: number }) {
  const [copied, setCopied] = React.useState(false);
  function copy() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(copyPaste).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    }
  }

  // No celular o QR é inútil (não dá para escanear a própria tela), então o
  // botão de copiar vem primeiro e o QR fica para quem paga por outro aparelho.
  return (
    <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-10">
      <div className="min-w-0">
        <h2 className="text-2xl font-bold">Copie o código e pague no seu banco</h2>
        <Button variant="accent" size="lg" full onClick={copy} className="mt-5">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{copied ? 'Código copiado' : 'Copiar código Pix'}</span>
        </Button>
        <p className="mt-3 max-h-24 overflow-y-auto rounded-lg bg-muted px-3.5 py-3 text-sm break-all text-muted-foreground select-all">
          {copyPaste}
        </p>
        <NextSteps
          className="mt-6"
          steps={[
            'Copie o código com o botão acima.',
            'No aplicativo do banco, abra o Pix e escolha Pix copia e cola.',
            `Cole o código, confira o valor de ${formatBRLFromCents(amountCents)} e pague.`,
          ]}
        />
      </div>
      <div className="border-t border-border pt-6 sm:border-0 sm:pt-0">
        <h3 className="text-base font-semibold sm:max-w-48">
          Ou aponte a câmera do banco para o QR Code
        </h3>
        <div className="mt-4 w-fit rounded-lg border border-border bg-white p-3">
          <QRCodeSVG
            value={copyPaste}
            size={168}
            level="M"
            marginSize={0}
            bgColor="#FFFFFF"
            fgColor="#000000"
          />
        </div>
      </div>
    </div>
  );
}

function CardView({ redirectUrl }: { redirectUrl: string | null }) {
  React.useEffect(() => {
    if (redirectUrl) {
      const t = setTimeout(() => {
        window.location.href = redirectUrl;
      }, 800);
      return () => clearTimeout(t);
    }
  }, [redirectUrl]);

  if (!redirectUrl) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Não conseguimos abrir o pagamento com cartão. Tente de novo.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold">Abrindo a página de pagamento</h2>
      <p className="mt-2 max-w-[60ch] text-base">
        Você vai pagar na página da Abacate Pay. Se ela não abrir sozinha, use o botão.
      </p>
      <Button asChild variant="accent" size="lg" className="mt-6 w-full sm:w-auto">
        <a href={redirectUrl}>Abrir pagamento com cartão</a>
      </Button>
    </div>
  );
}

function AttendeesSummary({ order }: { order: OrderResponse }) {
  const people = order.items.flatMap((i) => i.attendees ?? []);
  if (people.length === 0) return null;
  return (
    <section className="border-t border-border pt-8">
      <h2 className="text-xl font-bold">Quem vai usar cada ingresso</h2>
      <ul className="mt-3 divide-y divide-border">
        {people.map((p, i) => (
          <li key={i} className="flex flex-col py-3 sm:flex-row sm:justify-between sm:gap-6">
            <span className="text-base font-medium break-words">{p.name}</span>
            {p.email && (
              <span className="text-[15px] break-all text-muted-foreground">{p.email}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrderSummary({
  order,
  finalTotal,
  processingFeeCents,
  processingFeeMethod,
}: {
  order: OrderResponse;
  finalTotal: number;
  processingFeeCents: number;
  processingFeeMethod: 'PIX' | 'CARD' | null;
}) {
  const feePct =
    order.subtotalCents > 0
      ? ((order.feeCents / order.subtotalCents) * 100)
          .toFixed(2)
          .replace(/\.?0+$/, '')
          .replace('.', ',')
      : '0';
  return (
    <section aria-labelledby="order-summary" className="rounded-xl border border-foreground">
      <h2 id="order-summary" className="sr-only">
        Resumo da compra
      </h2>
      <div className="flex gap-4 p-5 sm:p-6">
        <div
          className="aspect-[3/4] w-18 shrink-0 self-start rounded-md border border-foreground/10"
          style={posterStyle(order.event.posterUrl)}
        />
        <div className="min-w-0">
          <p className="text-lg leading-snug font-bold break-words">{order.event.title}</p>
          <p className="mt-1 text-[15px]">
            {formatEventDate(order.event.startsAt)}, às {formatTime(order.event.startsAt)}
          </p>
          <p className="text-[15px] text-muted-foreground">
            {order.event.venueName}, {order.event.venueCity}
          </p>
        </div>
      </div>

      <dl className="space-y-3 border-t border-border p-5 text-base tabular-nums sm:p-6">
        {order.items.map((it) => {
          const label = ticketLabel(it.batchName, it.sectorName);
          const tickets = it.qty * (it.ticketsPerUnit ?? 1);
          const detail = [
            it.sectorName && it.sectorName !== label ? `Setor ${it.sectorName}` : null,
            tickets !== it.qty ? `${tickets} ingressos` : null,
          ].filter(Boolean);
          return (
            <div key={it.id} className="flex justify-between gap-4">
              <dt className="min-w-0 break-words">
                {it.qty} × {label}
                {detail.length > 0 && (
                  <span className="block text-sm text-muted-foreground">{detail.join(', ')}</span>
                )}
              </dt>
              <dd className="shrink-0">{formatBRLFromCents(it.priceCents * it.qty)}</dd>
            </div>
          );
        })}
        <div className="flex justify-between gap-4">
          <dt>{order.feeCents > 0 ? `Taxa de ${feePct}%` : 'Taxa'}</dt>
          <dd className="shrink-0">
            {order.feeCents > 0 ? formatBRLFromCents(order.feeCents) : 'Sem taxa'}
          </dd>
        </div>
        {processingFeeCents > 0 ? (
          <div className="flex justify-between gap-4">
            <dt>
              {processingFeeMethod === 'PIX'
                ? 'Taxa do Pix'
                : processingFeeMethod === 'CARD'
                  ? 'Taxa do cartão'
                  : 'Taxa de pagamento'}
              <span className="block text-sm text-muted-foreground">
                Cobrada pela Abacate Pay
              </span>
            </dt>
            <dd className="shrink-0">{formatBRLFromCents(processingFeeCents)}</dd>
          </div>
        ) : null}
      </dl>

      <p className="flex items-baseline justify-between gap-4 border-t-2 border-dashed border-foreground/30 p-5 sm:p-6">
        <span className="text-base">Total</span>
        <span className="text-3xl font-bold tabular-nums">{formatBRLFromCents(finalTotal)}</span>
      </p>
    </section>
  );
}
