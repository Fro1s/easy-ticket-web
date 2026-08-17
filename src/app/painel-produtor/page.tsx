'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { RoleGate } from '@/components/role-gate';
import { ProducerHeader } from '@/components/producer-header';
import { Button } from '@/components/ui/button';
import {
  useProducerControllerDashboard,
  useProducerControllerListEvents,
} from '@/generated/api';
import { EVENT_STATUS_PT, PAYMENT_PROVIDER_PT, tr } from '@/lib/i18n';

const fmtBRL = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const STATUS_PILL: Record<string, string> = {
  PUBLISHED: 'bg-accent/15 text-accent',
  DRAFT: 'bg-ink-dim/20 text-ink-dim',
  CANCELLED: 'bg-red-500/15 text-red-400',
  SOLD_OUT: 'bg-yellow-500/15 text-yellow-300',
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`font-mono text-[10px] tracking-[1.5px] uppercase px-2 py-1 rounded-[3px] ${
        STATUS_PILL[status] ?? 'bg-ink-dim/20 text-ink-dim'
      }`}
    >
      {tr(EVENT_STATUS_PT, status)}
    </span>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`border ${
        accent ? 'border-accent/60 bg-accent/5' : 'border-border/50 bg-card/40'
      } rounded-[6px] p-4 sm:p-5`}
    >
      <div className="font-mono text-[10px] tracking-[1.5px] uppercase text-ink-dim mb-2">
        {label}
      </div>
      <div
        className={`font-display text-xl sm:text-2xl font-bold ${
          accent ? 'text-accent' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}

export default function PainelProdutorPage() {
  return (
    <RoleGate allow={['PRODUCER', 'ADMIN', 'STAFF']}>
      {(user) =>
        user.role === 'STAFF' ? (
          <StaffEventsView userName={user.name ?? user.email} />
        ) : (
          <ProducerDashboardView userName={user.name ?? user.email} />
        )
      }
    </RoleGate>
  );
}

function StaffEventsView({ userName }: { userName: string }) {
  const { data, isLoading } = useProducerControllerListEvents();
  const events = data?.data?.items ?? [];
  return (
    <>
      <ProducerHeader scope="producer" />
      <main className="min-h-dvh bg-ink-deep px-6 md:px-8 py-10 text-foreground">
        <div className="mx-auto max-w-6xl">
          <div className="font-mono text-[11px] tracking-[2px] uppercase text-accent mb-3">
            EQUIPE DE VENDAS
          </div>
          <h1 className="font-display text-[32px] sm:text-[48px] md:text-[56px] font-extrabold leading-[0.95] tracking-[-1px] sm:tracking-[-2px] break-words mb-6 sm:mb-10">
            Olá, {userName}
            <span className="text-accent">.</span>
          </h1>
          <h2 className="font-display text-2xl font-bold mb-5">Eventos</h2>
          {isLoading ? (
            <div className="text-ink-dim">Carregando…</div>
          ) : (
            <ul className="space-y-3">
              {events.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/painel-produtor/eventos/${e.slug}`}
                    className="block border border-border/50 rounded-[6px] p-5 bg-card/40 hover:border-accent/60 transition"
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <StatusPill status={e.status} />
                    </div>
                    <div className="font-display text-xl font-bold truncate">
                      {e.title}
                    </div>
                    <div className="text-sm text-ink-dim">
                      {e.artist} ·{' '}
                      {new Date(e.startsAt).toLocaleString('pt-BR')} ·{' '}
                      {e.venue.city}/{e.venue.state}
                    </div>
                  </Link>
                </li>
              ))}
              {events.length === 0 && (
                <li className="text-ink-dim border border-dashed border-border/50 rounded-[6px] p-8 text-center">
                  Nenhum evento ainda.
                </li>
              )}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}

