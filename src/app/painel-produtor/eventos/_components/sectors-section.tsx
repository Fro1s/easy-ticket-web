'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { formatBRLFromCents } from '@/lib/format';
import { FormSection } from './form-layout';

export type SectorRow = {
  /** Só para o React saber qual linha é qual ao remover uma do meio. */
  key: number;
  name: string;
  colorHex: string;
  priceCents: number;
  capacity: number;
  producerOnly: boolean;
};

const MAX_SECTORS = 10;

export function SectorsSection({
  sectors,
  setSectors,
  errorFor,
  venueCapacity,
}: {
  sectors: SectorRow[];
  setSectors: React.Dispatch<React.SetStateAction<SectorRow[]>>;
  errorFor: (field: string) => string | undefined;
  venueCapacity?: number;
}) {
  const total = sectors.reduce((sum, s) => sum + (s.capacity || 0), 0);
  const overCapacity = venueCapacity !== undefined && total > venueCapacity;

  function updateSector(i: number, patch: Partial<SectorRow>) {
    setSectors((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  return (
    <FormSection
      title="Ingressos"
      description={
        <>
          <p>
            <strong className="font-semibold text-foreground">Setor</strong> é uma área do evento,
            como Pista ou Camarote. Se todos ficam no mesmo lugar, um setor basta.
          </p>
          <p>
            <strong className="font-semibold text-foreground">Lote</strong> é um grupo de ingressos
            com o mesmo preço. Cada setor já começa com o Lote 1, com o preço e a quantidade que
            você informar aqui.
          </p>
          <p>
            Depois de criar o evento, você pode abrir outros lotes e montar{' '}
            <strong className="font-semibold text-foreground">combos</strong>, que são vários
            ingressos vendidos juntos por um preço só.
          </p>
        </>
      }
    >
      <ul className="space-y-4">
        {sectors.map((s, i) => (
          <li key={s.key} className="rounded-xl border border-border p-4 sm:p-5">
            <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
              <h3 className="min-w-0 truncate text-lg font-bold">{s.name || `Setor ${i + 1}`}</h3>
              {sectors.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSectors(sectors.filter((_, j) => j !== i))}
                  aria-label={`Remover setor ${s.name || i + 1}`}
                >
                  <Trash2 aria-hidden />
                  Remover
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Nome do setor"
                htmlFor={`sector-${i}-name`}
                error={errorFor(`sector-${i}-name`)}
                className="col-span-2 sm:col-span-1"
              >
                <Input
                  id={`sector-${i}-name`}
                  value={s.name}
                  onChange={(e) => updateSector(i, { name: e.target.value })}
                  aria-invalid={errorFor(`sector-${i}-name`) ? true : undefined}
                  placeholder="Pista"
                  required
                />
              </Field>
              <Field
                label="Cor"
                htmlFor={`sector-${i}-color`}
                className="order-last col-span-2 sm:order-none sm:col-span-1"
              >
                <Input
                  id={`sector-${i}-color`}
                  type="color"
                  value={s.colorHex}
                  onChange={(e) => updateSector(i, { colorHex: e.target.value })}
                  className="cursor-pointer p-1.5"
                />
              </Field>
              <Field
                label="Preço (R$)"
                htmlFor={`sector-${i}-price`}
                error={errorFor(`sector-${i}-price`)}
              >
                <PriceInput
                  id={`sector-${i}-price`}
                  cents={s.priceCents}
                  onChange={(priceCents) => updateSector(i, { priceCents })}
                />
              </Field>
              <Field
                label="Quantidade"
                htmlFor={`sector-${i}-capacity`}
                error={errorFor(`sector-${i}-capacity`)}
              >
                <Input
                  id={`sector-${i}-capacity`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={s.capacity || ''}
                  onChange={(e) => updateSector(i, { capacity: Number(e.target.value) })}
                  aria-invalid={errorFor(`sector-${i}-capacity`) ? true : undefined}
                  required
                />
              </Field>
            </div>

            <label className="mt-5 flex cursor-pointer items-start justify-between gap-4">
              <span>
                <span className="block text-[15px] font-medium">Não mostrar no site</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  Só quem usa o painel consegue vender. Serve para cortesia e venda interna.
                </span>
              </span>
              <Switch
                checked={s.producerOnly}
                onCheckedChange={(producerOnly) => updateSector(i, { producerOnly })}
                className="mt-0.5"
              />
            </label>

            {s.priceCents > 0 && s.capacity > 0 && (
              <p className="mt-4 border-t border-border pt-4 text-[15px] text-muted-foreground tabular-nums">
                Se vender os {s.capacity.toLocaleString('pt-BR')} ingressos a{' '}
                {formatBRLFromCents(s.priceCents)}:{' '}
                <strong className="font-semibold text-foreground">
                  {formatBRLFromCents(s.priceCents * s.capacity)}
                </strong>
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={sectors.length >= MAX_SECTORS}
          onClick={() =>
            setSectors([
              ...sectors,
              {
                key: Math.max(...sectors.map((s) => s.key)) + 1,
                name: '',
                colorHex: '#D1FF4D',
                priceCents: 0,
                capacity: 0,
                producerOnly: false,
              },
            ])
          }
        >
          <Plus aria-hidden />
          Adicionar setor
        </Button>
        <p className="text-sm text-muted-foreground">
          {sectors.length >= MAX_SECTORS
            ? 'Você chegou ao limite de 10 setores.'
            : `${sectors.length} de ${MAX_SECTORS} setores`}
        </p>
      </div>

      {venueCapacity !== undefined && (
        <p className={overCapacity ? 'text-[15px] text-destructive' : 'text-[15px]'}>
          Total de ingressos: {total.toLocaleString('pt-BR')}. O local comporta{' '}
          {venueCapacity.toLocaleString('pt-BR')} pessoas
          {overCapacity ? ', então diminua as quantidades para poder salvar.' : '.'}
        </p>
      )}
    </FormSection>
  );
}

/**
 * Guarda o texto digitado. Reescrever o valor formatado a cada tecla ("8" virava
 * "8.00") impedia de digitar um preço como 80.
 */
function PriceInput({
  id,
  cents,
  onChange,
}: {
  id: string;
  cents: number;
  onChange: (cents: number) => void;
}) {
  const [text, setText] = useState(cents === 0 ? '' : (cents / 100).toFixed(2));
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      min={0}
      step={0.01}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const num = parseFloat(e.target.value);
        onChange(Number.isFinite(num) ? Math.round(num * 100) : 0);
      }}
      placeholder="0,00"
    />
  );
}
