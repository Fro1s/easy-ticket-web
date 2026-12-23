'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { FilterChips } from '@/components/filter-chips';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useProducerControllerResendEmail } from '@/generated/api';
import type { ProducerOrderItem, ProducerOrdersResponse } from '@/generated/api';
import { formatBRLFromCents } from '@/lib/format';
import { PAYMENT_METHOD_PT, tr } from '@/lib/i18n';
import { ConfirmPaymentDialog } from './confirm-payment-dialog';
import { Pager } from './pager';
import { formatDateTime } from './producer-api';

const FILTERS = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'PENDING', label: 'Pendentes' },
  { key: 'PAID', label: 'Pagos' },
  { key: 'EXPIRED', label: 'Expirados' },
  { key: 'CANCELLED', label: 'Cancelados' },
] as const;
export type FilterValue = (typeof FILTERS)[number]['key'];

function paymentText(order: ProducerOrderItem): string {
  if (order.isManualPending) return 'Falta confirmar o pagamento';
  return order.paymentMethod ? tr(PAYMENT_METHOD_PT, order.paymentMethod) : '';
}

function qtyText(qty: number): string {
  return qty === 1 ? '1 ingresso' : `${qty} ingressos`;
}

export function OrdersTab({
  list,
  isLoading,
  isFetching,
  isError,
  onRetry,
  filter,
  onFilterChange,
  onPageChange,
  canManage,
  error,
  cancelling,
  onConfirm,
  onCancel,
}: {
  list: ProducerOrdersResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
  filter: FilterValue;
  onFilterChange: (v: FilterValue) => void;
  onPageChange: (update: (page: number) => number) => void;
  /** A equipe de vendas só consulta: não vê valores nem mexe nos pedidos. */
  canManage: boolean;
  error: string | null;
  cancelling: boolean;
  onConfirm: (orderId: string, reference: string) => Promise<void>;
  onCancel: (orderId: string) => Promise<void>;
}) {
  const [toConfirm, setToConfirm] = useState<ProducerOrderItem | null>(null);
  const [toCancel, setToCancel] = useState<ProducerOrderItem | null>(null);
  const items = list?.items ?? [];

  const actionsFor = (order: ProducerOrderItem) =>
    canManage ? (
      <OrderActions
        order={order}
        onConfirm={() => setToConfirm(order)}
        onCancel={() => setToCancel(order)}
        cancelling={cancelling}
      />
    ) : null;

  return (
    <section className="pt-8">
      <h2 className="text-2xl font-bold">Pedidos</h2>
      <FilterChips
        label="Filtrar pedidos por situação"
        options={FILTERS}
        value={filter}
        onChange={onFilterChange}
        className="mt-4"
      />

      {error && (
        <Alert variant="destructive" className="mt-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="mt-5">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Carregando pedidos">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : isError && !list ? (
          <EmptyState
            title="Não foi possível carregar os pedidos"
            description="Confira sua conexão e tente de novo."
            action={<Button onClick={onRetry}>Tentar de novo</Button>}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={filter === 'TODOS' ? 'Nenhum pedido ainda' : 'Nenhum pedido nesta situação'}
            description={
              filter === 'TODOS'
                ? 'Cada compra feita neste evento aparece aqui.'
                : 'Escolha outra opção acima para ver os demais pedidos.'
            }
          />
        ) : (
          <>
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-0">Pedido</TableHead>
                    <TableHead>Comprador</TableHead>
                    {canManage && <TableHead className="text-right">Valor</TableHead>}
                    <TableHead>Situação</TableHead>
                    {canManage && (
                      <TableHead className="pr-0">
                        <span className="sr-only">Ações</span>
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="pl-0 tabular-nums">
                        <div className="font-medium">{o.shortId}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatDateTime(o.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-72">
                        <div className="truncate font-medium">{o.buyerName ?? o.buyerEmail}</div>
                        {o.buyerName && (
                          <div className="truncate text-sm text-muted-foreground">
                            {o.buyerEmail}
                          </div>
                        )}
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right tabular-nums">
                          <div className="font-semibold">{formatBRLFromCents(o.totalCents)}</div>
                          <div className="text-sm text-muted-foreground">{qtyText(o.qty)}</div>
                        </TableCell>
                      )}
                      <TableCell>
                        <StatusBadge kind="order" status={o.status} />
                        <div className="mt-1 text-sm text-muted-foreground">
                          {canManage ? paymentText(o) : qtyText(o.qty)}
                        </div>
                      </TableCell>
                      {canManage && <TableCell className="pr-0">{actionsFor(o)}</TableCell>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y divide-border border-y border-border lg:hidden">
              {items.map((o) => (
                <li key={o.id} className="py-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold break-words">
                        {o.buyerName ?? o.buyerEmail}
                      </p>
                      {o.buyerName && (
                        <p className="text-[15px] break-words text-muted-foreground">
                          {o.buyerEmail}
                        </p>
                      )}
                    </div>
                    <StatusBadge kind="order" status={o.status} />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div className="text-sm text-muted-foreground tabular-nums">
                      <p>Pedido {o.shortId}</p>
                      <p>{formatDateTime(o.createdAt)}</p>
                      {paymentText(o) && <p>{paymentText(o)}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      {canManage && (
                        <p className="text-lg font-bold tabular-nums">
                          {formatBRLFromCents(o.totalCents)}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground">{qtyText(o.qty)}</p>
                    </div>
                  </div>
                  <div className="mt-4 empty:hidden">{actionsFor(o)}</div>
                </li>
              ))}
            </ul>
          </>
        )}

        {list && (
          <Pager
            page={list.page}
            pageSize={list.pageSize}
            total={list.total}
            busy={isFetching}
            onPrevious={() => onPageChange((p) => Math.max(1, p - 1))}
            onNext={() => onPageChange((p) => p + 1)}
          />
        )}
      </div>

      <ConfirmPaymentDialog
        order={toConfirm}
        open={!!toConfirm}
        onOpenChange={(v) => !v && setToConfirm(null)}
        onConfirm={onConfirm}
      />

      <Dialog open={!!toCancel} onOpenChange={(v) => !v && setToCancel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar este pedido?</DialogTitle>
            <DialogDescription>
              {toCancel
                ? `Pedido ${toCancel.shortId}, de ${toCancel.buyerName ?? toCancel.buyerEmail}. Os ingressos reservados voltam para a venda.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToCancel(null)}>
              Voltar
            </Button>
            <Button
              variant="destructive"
              disabled={cancelling}
              onClick={() => {
                if (toCancel) void onCancel(toCancel.id);
                setToCancel(null);
              }}
            >
              Cancelar pedido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function OrderActions({
  order,
  onConfirm,
  onCancel,
  cancelling,
}: {
  order: ProducerOrderItem;
  onConfirm: () => void;
  onCancel: () => void;
  cancelling: boolean;
}) {
  const resendEmail = useProducerControllerResendEmail();

  if (order.status === 'PENDING') {
    return (
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {order.isManualPending && (
          <Button onClick={onConfirm} size="sm" className="max-sm:flex-1">
            <Check aria-hidden />
            Confirmar pagamento
          </Button>
        )}
        <Button onClick={onCancel} variant="outline" size="sm" disabled={cancelling}>
          Cancelar
        </Button>
      </div>
    );
  }

  if (order.status === 'PAID') {
    return (
      <div className="flex lg:justify-end">
        <Button
          variant="outline"
          size="sm"
          disabled={resendEmail.isPending}
          onClick={() =>
            resendEmail.mutate(
              { id: order.id },
              {
                onSuccess: () => toast.success('E-mail reenviado'),
                onError: () => toast.error('Não foi possível reenviar o e-mail. Tente de novo.'),
              },
            )
          }
        >
          {resendEmail.isPending ? 'Enviando…' : 'Reenviar e-mail'}
        </Button>
      </div>
    );
  }

  return null;
}
