'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AttendeesForm,
  attendeesAllValid,
  type AttendeesValue,
} from '@/components/attendees-form';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useProducerControllerSell } from '@/generated/api';
import type { ProducerEventDetail, SellByEmailResponse } from '@/generated/api';
import { formatBRL, formatBRLFromCents } from '@/lib/format';
import { listBatches, type BatchResponse } from './producer-api';

const batchLabel = (b: BatchResponse) =>
  `${b.name}, ${formatBRLFromCents(b.priceCents)}${b.producerOnly ? ' (venda interna)' : ''}`;

export function SellByEmailDialog({
  event,
  open,
  onOpenChange,
  onSold,
}: {
  event: ProducerEventDetail;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSold: () => void;
}) {
  const sell = useProducerControllerSell();
  const sectors = event.sectors ?? [];
  const firstSectorId = sectors[0]?.id ?? '';
  const [email, setEmail] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [sectorId, setSectorId] = useState(firstSectorId);
  const [batchId, setBatchId] = useState('');
  const [qty, setQty] = useState(1);
  const [markPaid, setMarkPaid] = useState(true);
  const [attendees, setAttendees] = useState<AttendeesValue>([]);
  const [result, setResult] = useState<SellByEmailResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const sector = sectors.find((s) => s.id === sectorId);
  const batches = useQuery({
    queryKey: ['producer-batches-sell', event.id, sectorId],
    queryFn: () => listBatches(event.id, sectorId),
    enabled: !!event.id && !!sectorId,
  });
  const batchItems = (batches.data?.data.items ?? []).filter(
    (b) => b.priceCents > 0,
  );
  const selectedBatch = batchItems.find((b) => b.id === batchId) ?? batchItems[0];
  const ticketsPerUnit = selectedBatch?.ticketsPerUnit ?? 1;
  const expectedAttendees = ticketsPerUnit > 1 ? qty * ticketsPerUnit : 0;
  const attendeesValid =
    expectedAttendees === 0 || attendeesAllValid(attendees, expectedAttendees);
  const total = selectedBatch ? (selectedBatch.priceCents * qty) / 100 : 0;
  const remaining = selectedBatch
    ? selectedBatch.capacity - selectedBatch.sold - selectedBatch.reserved
    : sector
      ? sector.capacity - sector.sold - sector.reserved
      : 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!email.trim() || !sectorId || !selectedBatch || qty < 1) {
      setErr('Preencha e-mail, setor, lote e quantidade.');
      return;
    }
    try {
      const res = await sell.mutateAsync({
        id: event.id,
        data: {
          email: email.trim().toLowerCase(),
          sectorId,
          batchId: selectedBatch?.id,
          qty,
          buyerName: buyerName.trim() || undefined,
          markPaid,
          attendees:
            expectedAttendees > 0
              ? attendees.map((a) => ({
                  name: a.name.trim(),
                  email: a.email.trim() || null,
                }))
              : undefined,
        },
      });
      setResult(res.data);
      onSold();
    } catch (e) {
      const m = (e as { response?: { data?: { message?: unknown } } })?.response
        ?.data?.message;
      setErr(Array.isArray(m) ? m.join('; ') : String(m ?? 'Não foi possível concluir a venda. Tente de novo.'));
    }
  }

  function reset() {
    setResult(null);
    setEmail('');
    setBuyerName('');
    setBatchId('');
    setQty(1);
    setAttendees([]);
    setErr(null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        {result ? (
          <SaleResult result={result} onSellAnother={reset} onClose={() => onOpenChange(false)} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Vender por e-mail</DialogTitle>
              <DialogDescription>
                O ingresso com QR Code vai para o e-mail do comprador. Ele não precisa ter conta.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onSubmit} className="grid gap-5" noValidate>
              <Field label="E-mail do comprador" htmlFor="sell-email">
                <Input
                  id="sell-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="comprador@exemplo.com"
                  required
                />
              </Field>
              <Field label="Nome do comprador (opcional)" htmlFor="sell-name">
                <Input
                  id="sell-name"
                  autoComplete="off"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Maria Silva"
                />
              </Field>
              {sectors.length > 1 && (
                <Field label="Setor" htmlFor="sell-sector">
                  <Select
                    value={sectorId}
                    onValueChange={(v) => {
                      if (!v) return;
                      setSectorId(v);
                      setBatchId('');
                    }}
                    items={sectors.map((s) => ({ value: s.id, label: s.name }))}
                  >
                    <SelectTrigger id="sell-sector">
                      <SelectValue placeholder="Escolha o setor" />
                    </SelectTrigger>
                    <SelectContent>
                      {sectors.map((s) => (
                        <SelectItem key={s.id} value={s.id} label={s.name}>
                          <span className="flex items-center gap-2">
                            <span
                              className="inline-block size-2.5 rounded-full"
                              style={{ backgroundColor: s.colorHex }}
                            />
                            {s.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,1fr)_6.5rem] sm:gap-3">
                <Field label="Lote" htmlFor="sell-batch">
                  <Select
                    value={selectedBatch?.id ?? ''}
                    onValueChange={(v) => v && setBatchId(v)}
                    items={batchItems.map((b) => ({ value: b.id, label: batchLabel(b) }))}
                  >
                    <SelectTrigger id="sell-batch">
                      <SelectValue placeholder="Escolha o lote" />
                    </SelectTrigger>
                    <SelectContent>
                      {batchItems.map((b) => (
                        <SelectItem key={b.id} value={b.id} label={batchLabel(b)}>
                          <span className="whitespace-normal">{batchLabel(b)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Quantidade" htmlFor="sell-qty">
                  <Input
                    id="sell-qty"
                    type="number"
                    min={1}
                    max={Math.min(6, Math.max(1, remaining))}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="sm:h-12"
                  />
                </Field>
              </div>

              {expectedAttendees > 0 && (
                <div className="border-t border-border pt-5">
                  <p className="text-base font-semibold">Quem vai usar os ingressos</p>
                  <p className="mt-1 mb-4 text-sm text-muted-foreground">
                    Este combo tem {expectedAttendees} ingressos. Diga o nome de cada pessoa.
                  </p>
                  {/* Só a lista rola (o título fica fixo): num combo 10x são 20
                      portadores, e sem teto de altura o form empurra o rodapé do
                      dialog para fora do alcance no celular. */}
                  <div className="max-h-[38dvh] overflow-y-auto overscroll-contain pr-1 sm:max-h-none sm:overflow-visible sm:pr-0">
                    <AttendeesForm
                      expectedCount={expectedAttendees}
                      value={attendees}
                      onChange={setAttendees}
                      defaultFirst={
                        buyerName.trim() && email.trim()
                          ? { name: buyerName.trim(), email: email.trim() }
                          : undefined
                      }
                    />
                  </div>
                </div>
              )}

              <label className="flex min-h-11 cursor-pointer items-start gap-3">
                <Switch checked={markPaid} onCheckedChange={setMarkPaid} className="mt-0.5" />
                <span>
                  <span className="block text-[15px] font-medium">Já recebi o pagamento</span>
                  <span className="block text-sm text-muted-foreground">
                    {markPaid
                      ? 'O ingresso é emitido na hora.'
                      : 'O pedido fica pendente até você confirmar o pagamento.'}
                  </span>
                </span>
              </label>

              <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
                <span className="text-[15px] text-muted-foreground">
                  {remaining === 1 ? '1 disponível' : `${remaining} disponíveis`}
                </span>
                <span className="text-[15px]">
                  Total{' '}
                  <strong className="text-xl font-bold tabular-nums">{formatBRL(total)}</strong>
                </span>
              </div>

              {err && (
                <Alert variant="destructive">
                  <AlertDescription>{err}</AlertDescription>
                </Alert>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={sell.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  disabled={sell.isPending || !attendeesValid}
                >
                  {sell.isPending ? 'Enviando…' : markPaid ? 'Vender e enviar' : 'Criar pedido'}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SaleResult({
  result,
  onSellAnother,
  onClose,
}: {
  result: SellByEmailResponse;
  onSellAnother: () => void;
  onClose: () => void;
}) {
  const paid = result.status === 'PAID';
  const count = result.ticketIds.length;

  async function copyPix() {
    if (!result.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(result.pixCopyPaste);
      toast.success('Código Pix copiado');
    } catch {
      toast.error('Não foi possível copiar. Mostre o QR Code ao comprador.');
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{paid ? 'Venda concluída' : 'Pedido criado'}</DialogTitle>
        <DialogDescription>
          {count > 0
            ? count === 1
              ? '1 ingresso emitido.'
              : `${count} ingressos emitidos.`
            : 'Falta confirmar o pagamento.'}
          {result.emailSent ? ' E-mail enviado ao comprador.' : ''}
        </DialogDescription>
      </DialogHeader>

      {result.pixCopyPaste && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border p-5 text-center">
          <p className="text-base font-semibold">Mostre este QR Code Pix para o comprador</p>
          <div className="rounded-lg bg-white p-4">
            <QRCodeSVG
              value={result.pixCopyPaste}
              size={200}
              level="M"
              marginSize={0}
              bgColor="#FFFFFF"
              fgColor="#000000"
            />
          </div>
          {result.totalCents != null && (
            <p className="text-2xl font-bold tabular-nums">
              {formatBRLFromCents(result.totalCents)}
            </p>
          )}
          <Button type="button" variant="outline" onClick={copyPix}>
            <Copy aria-hidden />
            Copiar código Pix
          </Button>
          <p className="text-[15px] text-muted-foreground">
            Quando o dinheiro cair, confirme o pagamento na aba Pedidos. O ingresso vai para o
            e-mail do comprador.
          </p>
        </div>
      )}

      {result.ghostUserCreated && (
        <Alert>
          <AlertTitle>O comprador ainda não tinha conta</AlertTitle>
          <AlertDescription>
            Criamos uma para ele. Para ativar, basta abrir o link de ativação.
          </AlertDescription>
        </Alert>
      )}
      {result.claimUrl && (
        <div>
          <p className="text-[15px] font-medium">Link de ativação, caso o e-mail não chegue</p>
          <p className="mt-1.5 rounded-lg bg-muted p-3 text-sm break-all">{result.claimUrl}</p>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onSellAnother}>
          Vender outro
        </Button>
        <Button variant="accent" onClick={onClose}>
          Fechar
        </Button>
      </DialogFooter>
    </>
  );
}
