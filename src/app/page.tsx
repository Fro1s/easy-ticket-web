'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EmptyState } from '@/components/empty-state';
import { EventSearch } from '@/components/event-search';
import { FilterChips } from '@/components/filter-chips';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EVENT_GRID, EventCard, EventGridSkeleton } from '@/components/ui/event-card';
import { useEventsControllerList } from '@/generated/api';
import { CATEGORIES, type CategoryKey } from '@/lib/categories';

export default function HomePage() {
  const router = useRouter();
  const [category, setCategory] = React.useState<CategoryKey>('TODOS');

  const { data, isLoading, isError } = useEventsControllerList({
    page: 1,
    pageSize: 8,
    ...(category !== 'TODOS' ? { category } : {}),
  });
  const events = data?.data.items ?? [];
  const total = data?.data.total ?? 0;

  function handleSearch({ q, cidade }: { q: string; cidade: string }) {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (cidade) sp.set('cidade', cidade);
    const qs = sp.toString();
    router.push(qs ? `/eventos?${qs}` : '/eventos');
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main>
        <section className="light bg-accent text-accent-foreground">
          <div className="page-container grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16 lg:py-20">
            <div>
              <h1 className="font-poster text-[56px] leading-[0.92] sm:text-[84px] lg:text-[104px]">
                Seu ingresso com taxa de 2,5%
              </h1>
              <p className="mt-5 max-w-[46ch] text-lg sm:text-xl">
                Você vê o preço do ingresso, a taxa e o total antes de pagar.
              </p>
              <div className="mt-8 max-w-[44rem]">
                <EventSearch onSearch={handleSearch} />
              </div>
            </div>
            <PriceStub />
          </div>
        </section>

        <section className="page-container py-12 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 className="font-poster text-4xl leading-none sm:text-5xl">Próximos eventos</h2>
            {total > events.length && (
              <Link
                href="/eventos"
                className="tap-target text-base font-semibold underline underline-offset-4"
              >
                Ver todos os {total}
              </Link>
            )}
          </div>
          <FilterChips
            label="Tipo de evento"
            options={CATEGORIES}
            value={category}
            onChange={setCategory}
            className="mt-5 mb-8"
          />

          {isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                Não foi possível carregar os eventos. Recarregue a página para tentar de novo.
              </AlertDescription>
            </Alert>
          ) : isLoading ? (
            <EventGridSkeleton count={4} />
          ) : events.length === 0 ? (
            <EmptyState
              title="Nenhum evento à venda aqui agora"
              description={
                category === 'TODOS'
                  ? 'Assim que um evento abrir as vendas, ele aparece nesta página.'
                  : 'Escolha outro tipo de evento para ver o que está à venda.'
              }
              action={
                category !== 'TODOS' && (
                  <Button variant="outline" onClick={() => setCategory('TODOS')}>
                    Ver todos os tipos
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
        </section>

        <section className="border-t border-border">
          <div className="page-container grid gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <h2 className="font-poster text-4xl leading-none sm:text-5xl">Como comprar</h2>
            <ol className="grid gap-8 sm:grid-cols-3">
              {[
                ['Escolha o ingresso', 'Selecione o evento, o tipo de ingresso e a quantidade.'],
                ['Confira e pague', 'Veja o preço, a taxa e o total. Pague com Pix ou, em alguns eventos, com cartão.'],
                ['Mostre o QR Code', 'O ingresso fica na sua conta. Abra no celular na entrada.'],
              ].map(([title, body], i) => (
                <li key={title}>
                  <h3 className="text-lg font-bold">
                    {i + 1}. {title}
                  </h3>
                  <p className="mt-1.5 text-base text-muted-foreground">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="dark bg-background text-foreground dark:bg-card">
          <div className="page-container flex flex-col gap-6 py-12 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-poster text-4xl leading-none">Você organiza eventos?</h2>
              <p className="mt-2 text-lg text-muted-foreground">
                Venda ingressos, acompanhe os pedidos e controle a entrada em um só lugar.
              </p>
            </div>
            <Button asChild variant="accent" size="lg">
              <Link href="/produtores">Vender ingressos</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/** Canhoto com a conta aberta: é a promessa do produto em forma de ingresso. */
function PriceStub() {
  return (
    <div className="relative hidden rounded-xl bg-foreground text-background lg:block">
      <div className="px-6 pt-6 pb-5">
        <p className="text-lg font-bold">Exemplo de compra</p>
        <dl className="mt-4 space-y-2 text-[17px] tabular-nums">
          <div className="flex justify-between gap-4">
            <dt>Ingresso</dt>
            <dd>R$ 100,00</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Taxa de 2,5%</dt>
            <dd>R$ 2,50</dd>
          </div>
        </dl>
      </div>
      <div className="relative border-t-2 border-dashed border-background/40">
        <span aria-hidden className="absolute -top-3 -left-3 size-6 rounded-full bg-accent" />
        <span aria-hidden className="absolute -top-3 -right-3 size-6 rounded-full bg-accent" />
      </div>
      <div className="flex items-baseline justify-between gap-4 px-6 pt-5 pb-6">
        <p className="text-[17px]">Total</p>
        <p className="font-poster text-[44px] leading-none text-accent tabular-nums">R$ 102,50</p>
      </div>
      <p className="px-6 pb-6 text-[15px]">
        Se o meio de pagamento cobrar uma taxa própria, ela aparece antes de você pagar.
      </p>
    </div>
  );
}
