'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/empty-state';
import { FilterChips } from '@/components/filter-chips';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useProducerControllerUpdateBatch } from '@/generated/api';
import type { ProducerEventDetail } from '@/generated/api';
import { formatBRLFromCents } from '@/lib/format';
import {
  createBatch,
  extractErr,
  listBatches,
  removeBatch,
  updateBatch,
  type BatchPayload,
  type BatchResponse,
} from './producer-api';

const UNIT_OPTIONS = [
  { key: '1', label: '1 ingresso' },
  { key: '5', label: 'Combo de 5' },
  { key: '10', label: 'Combo de 10' },
] as const;

export function BatchesTab({
  event,
  onChanged,
}: {
  event: ProducerEventDetail;
  onChanged: () => void;
}) {
  const sectors = event.sectors ?? [];
  const [sectorId, setSectorId] = useState(sectors[0]?.id ?? '');
  const [name, setName] = useState('Voluntários');
  const [price, setPrice] = useState('0');
  const [capacity, setCapacity] = useState('50');
  const [sortOrder, setSortOrder] = useState('0');
  const [producerOnly, setProducerOnly] = useState(true);
  const [ticketsPerUnit, setTicketsPerUnit] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  const batches = useQuery({
    queryKey: ['producer-batches', event.id, sectorId],
    queryFn: () => listBatches(event.id, sectorId),
    enabled: !!event.id && !!sectorId,
  });

  const createMut = useMutation({
    mutationFn: (payload: BatchPayload) => createBatch(event.id, sectorId, payload),
    onSuccess: () => {
      batches.refetch();
      onChanged();
      setName('Voluntários');
      setPrice('0');
      setCapacity('50');
      setSortOrder('0');
      setProducerOnly(true);
      setTicketsPerUnit(1);
    },
  });

  const updateMut = useMutation({
    mutationFn: (input: { batchId: string; payload: Partial<BatchPayload> }) =>
      updateBatch(event.id, sectorId, input.batchId, input.payload),
    onSuccess: () => {
      batches.refetch();
      onChanged();
    },
  });

  const removeMut = useMutation({
    mutationFn: (batchId: string) => removeBatch(event.id, sectorId, batchId),
    onSuccess: () => {
      batches.refetch();
      onChanged();
    },
  });

  const toggleActiveMut = useProducerControllerUpdateBatch();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const priceNumber = Number(price.replace(',', '.'));
    const capacityNumber = Number(capacity);
    const sortNumber = Number(sortOrder);
    if (!name.trim() || !Number.isFinite(priceNumber) || capacityNumber < 1) {
      setErr('Preencha o nome, o preço e a quantidade.');
      return;
    }
    try {
      await createMut.mutateAsync({
        name: name.trim(),
        priceCents: Math.round(priceNumber * 100),
        capacity: capacityNumber,
        sortOrder: Number.isFinite(sortNumber) ? sortNumber : 0,
        producerOnly,
        ticketsPerUnit,
      });
    } catch (e) {
      setErr(extractErr(e));
    }
  }

  const items = batches.data?.data.items ?? [];

  if (sectors.length === 0) {
    return (
      <section className="pt-8">
        <h2 className="mb-5 text-2xl font-bold">Lotes</h2>
        <EmptyState
          title="Este evento ainda não tem setor"
          description="Os lotes ficam dentro de um setor, como Pista ou Camarote. Sem setor não dá para criar lotes."
        />
      </section>
    );
  }

  return (
    <section className="pt-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Lotes</h2>
          <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
            Cada lote tem um preço e uma quantidade. O de menor ordem vende primeiro.
          </p>
        </div>
        {sectors.length > 1 && (
          <Field label="Setor" htmlFor="batch-sector" className="sm:w-56">
            <Select
              value={sectorId}
              onValueChange={(v) => v && setSectorId(v)}
              items={sectors.map((s) => ({ value: s.id, label: s.name }))}
            >
              <SelectTrigger id="batch-sector">
                <SelectValue placeholder="Setor" />
              </SelectTrigger>
              <SelectContent>
                {sectors.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>

      <div className="mt-6">
        {batches.isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Carregando lotes">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : batches.isError && !batches.data ? (
          <EmptyState
            title="Não foi possível carregar os lotes"
            description="Confira sua conexão e tente de novo."
            action={<Button onClick={() => batches.refetch()}>Tentar de novo</Button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Nenhum lote neste setor"
            description="Crie um lote abaixo para começar a vender."
          />
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {items.map((batch) => (
              <BatchRow
                key={batch.id}
                batch={batch}
                removing={removeMut.isPending}
                onRemove={() => removeMut.mutate(batch.id)}
                onProducerOnlyChange={(producerOnly) =>
                  updateMut.mutate({ batchId: batch.id, payload: { producerOnly } })
                }
                onToggleActive={() =>
                  toggleActiveMut.mutate(
                    {
                      eventId: event.id,
                      sectorId,
                      batchId: batch.id,
                      data: { isActive: !batch.isActive },
                    },
                    {
                      onSuccess: () => {
                        batches.refetch();
                        onChanged();
                      },
                    },
                  )
                }
              />
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={submit} className="mt-12 max-w-2xl rounded-xl border border-border p-5 sm:p-6">
        <h3 className="text-xl font-bold">Criar lote</h3>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Nome do lote" htmlFor="batch-name" className="sm:col-span-2">
            <Input id="batch-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Preço (R$)" htmlFor="batch-price">
            <Input
              id="batch-price"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field
            label={ticketsPerUnit > 1 ? 'Quantidade de combos' : 'Quantidade de ingressos'}
            htmlFor="batch-capacity"
          >
            <Input
              id="batch-capacity"
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </Field>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[15px] font-medium leading-snug">Cada venda entrega</span>
            <FilterChips
              label="Cada venda entrega"
              options={UNIT_OPTIONS}
              value={String(ticketsPerUnit) as (typeof UNIT_OPTIONS)[number]['key']}
              onChange={(key) => setTicketsPerUnit(Number(key))}
              className="mx-0 flex-wrap px-0"
            />
          </div>
          <Field
            label="Outra quantidade por venda"
            hint={
              ticketsPerUnit > 1
                ? `Cada venda emite ${ticketsPerUnit} ingressos.`
                : undefined
            }
            htmlFor="batch-units"
          >
            <Input
              id="batch-units"
              type="number"
              min={1}
              value={ticketsPerUnit}
              onChange={(e) => setTicketsPerUnit(Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
          <Field label="Ordem de venda" hint="O menor número vende primeiro." htmlFor="batch-order">
            <Input
              id="batch-order"
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </Field>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 sm:col-span-2">
            <Switch checked={producerOnly} onCheckedChange={setProducerOnly} className="mt-0.5" />
            <span>
              <span className="block text-[15px] font-medium">Só para venda interna</span>
              <span className="block text-sm text-muted-foreground">
                O público não vê este lote. Serve para voluntários, cortesias ou vendas que você
                mesmo faz.
              </span>
            </span>
          </label>
        </div>

        {err && (
          <Alert variant="destructive" className="mt-5">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          disabled={createMut.isPending || !sectorId}
          className="mt-6 max-sm:w-full"
        >
          <Plus aria-hidden />
          {createMut.isPending ? 'Criando…' : 'Criar lote'}
        </Button>
      </form>
    </section>
  );
}

function BatchRow({
  batch,
  removing,
  onRemove,
  onProducerOnlyChange,
  onToggleActive,
}: {
  batch: BatchResponse;
  removing: boolean;
  onRemove: () => void;
  onProducerOnlyChange: (producerOnly: boolean) => void;
  onToggleActive: () => void;
}) {
  const unit = batch.ticketsPerUnit > 1 ? 'combos' : 'ingressos';
  return (
    <li className="grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug font-semibold break-words">{batch.name}</h3>
          <p className="mt-1 text-[15px] tabular-nums">
            {batch.sold} de {batch.capacity} {unit} vendidos
          </p>
          <p className="text-[15px] text-muted-foreground tabular-nums">
            {batch.reserved > 0 && (
              <>
                {batch.reserved} em pedidos pendentes
                <br />
              </>
            )}
            Ordem de venda: {batch.sortOrder}
          </p>
          {(batch.ticketsPerUnit > 1 || batch.producerOnly || !batch.isActive) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {!batch.isActive && <Badge variant="warning">Desativado</Badge>}
              {batch.ticketsPerUnit > 1 && (
                <Badge variant="secondary">Combo de {batch.ticketsPerUnit}</Badge>
              )}
              {batch.producerOnly && <Badge variant="secondary">Venda interna</Badge>}
            </div>
          )}
        </div>
        <p className="shrink-0 text-lg font-bold tabular-nums">
          {formatBRLFromCents(batch.priceCents)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="mr-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px] max-sm:w-full">
          <Switch checked={batch.producerOnly} onCheckedChange={onProducerOnlyChange} />
          Só para venda interna
        </label>
        <Button type="button" variant="outline" size="sm" onClick={onToggleActive}>
          {batch.isActive ? 'Desativar' : 'Ativar'}
        </Button>
        {/* Lote com venda não pode ser apagado. No celular fica na ponta
            direita, longe do Ativar/Desativar. */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={batch.sold > 0 || removing}
          onClick={onRemove}
          aria-label={`Apagar o lote ${batch.name}`}
          className="text-destructive max-sm:ml-auto"
        >
          <Trash2 aria-hidden />
          Apagar
        </Button>
      </div>
    </li>
  );
}
