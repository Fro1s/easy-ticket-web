'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { FormIssue } from './event-form-model';

/** Parte do formulário: título e explicação de um lado, campos do outro. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6 border-t border-border py-10 lg:grid-cols-[17rem_minmax(0,40rem)] lg:gap-16">
      <div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <div className="mt-2 max-w-[60ch] space-y-3 text-base text-muted-foreground">
          {description}
        </div>
      </div>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  );
}

/** Lista do que falta. Tocar em um item leva ao campo. */
export function IssueList({ title, issues }: { title: string; issues: FormIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <Alert variant="warning" id="pendencias" className="mb-8 max-w-[40rem] scroll-mt-6 lg:ml-[21rem]">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 sm:space-y-1">
          {issues.map((issue) => (
            <li key={`${issue.field}-${issue.message}`}>
              <button
                type="button"
                onClick={() => goToField(issue.field)}
                className="tap-target text-left underline underline-offset-4"
              >
                {issue.message}
              </button>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function goToField(field: string) {
  const el = document.getElementById(field);
  // Centraliza: sem isto o campo focado pode parar embaixo da barra de salvar.
  el?.scrollIntoView({ block: 'center' });
  el?.focus({ preventScroll: true });
}

/** Barra de salvar, sempre à vista no rodapé da tela. */
export function FormActions({
  error,
  status,
  children,
}: {
  error: string | null;
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
      {error && (
        <Alert variant="destructive" className="mb-3 max-w-[40rem] lg:ml-[21rem]">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:pl-[21rem]">
        <div className="flex gap-2 *:max-sm:flex-1">{children}</div>
        {status && <div className="text-[15px] max-sm:order-first sm:ml-2">{status}</div>}
      </div>
    </div>
  );
}
