'use client';
import { useEffect, useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type AttendeeValue = { name: string; email: string };
export type AttendeesValue = AttendeeValue[];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValid(a: AttendeeValue, requireEmail: boolean): { name: boolean; email: boolean } {
  const emailEmpty = !a.email;
  return {
    name: a.name.trim().length >= 2,
    email: requireEmail ? !emailEmpty && EMAIL_RE.test(a.email) : (emailEmpty || EMAIL_RE.test(a.email)),
  };
}

export function attendeesAllValid(
  v: AttendeesValue,
  expected: number,
  requireEmail = false,
): boolean {
  if (v.length !== expected) return false;
  return v.every((a) => {
    const r = isValid(a, requireEmail);
    return r.name && r.email;
  });
}

export function AttendeesForm({
  expectedCount,
  value,
  onChange,
  defaultFirst,
  requireEmail = false,
}: {
  expectedCount: number;
  value: AttendeesValue;
  onChange: (v: AttendeesValue) => void;
  defaultFirst?: AttendeeValue;
  requireEmail?: boolean;
}) {
  const formId = useId();

  useEffect(() => {
    if (value.length === expectedCount) return;
    const next: AttendeesValue = [];
    for (let i = 0; i < expectedCount; i++) {
      next.push(
        value[i] ??
          (i === 0 && defaultFirst ? defaultFirst : { name: '', email: '' }),
      );
    }
    onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expectedCount]);

  const update = (i: number, patch: Partial<AttendeeValue>) => {
    const next = value.map((a, idx) => (idx === i ? { ...a, ...patch } : a));
    onChange(next);
  };

  return (
    <div className="space-y-6">
      {value.map((a, i) => {
        const v = isValid(a, requireEmail);
        const showNameErr = !v.name && a.name.length > 0;
        const emailEmpty = !a.email;
        // Campo ainda vazio é aviso, não erro: a lista não pode abrir toda em
        // vermelho antes de a pessoa digitar qualquer coisa.
        const showEmailErr = !v.email && !emailEmpty;
        const nameMsgId = `${formId}-${i}-name-msg`;
        const emailMsgId = `${formId}-${i}-email-msg`;
        return (
          <fieldset key={i} className="min-w-0">
            <legend className="mb-3 text-base font-semibold">Ingresso {i + 1}</legend>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${formId}-${i}-name`}>Nome</Label>
                <Input
                  id={`${formId}-${i}-name`}
                  aria-label={`Nome do ingresso ${i + 1}`}
                  aria-invalid={showNameErr || undefined}
                  aria-describedby={showNameErr ? nameMsgId : undefined}
                  value={a.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
                {showNameErr && (
                  <p id={nameMsgId} className="text-sm text-destructive">
                    Escreva pelo menos 2 letras.
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${formId}-${i}-email`}>
                  {requireEmail ? 'E-mail' : 'E-mail (opcional)'}
                </Label>
                <Input
                  id={`${formId}-${i}-email`}
                  aria-label={`E-mail do ingresso ${i + 1}`}
                  aria-invalid={showEmailErr || undefined}
                  aria-describedby={!v.email ? emailMsgId : undefined}
                  inputMode="email"
                  autoCapitalize="none"
                  value={a.email}
                  onChange={(e) => update(i, { email: e.target.value })}
                />
                {!v.email && (
                  <p
                    id={emailMsgId}
                    className={cn(
                      'text-sm',
                      showEmailErr ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {showEmailErr ? 'E-mail inválido. Exemplo: nome@email.com' : 'E-mail obrigatório.'}
                  </p>
                )}
              </div>
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