function ProducerDashboardView({ userName }: { userName: string }) {
  const { data, isLoading } = useProducerControllerDashboard();
  const dash = data?.data;

  return (
    <>
      <ProducerHeader scope="producer" />
      <main className="min-h-dvh bg-ink-deep px-6 md:px-8 py-10 text-foreground">
        <div className="mx-auto max-w-6xl">
            <div className="font-mono text-[11px] tracking-[2px] uppercase text-accent mb-3">
              VISÃO GERAL
            </div>
            <h1 className="font-display text-[32px] sm:text-[48px] md:text-[56px] font-extrabold leading-[0.95] tracking-[-1px] sm:tracking-[-2px] break-words mb-6 sm:mb-10">
              Olá, {userName}
              <span className="text-accent">.</span>
            </h1>

            {isLoading ? (
              <div className="text-ink-dim">Carregando…</div>
            ) : dash ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-8 sm:mb-12">
                  <KpiCard
                    label="Receita bruta"
                    value={fmtBRL(dash.totalGrossRevenueCents)}
                  />
                  <KpiCard
                    label="Taxa Easy Ticket"
                    value={fmtBRL(dash.totalPlatformFeeCents)}
                  />
                  <KpiCard
                    label="Líquido"
                    value={fmtBRL(dash.totalNetCents)}
                    accent
                  />
                  <KpiCard
                    label="Ingressos vendidos"
                    value={String(dash.totalTicketsSold)}
                  />
                </div>

                <div className="flex items-center justify-between mb-5">
                  <h2 className="font-display text-2xl font-bold">
                    Seus eventos
                  </h2>
                  <Link href="/painel-produtor/eventos/novo">
                    <Button variant="accent" size="sm">
                      <Plus className="w-4 h-4" />
                      Criar evento
                    </Button>
                  </Link>
                </div>

                <ul className="space-y-3">
                  {dash.events.map((e) => (
                    <li key={e.id}>
                      <Link
                        href={`/painel-produtor/eventos/${e.slug}`}
                        className="block border border-border/50 rounded-[6px] p-5 bg-card/40 hover:border-accent/60 transition"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0 sm:flex-1">
                            <div className="flex items-center gap-3 max-sm:flex-wrap max-sm:gap-y-1 mb-1">
                              <StatusPill status={e.status} />
                              {(e.kpis?.pendingManualOrdersCount ?? 0) > 0 && (
                                <span className="font-mono text-[10px] tracking-[1.5px] uppercase px-2 py-1 rounded-[3px] bg-yellow-500/15 text-yellow-300">
                                  {(e.kpis?.pendingManualOrdersCount ?? 0)} pendente(s)
                                </span>
                              )}
                              <span className="font-mono text-[10px] tracking-[1.5px] uppercase text-ink-dim">
                                {tr(PAYMENT_PROVIDER_PT, e.paymentProvider)}
                              </span>
                            </div>
                            <div className="font-display text-xl font-bold truncate">
                              {e.title}
                            </div>
                            <div className="text-sm text-ink-dim">
                              {e.artist} ·{' '}
                              {new Date(e.startsAt).toLocaleString('pt-BR')} ·{' '}
                              {e.venue.city}/{e.venue.state}
                            </div>
                          </div>
                          {/* No celular os KPIs viram uma linha só; a partir de sm voltam a ser bloco à direita */}
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 sm:block text-left sm:text-right shrink-0">
                            <div className="font-mono text-[10px] tracking-[1.5px] uppercase text-ink-dim">
                              Vendidos
                            </div>
                            <div className="font-display text-2xl">
                              {(e.kpis?.ticketsSold ?? 0)}
                            </div>
                            <div className="font-mono text-[11px] text-accent sm:mt-1">
                              {fmtBRL((e.kpis?.netCents ?? 0))}
                            </div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                  {dash.events.length === 0 && (
                    <li className="text-ink-dim border border-dashed border-border/50 rounded-[6px] p-8 text-center">
                      Nenhum evento ainda. Clique em &ldquo;Criar evento&rdquo;
                      pra começar.
                    </li>
                  )}
                </ul>
              </>
            ) : (
              <div className="text-red-400">Erro ao carregar dashboard.</div>
            )}
        </div>
      </main>
    </>
  );
}
