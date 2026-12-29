'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { ChangePasswordSection } from '@/components/change-password-section';
import { PageHeader } from '@/components/page-header';
import { RequireAuth } from '@/components/require-auth';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StatusBadge } from '@/components/status-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMeControllerProfile,
  useMeControllerOrders,
} from '@/generated/api';
import { clearSession } from '@/lib/auth';
import { formatBRLFromCents, formatEventDate } from '@/lib/format';
import { posterStyle } from '@/lib/poster';

export default function MinhaContaPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="page-container flex-1 pt-8 pb-14 sm:pt-12 sm:pb-20">
        <RequireAuth>{() => <ProfileContent />}</RequireAuth>
      </main>
      <SiteFooter />
    </div>
  );
}

function ProfileContent() {
  const router = useRouter();
  const profileQuery = useMeControllerProfile();
  const ordersQuery = useMeControllerOrders({ page: 1, pageSize: 3 });

  const profile = profileQuery.data?.data;
  const recentOrders = ordersQuery.data?.data.items ?? [];

  function handleSignOut() {
    clearSession();
    router.push('/');
  }

  if (!profile && profileQuery.isError) {
    return (
      <>
        <PageHeader title="Minha conta" />
        <Alert variant="destructive">
          <AlertDescription>
            Não foi possível carregar sua conta. Confira sua internet e tente de novo.
          </AlertDescription>
        </Alert>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => void profileQuery.refetch()}
        >
          Tentar de novo
        </Button>
      </>
    );
  }

  if (!profile) {
    return (
      <div aria-busy="true" className="max-w-[46rem]">
        <PageHeader title="Minha conta" />
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="mt-10 h-64 rounded-xl" />
      </div>
    );
  }

  const memberSince = new Date(profile.createdAt).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="max-w-[46rem]">
      <PageHeader
        title="Minha conta"
        description="Seus dados, suas compras e sua senha."
        actions={
          <Button variant="outline" onClick={handleSignOut}>
            <LogOut aria-hidden />
            Sair da conta
          </Button>
        }
      />

      <div className="space-y-10">
        <Section title="Seus dados">
          <dl className="divide-y divide-border">
            <DataRow label="Nome" value={profile.name ?? 'Não informado'} />
            <DataRow label="E-mail" value={profile.email} />
            <DataRow
              label="CPF"
              value={profile.cpf ? formatCpf(profile.cpf) : 'Não informado'}
            />
            <DataRow
              label="Telefone"
              value={profile.phone ? formatPhone(profile.phone) : 'Não informado'}
            />
            <DataRow label="Conta criada em" value={memberSince} />
          </dl>
        </Section>

        <Section
          title="Compras recentes"
          note={
            profile.orderCount > 3
              ? `As 3 mais recentes de ${profile.orderCount}`
              : undefined
          }
        >
          {ordersQuery.isLoading ? (
            <Skeleton className="h-32" />
          ) : ordersQuery.isError ? (
            <p role="alert" className="text-base text-destructive">
              Não foi possível carregar suas compras. Recarregue a página para tentar de novo.
            </p>
          ) : recentOrders.length === 0 ? (
            <div>
              <p className="text-base text-muted-foreground">Você ainda não fez nenhuma compra.</p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/eventos">Ver eventos</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentOrders.map((o) => (
                // No celular a situação desce de linha: ao lado, ela deixaria
                // poucos pixels para o título do evento.
                <li
                  key={o.id}
                  className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-4 first:pt-0 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto]"
                >
                  <div
                    aria-hidden
                    className="size-14 rounded-lg"
                    style={posterStyle(o.event.posterUrl)}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold">{o.event.title}</p>
                    <p className="text-[15px] text-muted-foreground">
                      {formatEventDate(o.event.startsAt)}
                    </p>
                  </div>
                  <div className="col-start-2 flex items-center gap-3 sm:col-start-3 sm:flex-col sm:items-end sm:gap-1">
                    <p className="text-base font-semibold tabular-nums">
                      {formatBRLFromCents(o.totalCents)}
                    </p>
                    <StatusBadge kind="order" status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {profile.ticketCount > 0 && (
            <Button asChild variant="outline" className="mt-4">
              <Link href="/meus-ingressos">Ver meus ingressos</Link>
            </Button>
          )}
        </Section>

        <ChangePasswordSection hasPassword={profile.hasPassword} />
      </div>
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border pt-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-2xl font-bold">{title}</h2>
        {note && <p className="text-[15px] text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    // No celular rótulo e valor empilham: o e-mail é um token sem ponto de
    // quebra e não cabe ao lado do rótulo em 360px.
    <div className="py-3 first:pt-0 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[15px] text-muted-foreground sm:text-base">{label}</dt>
      <dd className="min-w-0 text-base font-medium wrap-anywhere tabular-nums">{value}</dd>
    </div>
  );
}

function formatCpf(cpf: string): string {
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function formatPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) {
    return `+55 (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  return phone;
}
