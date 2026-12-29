'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { ProducerHeader } from '@/components/producer-header';
import { RoleGate } from '@/components/role-gate';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CreateEventDtoPaymentProvider,
  useProducerControllerCreateEvent,
  useVenuesControllerList,
  useAdminControllerListProducers,
} from '@/generated/api';
import type { CreateEventDto } from '@/generated/api';
import { useAuth } from '@/lib/auth';
import { AboutSection, PaymentSection, WhenWhereSection } from '../_components/event-fields';
import {
  INITIAL_EVENT_FORM,
  validateEventForm,
  type EventFormValues,
} from '../_components/event-form-model';
import { FormActions, FormSection, IssueList } from '../_components/form-layout';
import { NewVenueDialog } from '../_components/new-venue-dialog';
import { SectorsSection, type SectorRow } from '../_components/sectors-section';

export default function NovoEventoPage() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const venuesQ = useVenuesControllerList();
  // ADMIN precisa escolher o produtor dono; PRODUCER usa sempre o próprio vínculo.
  const producersQ = useAdminControllerListProducers({ query: { enabled: isAdmin } });
  const create = useProducerControllerCreateEvent();
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [producerId, setProducerId] = useState('');
  const [values, setValues] = useState<EventFormValues>(INITIAL_EVENT_FORM);
  const [sectors, setSectors] = useState<SectorRow[]>([
    {
      key: 0,
      name: 'Pista',
      colorHex: '#D1FF4D',
      priceCents: 5000,
      capacity: 100,
      producerOnly: false,
    },
  ]);
  // Campos por onde a pessoa já passou: só eles mostram erro enquanto ela preenche.
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());

  const venues = venuesQ.data?.data ?? [];
  const producers = producersQ.data?.data.items ?? [];

  const validation = useMemo(() => {
    const { issues, startsAt, doorsAt } = validateEventForm(values);
    if (isAdmin && !producerId) {
      issues.unshift({ field: 'producerId', message: 'Escolha o produtor dono do evento.' });
    }
    sectors.forEach((s, i) => {
      const add = (field: string, message: string) =>
        issues.push({ field: `sector-${i}-${field}`, message });
      if (!s.name.trim()) add('name', `Informe o nome do setor ${i + 1}.`);
      if (!(s.priceCents >= 0)) add('price', `Confira o preço do setor ${i + 1}.`);
      if (!(s.capacity >= 1)) add('capacity', `Informe a quantidade do setor ${i + 1}.`);
    });
    if (values.provider === CreateEventDtoPaymentProvider.MANUAL_PIX) {
      if (!values.pixKey.trim()) issues.push({ field: 'pixKey', message: 'Informe a chave Pix.' });
      if (!values.pixHolderName.trim()) {
        issues.push({ field: 'pixHolderName', message: 'Informe o nome de quem recebe.' });
      }
    }
    return { issues, startsAt, doorsAt };
  }, [isAdmin, producerId, values, sectors]);

  function onChange(patch: Partial<EventFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
    if (patch.provider) setError(null);
  }

  function errorFor(field: string): string | undefined {
    // Data tem dois controles: o erro aparece assim que as duas estão escolhidas.
    const visible =
      field === 'doors' ? !!(values.doorsDate && values.startsDate) : touched.has(field);
    return visible ? validation.issues.find((i) => i.field === field)?.message : undefined;
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError(null);
    if (validation.issues.length) {
      setError('Confira os campos marcados antes de salvar.');
      return;
    }
    const v = values;
    const dto: CreateEventDto = {
      title: v.title.trim(),
      artist: v.artist.trim(),
      category: v.category,
      startsAt: validation.startsAt!,
      doorsAt: validation.doorsAt!,
      ageRating: Number(v.ageRating),
      posterUrl: v.posterUrl.trim(),
      description: v.description.trim(),
      venueId: v.venueId,
      producerId: isAdmin && producerId ? producerId : undefined,
      paymentProvider: v.provider,
      pixKey: v.pixKey.trim() || undefined,
      pixKeyType: v.pixKey.trim() ? v.pixKeyType : undefined,
      pixHolderName: v.pixHolderName.trim() || undefined,
      platformFeeRate: Number(v.feePercent) / 100,
      sectors: sectors.map((s, i) => ({
        name: s.name,
        colorHex: s.colorHex,
        capacity: s.capacity,
        producerOnly: s.producerOnly,
        sortOrder: i,
        // Single default batch with the sector's price/capacity. Producer can
        // create more lots later via the event detail page (batch CRUD).
        batches: [
          {
            name: 'Lote 1',
            priceCents: s.priceCents,
            capacity: s.capacity,
            sortOrder: 0,
          },
        ],
      })) as unknown as CreateEventDto['sectors'],
    } as CreateEventDto;
    try {
      const res = await create.mutateAsync({ data: dto });
      router.replace(`/painel-produtor/eventos/${res.data.slug}`);
    } catch (err) {
      const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      setError(
        Array.isArray(m)
          ? m.join('; ')
          : String(m ?? 'Não foi possível criar o evento. Tente de novo.'),
      );
    }
  }

  const missing = validation.issues.length;
  const canSubmit = missing === 0 && !create.isPending;
  const fields = { values, onChange, errorFor };

  return (
    <RoleGate allow={['PRODUCER', 'ADMIN']}>
      {(user) => (
        <>
          <ProducerHeader scope={user.role === 'ADMIN' ? 'admin' : 'producer'} />
          <main className="page-container pt-6 sm:pt-8">
            <PageHeader
              title="Criar evento"
              description="O evento é salvo como rascunho. Ele só aparece no site quando você publicar."
              back={{ href: '/painel-produtor', label: 'Meus eventos' }}
            />

            <form
              onSubmit={onSubmit}
              onBlur={(e) => {
                const el = e.target;
                if (el.id && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
                  setTouched((prev) => (prev.has(el.id) ? prev : new Set(prev).add(el.id)));
                }
              }}
            >
              {isAdmin && (
                <FormSection
                  title="Produtor"
                  description={<p>Você está criando o evento em nome de um produtor.</p>}
                >
                  <Field label="Produtor dono do evento" htmlFor="producerId">
                    <Select
                      value={producerId}
                      onValueChange={(v) => v && setProducerId(v)}
                      items={producers.map((p) => ({ value: p.id, label: p.name }))}
                    >
                      <SelectTrigger id="producerId" className="sm:data-[size=default]:h-11">
                        <SelectValue placeholder="Escolha o produtor" />
                      </SelectTrigger>
                      <SelectContent>
                        {producers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </FormSection>
              )}

              <AboutSection {...fields} />
              <WhenWhereSection
                {...fields}
                venues={venues}
                venueAction={
                  <NewVenueDialog
                    onCreated={(v) => {
                      venuesQ.refetch();
                      onChange({ venueId: v.id });
                    }}
                  />
                }
              />
              <SectorsSection
                sectors={sectors}
                setSectors={setSectors}
                errorFor={errorFor}
                venueCapacity={venues.find((v) => v.id === values.venueId)?.capacity}
              />
              <PaymentSection {...fields} isAdmin={isAdmin} />

              <IssueList title="Falta preencher" issues={validation.issues} />

              <FormActions
                error={error}
                status={
                  missing > 0 ? (
                    <a href="#pendencias" className="tap-target underline underline-offset-4">
                      {missing === 1 ? 'Falta 1 item' : `Faltam ${missing} itens`}
                    </a>
                  ) : undefined
                }
              >
                <Button type="submit" variant="accent" disabled={!canSubmit}>
                  {create.isPending ? 'Criando…' : 'Criar rascunho'}
                </Button>
                <Button asChild variant="outline">
                  <Link href="/painel-produtor">Cancelar</Link>
                </Button>
              </FormActions>
            </form>
          </main>
        </>
      )}
    </RoleGate>
  );
}
