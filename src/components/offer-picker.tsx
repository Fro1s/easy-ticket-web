'use client';
import { Badge } from '@/components/ui/badge';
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
  hideRemaining = false,
}: {
  individual: IndividualOffer | null;
  combos: OfferOption[];
  selectedComboId: string | null;
  onSelect: (id: string | null) => void;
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
    if (available <= 0) return 'Esgotado';
    if (hideRemaining) return null;
    return `${available.toLocaleString('pt-BR')} disponíveis`;
  };

  const hint = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ');

  return (
    <section>
      <h2 className="text-2xl font-bold">Escolha seu ingresso</h2>
      {combos.length > 0 && (
        <p className="mt-2 max-w-[60ch] text-[15px] text-muted-foreground">
          O combo reúne vários ingressos em uma compra só. É permitido 1 combo
          por pedido, e você informa o nome de cada pessoa antes de pagar.
        </p>
      )}

      <div
        role="radiogroup"
        aria-label="Opções de ingresso"
        className="mt-5 flex flex-col gap-3"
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
    </section>
  );
}

/**
 * Uma opção do grupo. O `input[type=radio]` é real (só visualmente oculto) para
 * herdar de graça o comportamento nativo: navegação por setas, um marcado por
 * grupo e leitura correta por leitor de tela.
 */
export function OfferRow({
  name = 'ticket-offer',
  label,
  badge,
  hint,
  priceCents,
  checked,
  disabled = false,
  onSelect,
}: {
  name?: string;
  label: string;
  badge?: string;
  /** Nulo/vazio quando não há nada a dizer: a linha some em vez de vir vazia. */
  hint: string | null;
  /** Nulo quando não há lote à venda e, portanto, não há preço. */
  priceCents: number | null;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-4 transition-colors sm:gap-4',
        'has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2',
        checked && !disabled
          ? 'border-foreground bg-accent-soft ring-1 ring-foreground'
          : 'border-border-strong',
        disabled
          ? 'cursor-not-allowed border-border bg-muted text-muted-foreground'
          : 'cursor-pointer hover:border-foreground',
      )}
    >
      <input
        type="radio"
        name={name}
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
      />
      <span
        aria-hidden
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-full border',
          checked && !disabled ? 'border-foreground bg-foreground' : 'border-border-strong',
        )}
      >
        {checked && !disabled ? <span className="size-2 rounded-full bg-accent dark:bg-background" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[17px] font-semibold break-words">{label}</span>
          {badge && <Badge variant="secondary">{badge}</Badge>}
        </span>
        {hint && <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>}
      </span>
      {priceCents !== null && (
        <span className="shrink-0 text-lg font-bold tabular-nums">
          {formatBRLFromCents(priceCents)}
        </span>
      )}
    </label>
  );
}
