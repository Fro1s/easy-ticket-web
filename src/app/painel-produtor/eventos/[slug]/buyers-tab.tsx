'use client';

import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { StatusBadge } from '@/components/status-badge';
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
import type { AttendeeSearchItem, AttendeeSearchResponse } from '@/generated/api';
import { formatTime } from '@/lib/format';
import { ticketLabel } from '@/lib/sector-label';
import { Pager } from './pager';

const nameOf = (a: AttendeeSearchItem) => a.holderName ?? a.buyerName ?? a.buyerEmail;

/** Busca por pessoa ou código, com validação manual quando o QR Code não lê. */
export function BuyersTab({
  data,
  isFetching,
  isError,
  onRetry,
  query,
  onQueryChange,
  onPageChange,
  validating,
  onValidate,
}: {
  data: AttendeeSearchResponse | undefined;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  onPageChange: (update: (page: number) => number) => void;
  validating: boolean;
  onValidate: (ticketId: string) => void;
}) {
  const [toValidate, setToValidate] = useState<AttendeeSearchItem | null>(null);
  const attendees = data?.items ?? [];

  return (
    <section className="pt-8">
      <h2 className="text-2xl font-bold">Compradores</h2>
      <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
        Encontre o ingresso de alguém. Se o QR Code não ler na entrada, valide por aqui.
      </p>

      <Field label="Nome, e-mail ou código do ingresso" htmlFor="buyer-search" className="mt-5 max-w-xl">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="buyer-search"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Ex.: Maria ou ET-ABC123XYZ"
            className="pl-11"
          />
        </div>
      </Field>

      <p role="status" className="mt-3 h-5 text-sm text-muted-foreground">
        {isFetching ? 'Buscando…' : ''}
      </p>

      {!isFetching && isError && !data ? (
        <EmptyState
          title="Não foi possível buscar"
          description="Confira sua conexão e tente de novo."
          action={<Button onClick={onRetry}>Tentar de novo</Button>}
        />
      ) : !isFetching && attendees.length === 0 ? (
        query.trim().length >= 2 ? (
          <EmptyState
            title="Nenhum ingresso encontrado"
            description="Confira a escrita ou tente o e-mail usado na compra."
          />
        ) : (
          <EmptyState
            title="Nenhum ingresso emitido ainda"
            description="Os ingressos aparecem aqui depois do pagamento."
          />
        )
      ) : null}

      {attendees.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {attendees.map((a) => (
            <li
              key={a.ticketId}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 py-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_8rem_10rem] md:items-center"
            >
              <div className="min-w-0">
                <p className="text-base font-semibold break-words">{nameOf(a)}</p>
                <p className="text-[15px] break-words text-muted-foreground">
                  {a.holderEmail ?? a.buyerEmail}
                </p>
              </div>
              <div className="text-[15px] max-md:order-3 max-md:col-span-2">
                <p>{ticketLabel(a.batchName, a.sectorName)}</p>
                <p className="text-muted-foreground tabular-nums">{a.shortCode}</p>
              </div>
              <div className="max-md:text-right">
                <StatusBadge kind="ticket" status={a.status} />
                {a.status === 'USED' && a.usedAt && (
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    Entrou às {formatTime(a.usedAt)}
                  </p>
                )}
              </div>
              {a.status === 'VALID' && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={validating}
                  onClick={() => setToValidate(a)}
                  className="max-md:order-4 max-md:col-span-2 md:justify-self-end"
                >
                  <Check aria-hidden />
                  Validar entrada
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {data && (
        <Pager
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          busy={isFetching}
          onPrevious={() => onPageChange((p) => Math.max(1, p - 1))}
          onNext={() => onPageChange((p) => p + 1)}
        />
      )}

      <Dialog open={!!toValidate} onOpenChange={(open) => !open && setToValidate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Validar a entrada desta pessoa?</DialogTitle>
            <DialogDescription>
              O ingresso fica marcado como usado e não serve para entrar de novo.
            </DialogDescription>
          </DialogHeader>
          {toValidate && (
            <div className="rounded-lg bg-muted px-4 py-3">
              <p className="text-xl font-bold break-words">{nameOf(toValidate)}</p>
              <p className="mt-1 text-[15px]">{toValidate.sectorName}</p>
              <p className="text-[15px] text-muted-foreground tabular-nums">
                {toValidate.shortCode}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToValidate(null)}>
              Voltar
            </Button>
            <Button
              variant="accent"
              disabled={validating}
              onClick={() => {
                if (toValidate) onValidate(toValidate.ticketId);
                setToValidate(null);
              }}
            >
              Validar entrada
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
