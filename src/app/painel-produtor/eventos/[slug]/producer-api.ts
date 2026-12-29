import { customInstance } from '@/lib/api';

export type BatchResponse = {
  id: string;
  sectorId: string;
  name: string;
  priceCents: number;
  capacity: number;
  sold: number;
  reserved: number;
  sortOrder: number;
  producerOnly: boolean;
  isActive: boolean;
  ticketsPerUnit: number;
  startsAt: string | null;
  endsAt: string | null;
};

export type BatchListResponse = { items: BatchResponse[] };

export type BatchPayload = {
  name: string;
  priceCents: number;
  capacity: number;
  sortOrder: number;
  producerOnly?: boolean;
  ticketsPerUnit?: number;
  startsAt?: string | null;
  endsAt?: string | null;
};

export type CancelOrderResponse = {
  orderId: string;
  status: string;
  releasedQty: number;
};

export async function listBatches(eventId: string, sectorId: string) {
  return customInstance<{ data: BatchListResponse }>(
    `/api/v1/producer/events/${eventId}/sectors/${sectorId}/batches`,
  );
}

export async function createBatch(eventId: string, sectorId: string, data: BatchPayload) {
  return customInstance<{ data: BatchResponse }>(
    `/api/v1/producer/events/${eventId}/sectors/${sectorId}/batches`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  );
}

export async function updateBatch(
  eventId: string,
  sectorId: string,
  batchId: string,
  data: Partial<BatchPayload>,
) {
  return customInstance<{ data: BatchResponse }>(
    `/api/v1/producer/events/${eventId}/sectors/${sectorId}/batches/${batchId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  );
}

export async function removeBatch(eventId: string, sectorId: string, batchId: string) {
  return customInstance<void>(
    `/api/v1/producer/events/${eventId}/sectors/${sectorId}/batches/${batchId}`,
    { method: 'DELETE' },
  );
}

export async function cancelOrder(orderId: string) {
  return customInstance<{ data: CancelOrderResponse }>(
    `/api/v1/producer/orders/${orderId}/cancel`,
    { method: 'POST' },
  );
}

export function extractErr(e: unknown): string {
  const m = (e as { response?: { data?: { message?: unknown } } })?.response
    ?.data?.message;
  return Array.isArray(m) ? m.join('; ') : String(m ?? 'Não foi possível concluir. Tente de novo.');
}

/** "14/08/26, 20:30" */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
