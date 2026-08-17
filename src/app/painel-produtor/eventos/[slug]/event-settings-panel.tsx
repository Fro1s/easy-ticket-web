'use client';

import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useProducerControllerUpdateEvent } from '@/generated/api';
import type { ProducerEventDetail } from '@/generated/api';
import { cn } from '@/lib/utils';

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
    <section className="mb-10 mt-6 border border-border/50 rounded-[6px] bg-card/30 p-4">
      <div className="mb-4">
        <h2 className="font-display text-2xl font-bold">Configurações</h2>
        <p className="text-xs text-ink-dim">
          Ajustes de exibição do evento no site público. Valem imediatamente.
        </p>
      </div>

      <div className="divide-y divide-border/40">
        <SettingToggle
          icon={<EyeOff className="w-4 h-4" />}
          title="Esconder ingressos restantes do público"
          description="A página do evento deixa de mostrar quantos ingressos sobraram — o comprador só vê se o setor está disponível ou esgotado. Você continua vendo os números reais aqui no painel."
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
  icon,
  title,
  description,
  checked,
  eventId,
  field,
  onChanged,
}: {
  icon: React.ReactNode;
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
        Array.isArray(m) ? m.join('; ') : String(m ?? 'Não foi possível salvar'),
      );
    }
  }

  return (
    <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="flex gap-3 min-w-0">
        <div className="mt-0.5 text-ink-dim shrink-0">{icon}</div>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold">{title}</div>
          <p className="text-[13px] text-ink-muted mt-0.5 max-w-prose">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={title}
        disabled={update.isPending}
        onClick={() => toggle(!value)}
        className={cn(
          // o ::after invisível estende o alvo de toque para ~40px sem mexer no visual do switch
          'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
          "after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']",
          value ? 'bg-accent border-accent' : 'bg-card border-border',
          update.isPending && 'opacity-60 cursor-wait',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 h-5 w-5 rounded-full transition-transform',
            value ? 'translate-x-5 bg-accent-foreground' : 'translate-x-0 bg-ink-dim',
          )}
        />
      </button>
    </div>
  );
}
