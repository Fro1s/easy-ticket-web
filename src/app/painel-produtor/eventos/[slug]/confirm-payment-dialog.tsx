'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { ProducerOrderItem } from '@/generated/api';
import { formatBRLFromCents } from '@/lib/format';

export function ConfirmPaymentDialog({
  order,
  open,
  onOpenChange,
  onConfirm,
}: {
  order: ProducerOrderItem | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (orderId: string, reference: string) => Promise<void>;
}) {
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!order) return;
    setBusy(true);
    try {
      await onConfirm(order.id, reference.trim());
      setReference('');
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar pagamento</DialogTitle>
          <DialogDescription>
            Confira se o dinheiro já caiu na sua conta. Depois de confirmar, os ingressos são
            emitidos.
          </DialogDescription>
        </DialogHeader>
        {order && (
          <div className="rounded-lg bg-muted px-4 py-3">
            <p className="text-2xl font-bold tabular-nums">
              {formatBRLFromCents(order.totalCents)}
            </p>
            <p className="mt-1 text-[15px] break-words">{order.buyerName ?? order.buyerEmail}</p>
            <p className="text-[15px] text-muted-foreground">Pedido {order.shortId}</p>
          </div>
        )}
        <Field
          label="Anotação (opcional)"
          hint="Fica guardada no histórico do pedido."
          htmlFor="payment-reference"
        >
          <Input
            id="payment-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Ex.: Pix recebido às 14h32"
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Voltar
          </Button>
          <Button variant="accent" onClick={submit} disabled={busy}>
            <Check aria-hidden />
            {busy ? 'Confirmando…' : 'Confirmar pagamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
