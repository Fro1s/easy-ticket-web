'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  UpdateEventDtoPaymentProvider,
  UpdateEventDtoPixKeyType,
  useProducerControllerGetEvent,
  useProducerControllerUpdateEvent,
  useVenuesControllerList,
} from '@/generated/api';
import type { UpdateEventDto } from '@/generated/api';
import { useAuth } from '@/lib/auth';
import { EVENT_STATUS_PT, tr } from '@/lib/i18n';
import { AboutSection, PaymentSection, WhenWhereSection } from '../../_components/event-fields';
import {
  INITIAL_EVENT_FORM,
  timeFromIso,
  validateEventForm,
  type EventFormValues,
} from '../../_components/event-form-model';
import { FormActions, FormSection, IssueList } from '../../_components/form-layout';

export default function EditarEventoPage() {
  const router = useRouter();
  const { slug } = useParams<{ slug: string }>();
  const venuesQ = useVenuesControllerList();
  const detailQ = useProducerControllerGetEvent(slug);
  const update = useProducerControllerUpdateEvent();

  const detail = detailQ.data?.data;
  const venues = venuesQ.data?.data ?? [];

  const [values, setValues] = useState<EventFormValues>(INITIAL_EVENT_FORM);
  const [cardEnabled, setCardEnabled] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!detail || hydrated) return;
    setValues({
      title: detail.title,
      artist: detail.artist,
      category: detail.category,
      ageRating: String(detail.ageRating),
      posterUrl: detail.posterUrl,
      description: detail.description ?? '',
      venueId: detail.venue.id,
      feePercent: String((detail.platformFeeRate * 100).toFixed(2)),
      provider: detail.paymentProvider as EventFormValues['provider'],
      pixKey: detail.pixKey ?? '',
      pixKeyType: (detail.pixKeyType ??
        UpdateEventDtoPixKeyType.CNPJ) as EventFormValues['pixKeyType'],
      pixHolderName: detail.pixHolderName ?? '',
      startsDate: new Date(detail.startsAt),
      startsTime: timeFromIso(detail.startsAt),
      doorsDate: new Date(detail.doorsAt),
      doorsTime: timeFromIso(detail.doorsAt),
    });
    setCardEnabled(detail.cardEnabled ?? true);
    setHydrated(true);
  }, [detail, hydrated]);

  const payoutLocked = !!detail && detail.status !== 'DRAFT';
  const validation = useMemo(() => validateEventForm(values), [values]);

  function onChange(patch: Partial<EventFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  function errorFor(field: string): string | undefined {
    return submitted ? validation.issues.find((i) => i.field === field)?.message : undefined;
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError(null);
    if (!detail) return;
    if (validation.issues.length) {
      setSubmitted(true);
      setError('Confira os campos marcados antes de salvar.');
      return;
    }
    const v = values;
    const dto: UpdateEventDto = {
      title: v.title.trim(),
      artist: v.artist.trim(),
      category: v.category,
      startsAt: validation.startsAt!,
      doorsAt: validation.doorsAt!,
      ageRating: Number(v.ageRating),
      posterUrl: v.posterUrl.trim(),
      description: v.description.trim(),
      venueId: v.venueId,
      // Fora do rascunho a API recusa (403) qualquer pedido que traga dados de
      // recebimento, mesmo iguais aos atuais; por isso nem os enviamos.
      ...(payoutLocked
        ? {}
        : {
            paymentProvider: v.provider,
            pixKey: v.pixKey.trim() || undefined,
            pixKeyType: v.pixKey.trim() ? v.pixKeyType : undefined,
            pixHolderName: v.pixHolderName.trim() || undefined,
          }),
      platformFeeRate: Number(v.feePercent) / 100,
      cardEnabled: v.provider === UpdateEventDtoPaymentProvider.ABACATE_PAY ? cardEnabled : true,
    };
    try {
      await update.mutateAsync({ id: detail.id, data: dto });
      router.replace(`/painel-produtor/eventos/${slug}`);
    } catch (err) {
      const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      setError(
        Array.isArray(m)
          ? m.join('; ')
          : String(m ?? 'Não foi possível salvar as alterações. Tente de novo.'),
      );
    }
  }

  const auth = useAuth();
  const isAdmin = auth.user?.role === 'ADMIN';
  const eventHref = `/painel-produtor/eventos/${slug}`;
  const locked = !!detail && detail.status !== 'DRAFT' && !isAdmin;
  const fields = { values, onChange, errorFor };

  return (
    <RoleGate allow={['PRODUCER', 'ADMIN']}>
      {(user) => (
        <>
          <ProducerHeader scope={user.role === 'ADMIN' ? 'admin' : 'producer'} />
          <main className="page-container pt-6 sm:pt-8">
            <PageHeader
              title="Editar evento"
              description={detail?.title}
              back={{ href: eventHref, label: 'Voltar ao evento' }}
            />

            {locked ? (
              <EmptyState
                className="mb-16"
                title="Este evento não pode mais ser editado"
                description={
                  <>
                    Só é possível editar um evento em rascunho. A situação deste é “
                    {tr(EVENT_STATUS_PT, detail.status).toLowerCase()}”. Para mudar os dados, fale
                    com a Easy Ticket.
                  </>
                }
                action={
                  <Button asChild variant="outline">
                    <Link href={eventHref}>Voltar ao evento</Link>
                  </Button>
                }
              />
            ) : detailQ.isError && !detail ? (
              <Alert variant="destructive" className="mb-16">
                <AlertDescription>
                  Não foi possível carregar o evento. Recarregue a página para tentar de novo.
                </AlertDescription>
              </Alert>
            ) : !detail || !hydrated ? (
              <FormSkeleton />
            ) : (
              <form onSubmit={onSubmit}>
                <AboutSection {...fields} />
                {/* Enquanto a lista de locais carrega, mostra ao menos o local atual. */}
                <WhenWhereSection {...fields} venues={venues.length ? venues : [detail.venue]} />
                <FormSection
                  title="Ingressos"
                  description={<p>Setores, preços e quantidades.</p>}
                >
                  <p className="text-base">
                    Os setores não podem ser alterados depois que o evento é criado. Para mudar
                    preços e quantidades ou abrir outro lote, abra a página do evento e escolha a
                    aba Lotes.
                  </p>
                  <Button asChild variant="outline">
                    <Link href={eventHref}>Ir para a página do evento</Link>
                  </Button>
                </FormSection>
                <PaymentSection {...fields} isAdmin={isAdmin} payoutLocked={payoutLocked}>
                  {values.provider === UpdateEventDtoPaymentProvider.ABACATE_PAY && (
                    <label className="flex cursor-pointer items-start justify-between gap-4">
                      <span>
                        <span className="block text-[15px] font-medium">
                          Aceitar cartão de crédito
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          Se desligar, o evento aceita só Pix.
                        </span>
                      </span>
                      <Switch
                        checked={cardEnabled}
                        onCheckedChange={setCardEnabled}
                        className="mt-0.5"
                      />
                    </label>
                  )}
                </PaymentSection>

                {submitted && <IssueList title="Confira estes campos" issues={validation.issues} />}

                <FormActions error={error}>
                  <Button type="submit" variant="accent" disabled={update.isPending}>
                    {update.isPending ? 'Salvando…' : 'Salvar alterações'}
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={eventHref}>Cancelar</Link>
                  </Button>
                </FormActions>
              </form>
            )}
          </main>
        </>
      )}
    </RoleGate>
  );
}

function FormSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando evento"
      className="grid gap-6 border-t border-border py-10 lg:grid-cols-[17rem_minmax(0,40rem)] lg:gap-16"
    >
      <Skeleton className="h-8 w-48" />
      <div className="space-y-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
