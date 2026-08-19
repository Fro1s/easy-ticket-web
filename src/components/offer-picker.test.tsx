/// <reference types="vitest/globals" />
import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  OfferPicker,
  shouldShowOfferPicker,
  type OfferOption,
  type IndividualOffer,
} from './offer-picker';

describe('shouldShowOfferPicker', () => {
  it('mostra quando há combos, com qualquer número de setores', () => {
    expect(shouldShowOfferPicker({ sectorCount: 1, comboCount: 2 })).toBe(true);
    expect(shouldShowOfferPicker({ sectorCount: 3, comboCount: 2 })).toBe(true);
  });

  it('mostra sem combos quando há um setor só — é o único seletor da página', () => {
    expect(shouldShowOfferPicker({ sectorCount: 1, comboCount: 0 })).toBe(true);
  });

  it('esconde sem combos quando há vários setores — o card de setor já mostra a linha', () => {
    expect(shouldShowOfferPicker({ sectorCount: 2, comboCount: 0 })).toBe(false);
    expect(shouldShowOfferPicker({ sectorCount: 5, comboCount: 0 })).toBe(false);
  });
});

const COMBOS: OfferOption[] = [
  { id: 'dupla', name: 'Combo Dupla', priceCents: 9000, ticketsPerUnit: 2, available: 40 },
  { id: 'mesa4', name: 'Combo Mesa 4', priceCents: 16000, ticketsPerUnit: 4, available: 20 },
];

const INDIVIDUAL: IndividualOffer = {
  name: '1º Lote · Individual',
  priceCents: 5000,
  available: 100,
};

function Harness({
  combos = COMBOS,
  individual = INDIVIDUAL,
  initial = null,
  onSelect,
}: {
  combos?: OfferOption[];
  individual?: IndividualOffer | null;
  initial?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const [sel, setSel] = React.useState<string | null>(initial);
  return (
    <OfferPicker
      combos={combos}
      individual={individual}
      selectedComboId={sel}
      onSelect={(id) => {
        setSel(id);
        onSelect?.(id);
      }}
    />
  );
}

describe('OfferPicker', () => {
  it('lista o individual e os combos como opções irmãs do mesmo grupo', () => {
    render(<Harness />);
    // Um único radiogroup: é isso que impede o lote e o combo de ficarem
    // destacados ao mesmo tempo, como acontecia quando o combo era aninhado.
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('começa no individual quando nenhum combo está selecionado', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: /individual/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /combo dupla/i })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /combo mesa 4/i })).not.toBeChecked();
  });

  it('selecionar um combo marca só ele e desmarca o individual', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('radio', { name: /combo dupla/i }));

    expect(screen.getByRole('radio', { name: /combo dupla/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /individual/i })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /combo mesa 4/i })).not.toBeChecked();
  });

  it('voltar para o individual emite null', () => {
    const onSelect = vi.fn();
    render(<Harness initial="dupla" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('radio', { name: /individual/i }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('mostra o preço total e o preço por ingresso de cada combo', () => {
    render(<Harness />);
    expect(screen.getByText('R$ 160,00')).toBeInTheDocument();
    // 16000 / 4 = 4000 por ingresso — é o número que justifica o combo.
    expect(screen.getByText(/R\$ 40,00 por ingresso/)).toBeInTheDocument();
    expect(screen.getByText(/R\$ 45,00 por ingresso/)).toBeInTheDocument();
  });

  it('mostra quantos ingressos cada combo rende', () => {
    render(<Harness />);
    expect(screen.getByText(/2 ingressos/i)).toBeInTheDocument();
    expect(screen.getByText(/4 ingressos/i)).toBeInTheDocument();
  });

  it('oferta sem estoque fica desabilitada e marcada como esgotada', () => {
    render(<Harness combos={[{ ...COMBOS[0], available: 0 }]} />);
    expect(screen.getByRole('radio', { name: /combo dupla/i })).toBeDisabled();
    expect(screen.getByText(/esgotado/i)).toBeInTheDocument();
  });

  it('individual esgotado não impede escolher um combo', () => {
    render(<Harness individual={{ ...INDIVIDUAL, available: 0 }} />);
    expect(screen.getByRole('radio', { name: /individual/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /combo dupla/i })).toBeEnabled();
  });

  describe('hideRemaining', () => {
    const comHide = (combos = COMBOS, individual = INDIVIDUAL) =>
      render(
        <OfferPicker
          combos={combos}
          individual={individual}
          selectedComboId={null}
          onSelect={() => {}}
          hideRemaining
        />,
      );

    it('não mostra a contagem de estoque', () => {
      comHide();
      expect(screen.queryByText(/40 dispon/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/20 dispon/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/100 dispon/i)).not.toBeInTheDocument();
    });

    it('não escreve "Disponível" — a oferta estar na lista já diz isso', () => {
      comHide();
      expect(screen.queryByText(/dispon[íi]vel/i)).not.toBeInTheDocument();
    });

    it('mantém o preço por ingresso dos combos', () => {
      comHide();
      expect(screen.getByText(/R\$ 40,00 por ingresso/)).toBeInTheDocument();
    });

    it('continua avisando ESGOTADO — esconder o volume não é esconder o bloqueio', () => {
      comHide([{ ...COMBOS[0], available: 0 }]);
      expect(screen.getByText(/esgotado/i)).toBeInTheDocument();
    });
  });

  it('sem combos, continua sendo o seletor do lote individual', () => {
    render(<Harness combos={[]} />);
    expect(screen.getByRole('radio', { name: /individual/i })).toBeChecked();
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    // A explicação de combo não aparece quando não há combo nenhum.
    expect(screen.queryByText(/1 combo por pedido/i)).not.toBeInTheDocument();
  });
});
