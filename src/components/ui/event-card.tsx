import Link from 'next/link';
import { formatBRLFromCents, formatEventDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { posterStyle } from '@/lib/poster';
import { Skeleton } from './skeleton';

export interface EventCardData {
  slug: string;
  title: string;
  category: string;
  startsAt: string;
  posterUrl: string;
  priceFromCents: number;
  venue: { name: string; city: string };
}

/**
 * Cartaz em pé (a arte dos produtores é vertical) e informação ao lado, nunca
 * por cima dela. No celular vira linha, para caberem mais eventos na tela.
 */
export function EventCard({ event, className }: { event: EventCardData; className?: string }) {
  return (
    <Link href={`/eventos/${event.slug}`} className={cn(
        'group grid grid-cols-[7rem_minmax(0,1fr)] gap-4 rounded-lg sm:flex sm:flex-col',
        className,
      )}>
      <div
        className="aspect-[3/4] rounded-lg border border-foreground/10"
        style={posterStyle(event.posterUrl)}
      />
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-success">
          {formatEventDate(event.startsAt)}, às {formatTime(event.startsAt)}
        </p>
        <h3 className="mt-1 line-clamp-2 text-xl leading-snug font-bold decoration-2 underline-offset-4 group-hover:underline">
          {event.title}
        </h3>
        <p className="mt-1 truncate text-[15px] text-muted-foreground">
          {event.venue.name}, {event.venue.city}
        </p>
        <p className="mt-2 text-[15px]">
          {event.priceFromCents > 0 ? (
            <>
              A partir de <strong>{formatBRLFromCents(event.priceFromCents)}</strong>
            </>
          ) : (
            <strong>Grátis</strong>
          )}
        </p>
      </div>
    </Link>
  );
}

export const EVENT_GRID = 'grid gap-x-6 gap-y-6 sm:grid-cols-3 sm:gap-y-10 lg:grid-cols-4';

export function EventGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={EVENT_GRID} aria-busy="true" aria-label="Carregando eventos">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 sm:flex sm:flex-col">
          <Skeleton className="aspect-[3/4] rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-5 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
