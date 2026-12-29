'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { EventSearch } from '@/components/event-search';
import { FilterChips } from '@/components/filter-chips';
import { PageHeader } from '@/components/page-header';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EVENT_GRID, EventCard, EventGridSkeleton } from '@/components/ui/event-card';
import { useEventsControllerList, EventsControllerListWhen } from '@/generated/api';
import { CATEGORIES, type CategoryKey } from '@/lib/categories';

const WHEN = [
  { key: 'proximos', label: 'Próximos' },
  { key: 'anteriores', label: 'Já aconteceram' },
] as const;

export default function EventosPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container py-10 sm:py-14">
        <PageHeader title="Eventos" />
        <React.Suspense fallback={<EventGridSkeleton />}>
          <EventosBrowser />
        </React.Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

function EventosBrowser() {
  const router = useRouter();
  const params = useSearchParams();

  const urlCategory = (params.get('cat') ?? 'TODOS') as CategoryKey;
  const urlCity = params.get('cidade') ?? '';
  const urlQuery = params.get('q') ?? '';
  const urlWhen = params.get('quando') === 'anteriores' ? 'anteriores' : 'proximos';

  function updateParams(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString());
    Object.entries(next).forEach(([k, v]) => {
      if (v == null || v === '') sp.delete(k);
      else sp.set(k, v);
    });
    const qs = sp.toString();
    router.replace(qs ? `/eventos?${qs}` : '/eventos', { scroll: false });
  }

  const { data, isLoading, isError } = useEventsControllerList({
    page: 1,
    pageSize: 60,
    when:
      urlWhen === 'anteriores'
        ? EventsControllerListWhen.past
        : EventsControllerListWhen.upcoming,
    ...(urlCategory !== 'TODOS' ? { category: urlCategory } : {}),
    ...(urlCity ? { city: urlCity } : {}),
    ...(urlQuery ? { q: urlQuery } : {}),
  });

  const events = data?.data.items ?? [];
  const total = data?.data.total ?? 0;
  const hasFilters = urlCategory !== 'TODOS' || urlCity.length > 0 || urlQuery.length > 0;

  function clearFilters() {
    updateParams({ cat: null, cidade: null, q: null });
  }

  return (
    <>
      <EventSearch
        key={`${urlQuery}|${urlCity}`}
        initialQuery={urlQuery}
        initialCity={urlCity}
        onSearch={updateParams}
      />
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:justify-between">
        <FilterChips
          label="Tipo de evento"
          options={CATEGORIES}
          value={urlCategory}
          onChange={(key) => updateParams({ cat: key === 'TODOS' ? null : key })}
        />
        <FilterChips
          label="Período"
          options={WHEN}
          value={urlWhen}
          onChange={(key) => updateParams({ quando: key === 'anteriores' ? key : null })}
        />
      </div>

      <div className="mt-8 mb-6 flex min-h-11 flex-wrap items-center justify-between gap-2 border-t border-border pt-5">
        <p role="status" className="text-base text-muted-foreground">
          {isLoading
            ? 'Carregando eventos…'
            : isError
              ? null
              : total === 1
                ? '1 evento'
                : `${total} eventos`}
        </p>
        {hasFilters && (
          <Button variant="link" size="sm" onClick={clearFilters}>
            Limpar filtros
          </Button>
        )}
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            Não foi possível carregar os eventos. Recarregue a página para tentar de novo.
          </AlertDescription>
        </Alert>
      ) : isLoading ? (
        <EventGridSkeleton />
      ) : events.length === 0 ? (
        <EmptyState
          title="Nenhum evento encontrado"
          description={
            hasFilters
              ? 'Tente outro nome, outra cidade ou veja todos os eventos.'
              : urlWhen === 'anteriores'
                ? 'Os eventos que já aconteceram aparecem aqui.'
                : 'Assim que um evento abrir as vendas, ele aparece nesta página.'
          }
          action={
            hasFilters && (
              <Button variant="outline" onClick={clearFilters}>
                Ver todos os eventos
              </Button>
            )
          }
        />
      ) : (
        <div className={EVENT_GRID}>
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </>
  );
}
