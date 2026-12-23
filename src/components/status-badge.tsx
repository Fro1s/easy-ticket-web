import { Badge } from '@/components/ui/badge';
import { EVENT_STATUS_PT, ORDER_STATUS_PT, TICKET_STATUS_PT, tr } from '@/lib/i18n';

type Tone = 'success' | 'warning' | 'destructive' | 'secondary';

const MAPS = {
  event: EVENT_STATUS_PT,
  order: ORDER_STATUS_PT,
  ticket: TICKET_STATUS_PT,
} as const;

const TONES: Record<string, Tone> = {
  PUBLISHED: 'success',
  PAID: 'success',
  VALID: 'success',
  PENDING: 'warning',
  SOLD_OUT: 'warning',
  CANCELLED: 'destructive',
};

/** Situação de evento, pedido ou ingresso, com a mesma cor em todas as telas. */
export function StatusBadge({ kind, status }: { kind: keyof typeof MAPS; status: string }) {
  return <Badge variant={TONES[status] ?? 'secondary'}>{tr(MAPS[kind], status)}</Badge>;
}
