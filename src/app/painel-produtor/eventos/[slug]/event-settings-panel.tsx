'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { useProducerControllerUpdateEvent } from '@/generated/api';
import type { ProducerEventDetail } from '@/generated/api';

/**
 * Aba "Configurações" do evento: preferências que o produtor pode virar a
 * qualquer momento, inclusive com o evento publicado. Cada opção salva sozinha
 * (sem botão "Salvar" global) — são flags independentes, e o produtor costuma
 * mexer em uma só.
 */
export function EventSettingsPanel({
  event,
  onChanged,
}: {
  event: ProducerEventDetail;
  onChanged: () => void;
}) {
  return (
    <section className="pt-8">
      <h2 className="text-2xl font-bold">Configurações</h2>
      <p className="mt-2 text-base text-muted-foreground">
        O que você mudar aqui vale na hora, sem precisar salvar.
      </p>

      <div className="mt-6 max-w-3xl divide-y divide-border border-y border-border">
        <SettingToggle
          title="Esconder quantos ingressos restam"
          description="O público vê só se o setor está disponível ou esgotado. Você continua vendo os números aqui no painel."
          checked={event.hideRemainingTickets ?? false}
          eventId={event.id}
          field="hideRemainingTickets"
          onChanged={onChanged}
        />
      </div>
    </section>
  );
}

function SettingToggle({
  title,
  description,
  checked,
  eventId,
  field,
  onChanged,
}: {
  title: string;
  description: string;
  checked: boolean;
  eventId: string;
  field: 'hideRemainingTickets';
  onChanged: () => void;
}) {
  const update = useProducerControllerUpdateEvent();
  // Estado otimista: sem ele o switch só se mexeria depois do refetch do
  // detalhe, o que parece travado num clique de toggle.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const value = optimistic ?? checked;

  async function toggle(next: boolean) {
    if (update.isPending) return;
    setOptimistic(next);
    try {
      await update.mutateAsync({ id: eventId, data: { [field]: next } });
      toast.success(next ? 'Configuração ativada' : 'Configuração desativada');
      onChanged();
    } catch (err) {
      setOptimistic(null);
      const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data
        ?.message;
      toast.error(
        Array.isArray(m) ? m.join('; ') : String(m ?? 'Não foi possível salvar. Tente de novo.'),
      );
    }
  }

  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 py-5">
      <span className="min-w-0">
        <span className="block text-base font-semibold">{title}</span>
        <span className="mt-1 block max-w-[60ch] text-[15px] text-muted-foreground">
          {description}
        </span>
      </span>
      <Switch
        checked={value}
        disabled={update.isPending}
        onCheckedChange={toggle}
        aria-label={title}
        className="mt-0.5"
      />
    </label>
  );
}
