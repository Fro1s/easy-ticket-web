'use client';
import { cn } from '@/lib/utils';
import { formatBRLFromCents } from '@/lib/format';

export type OfferOption = {
  id: string;
  name: string;
  priceCents: number;
  ticketsPerUnit: number;
  available: number;
};

export type IndividualOffer = {
  name: string;
  priceCents: number;
  available: number;
};

/**
 * O seletor de oferta só se justifica quando há uma escolha a fazer nele.
 *
 * Com combos, sempre — é onde se escolhe entre individual e combo. Sem combos,
 * ele mostraria só o lote avulso: isso é útil quando é o único card da página
 * (um setor), mas com vários setores o card de setor já mostra exatamente essa
 * linha, e repeti-la embaixo é a mesma redundância que este redesenho veio
 * remover.
 */
export function shouldShowOfferPicker(input: {
  sectorCount: number;
  comboCount: number;
}): boolean {
  return input.comboCount > 0 || input.sectorCount <= 1;
}

/**
 * Seletor da oferta que vai ser comprada: o lote individual OU um dos combos.
 *
 * As duas coisas são ofertas paralelas do mesmo setor, com estoque e preço
 * próprios, e só uma é comprada por pedido. Antes os combos apareciam
 * indentados dentro da linha do lote, o que dava a impressão de que o combo
 * pertencia ao lote — e o lote e o combo ficavam destacados ao mesmo tempo,
 * como se o comprador tivesse escolhido dois produtos. Aqui todas as ofertas
 * são irmãs num único radio group, então exatamente uma fica marcada.
 *
 * `selectedComboId = null` significa "individual", ou seja, o lote avulso.
 */
export function OfferPicker({
  individual,
  combos,
  selectedComboId,
  onSelect,
  meta,
  hideRemaining = false,
}: {
  individual: IndividualOffer | null;
  combos: OfferOption[];
  selectedComboId: string | null;
  onSelect: (id: string | null) => void;
  meta?: string;
  hideRemaining?: boolean;
}) {
  /**
   * Parte da legenda que fala de estoque. Com `hideRemaining`, uma oferta
   * comprável não diz nada: ela estar listada e clicável já é o sinal de que dá
   * para comprar, e escrever "Disponível" só ocupa espaço. Esgotado continua
   * aparecendo — esconder o volume não é esconder o bloqueio, senão o comprador
   * clica numa oferta que não existe mais.
   */
  const stockLabel = (available: number): string | null => {
    if (available <= 0) return 'ESGOTADO';
    if (hideRemaining) return null;
    return `${available.toLocaleString('pt-BR')} disponíveis`;
  };

  const hint = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');

  return (
    <div className="bg-card border border-border rounded-[20px] p-6 md:p-7 mb-6">
      <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between mb-5 sm:gap-3">
        <h3 className="font-display text-[22px] font-bold tracking-[-0.4px]">
          Escolha seu ingresso
        </h3>
        {meta && (
          <span className="text-xs text-ink-muted font-mono">{meta}</span>
        )}
      </div>

      {combos.length > 0 && (
        <p className="text-[13px] text-ink-muted -mt-2 mb-5">
          Combos levam vários ingressos numa única compra, com preço menor por
          pessoa — 1 combo por pedido. Você informa o nome de cada participante
          no pagamento.
        </p>
      )}

      <div
        role="radiogroup"
        aria-label="Opções de ingresso"
        className="flex flex-col gap-2"
      >
        {individual && (
          <OfferRow
            label={individual.name}
            // Sem "1 ingresso": além de não informar nada (todo lote não-combo
            // rende um), colado no estoque virava "só tem 1 ingresso". Quem
            // marca a diferença é o badge de ingressos dos combos.
            hint={stockLabel(individual.available)}
            priceCents={individual.priceCents}
            checked={selectedComboId === null}
            disabled={individual.available <= 0}
            onSelect={() => onSelect(null)}
          />
        )}

        {combos.map((combo) => (
          <OfferRow
            key={combo.id}
            label={combo.name}
            badge={`${combo.ticketsPerUnit} ingressos`}
            hint={hint(
              `${formatBRLFromCents(
                Math.round(combo.priceCents / combo.ticketsPerUnit),
              )} por ingresso`,
              stockLabel(combo.available),
            )}
            priceCents={combo.priceCents}
            checked={selectedComboId === combo.id}
            disabled={combo.available <= 0}
            onSelect={() => onSelect(combo.id)}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Uma opção do grupo. O `input[type=radio]` é real (só visualmente oculto) para
 * herdar de graça o comportamento nativo: navegação por setas, um marcado por
 * grupo e leitura correta por leitor de tela.
 */
function OfferRow({
  label,
  badge,
  hint,
  priceCents,
  checked,
  disabled = false,
  onSelect,
}: {
  label: string;
  badge?: string;
  /** Nulo/vazio quando não há nada a dizer — a linha some em vez de vir vazia. */
  hint: string | null;
  priceCents: number;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-2.5 sm:gap-3.5 px-3 sm:px-4 py-3.5 rounded-xl border transition-colors',
        checked
          ? 'border-accent bg-accent/[0.08]'
          : 'border-border bg-transparent hover:border-foreground',
        disabled
          ? 'opacity-40 cursor-not-allowed hover:border-border'
          : 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name="ticket-offer"
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
      />
      <div className="flex-1 min-w-0">
        {/* `truncate` precisa estar no span do texto, não no container flex. */}
        <div className="text-[15px] font-semibold flex items-center gap-2 min-w-0">
          <span className="truncate min-w-0">{label}</span>
          {badge && (
            <span className="shrink-0 text-[10px] font-mono uppercase tracking-[1.5px] bg-accent/15 text-accent px-1.5 py-0.5 rounded-[3px]">
              {badge}
            </span>
          )}
        </div>
        {hint && (
          <div className="text-[11px] text-ink-muted font-mono mt-0.5">{hint}</div>
        )}
      </div>
      <div className="font-display text-[18px] sm:text-[20px] font-bold tracking-[-0.4px] tabular-nums shrink-0">
        {formatBRLFromCents(priceCents)}
      </div>
      <div
        className={cn(
          'w-5 h-5 rounded-full border-2 grid place-items-center shrink-0',
          checked ? 'border-accent' : 'border-border',
        )}
      >
        {checked ? <div className="w-2 h-2 rounded-full bg-accent" /> : null}
      </div>
    </label>
  );
}
