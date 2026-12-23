'use client';

import { FormEvent, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getVenuesControllerListQueryKey } from '@/generated/api';
import type { VenueResponse } from '@/generated/api';
import { customInstance } from '@/lib/api';
import { BR_STATES } from '@/lib/i18n';

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

function maskCep(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function NewVenueDialog({ onCreated }: { onCreated: (venue: VenueResponse) => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('SP');
  const [capacity, setCapacity] = useState('1000');
  const [error, setError] = useState<string | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: (data: { name: string; city: string; state: string; capacity: number }) =>
      customInstance<{ data: VenueResponse; status: number }>('/api/v1/venues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
  });

  async function lookupCep(rawCep: string) {
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLoading(true);
    setCepError(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data: ViaCepResponse = await res.json();
      if (data.erro) {
        setCepError('CEP não encontrado. Confira o número ou preencha a cidade.');
        return;
      }
      if (data.logradouro) setStreet(data.logradouro);
      if (data.bairro) setNeighborhood(data.bairro);
      if (data.localidade) setCity(data.localidade);
      if (data.uf) setState(data.uf);
    } catch {
      setCepError('Não foi possível buscar o CEP. Preencha a cidade e o estado.');
    } finally {
      setCepLoading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    // O diálogo abre por portal, mas no React ele continua dentro do formulário
    // do evento: sem isto, cadastrar o local também enviaria o evento.
    e.stopPropagation();
    setError(null);
    if (!name.trim() || !city.trim() || !state.trim() || Number(capacity) < 1) {
      setError('Preencha nome, cidade, estado e capacidade.');
      return;
    }
    try {
      const res = await createMut.mutateAsync({
        name: name.trim(),
        city: city.trim(),
        state: state.toUpperCase(),
        capacity: Number(capacity),
      });
      qc.invalidateQueries({ queryKey: getVenuesControllerListQueryKey() });
      onCreated(res.data);
      setOpen(false);
      setName('');
      setCep('');
      setStreet('');
      setNeighborhood('');
      setCity('');
      setCapacity('1000');
    } catch (err) {
      const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      setError(
        Array.isArray(m)
          ? m.join('; ')
          : String(m ?? 'Não foi possível cadastrar o local. Tente de novo.'),
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <Plus aria-hidden />
        Cadastrar outro local
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Cadastrar local</DialogTitle>
          <DialogDescription>
            Digite o CEP para preencher a cidade e o estado, ou preencha você mesmo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-5">
          <Field label="Nome do local" htmlFor="venue-name">
            <Input
              id="venue-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </Field>

          <Field
            label="CEP (opcional)"
            htmlFor="venue-cep"
            error={cepError ?? undefined}
            hint={
              street
                ? `Endereço encontrado: ${street}${neighborhood ? `, ${neighborhood}` : ''}.`
                : undefined
            }
          >
            <div className="relative">
              <Input
                id="venue-cep"
                value={cep}
                onChange={(e) => {
                  const v = maskCep(e.target.value);
                  setCep(v);
                  if (v.replace(/\D/g, '').length === 8) {
                    void lookupCep(v);
                  }
                }}
                onBlur={() => cep.replace(/\D/g, '').length === 8 && lookupCep(cep)}
                placeholder="00000-000"
                maxLength={9}
                inputMode="numeric"
              />
              {cepLoading && (
                <Loader2
                  className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin"
                  aria-label="Buscando CEP"
                />
              )}
            </div>
          </Field>

          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
            <Field label="Cidade" htmlFor="venue-city">
              <Input
                id="venue-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </Field>
            <Field label="Estado" htmlFor="venue-state">
              <Select value={state} onValueChange={(v) => v && setState(v)}>
                <SelectTrigger id="venue-state" className="sm:data-[size=default]:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BR_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field
            label="Capacidade"
            htmlFor="venue-capacity"
            hint="Quantas pessoas cabem no local. É o limite de ingressos do evento."
          >
            <Input
              id="venue-capacity"
              type="number"
              inputMode="numeric"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
            />
          </Field>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="accent" disabled={createMut.isPending}>
              {createMut.isPending ? 'Cadastrando…' : 'Cadastrar local'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
