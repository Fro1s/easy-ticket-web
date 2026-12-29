'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthShell } from '@/components/auth-shell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuthControllerClaim } from '@/generated/api';
import { saveSession } from '@/lib/auth';

type FieldErrors = Partial<
  Record<'name' | 'cpf' | 'phone' | 'password' | 'token' | 'form', string>
>;

const onlyDigits = (v: string) => v.replace(/\D+/g, '');
const formatCpf = (raw: string) => {
  const d = onlyDigits(raw).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
};
const formatPhone = (raw: string) => {
  const d = onlyDigits(raw).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

function ClaimInner() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get('token') ?? '';
  const claim = useAuthControllerClaim();

  const [form, setForm] = React.useState({
    name: '',
    cpf: '',
    phone: '',
    password: '',
  });
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const loading = claim.isPending;

  function setField<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): FieldErrors {
    const e: FieldErrors = {};
    if (!token) e.token = 'O link está incompleto. Abra de novo pelo e-mail que você recebeu.';
    if (form.name.trim().length < 2) e.name = 'Digite seu nome completo.';
    if (onlyDigits(form.cpf).length !== 11) e.cpf = 'O CPF tem 11 números.';
    if (onlyDigits(form.phone).length < 10) e.phone = 'Digite o DDD e o número.';
    if (form.password.length < 8) e.password = 'Use pelo menos 8 caracteres.';
    return e;
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const v = validate();
    if (Object.keys(v).length) {
      setErrors(v);
      return;
    }
    setErrors({});
    try {
      const res = await claim.mutateAsync({
        data: {
          token,
          name: form.name.trim(),
          cpf: onlyDigits(form.cpf),
          phone: `+55${onlyDigits(form.phone)}`,
          password: form.password,
        },
      });
      saveSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });
      router.push('/meus-ingressos');
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const msg = (err.response?.data as { message?: string | string[] })
          ?.message;
        const text = Array.isArray(msg) ? msg.join('; ') : String(msg ?? '');
        if (/already claimed/i.test(text)) {
          setErrors({ form: 'Esta conta já foi ativada. Entre com seu e-mail e senha.' });
          return;
        }
        if (/cpf does not match/i.test(text)) {
          setErrors({ cpf: 'Este CPF é diferente do informado na compra.' });
          return;
        }
        if (/expired|invalid|already used/i.test(text)) {
          setErrors({
            form: 'Este link é inválido ou venceu. Peça outro ao produtor do evento.',
          });
          return;
        }
      }
      setErrors({ form: 'Não foi possível ativar sua conta agora. Tente de novo.' });
    }
  }

  return (
    <AuthShell
      title="Ativar conta"
      subtitle="Compraram um ingresso para você. Complete seus dados e crie uma senha para ver o QR Code. O link vale por 24 horas."
      footerText="Já tem conta?"
      footerLinkLabel="Entrar"
      footerLinkHref="/entrar"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Field label="Nome completo" htmlFor="name" error={errors.name}>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Maria Silva"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            aria-invalid={Boolean(errors.name) || undefined}
            disabled={loading}
          />
        </Field>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-3">
          <Field label="CPF" htmlFor="cpf" error={errors.cpf}>
            <Input
              id="cpf"
              inputMode="numeric"
              placeholder="000.000.000-00"
              value={form.cpf}
              onChange={(e) => setField('cpf', formatCpf(e.target.value))}
              aria-invalid={Boolean(errors.cpf) || undefined}
              disabled={loading}
            />
          </Field>
          <Field label="Telefone" htmlFor="phone" error={errors.phone}>
            <Input
              id="phone"
              inputMode="tel"
              placeholder="(11) 98765-4321"
              value={form.phone}
              onChange={(e) => setField('phone', formatPhone(e.target.value))}
              aria-invalid={Boolean(errors.phone) || undefined}
              disabled={loading}
            />
          </Field>
        </div>

        <Field
          label="Senha"
          htmlFor="password"
          hint="Pelo menos 8 caracteres."
          error={errors.password}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setField('password', e.target.value)}
            aria-invalid={Boolean(errors.password) || undefined}
            disabled={loading}
          />
        </Field>

        {!token ? (
          <Alert variant="destructive">
            <AlertDescription>
              O link está incompleto. Abra de novo pelo e-mail que você recebeu.
            </AlertDescription>
          </Alert>
        ) : null}
        {errors.form ? (
          <Alert variant="destructive">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        ) : null}

        <Button
          type="submit"
          variant="accent"
          size="lg"
          full
          disabled={loading || !token}
        >
          {loading ? 'Ativando…' : 'Ativar e ver meus ingressos'}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ClaimPage() {
  return (
    <Suspense fallback={null}>
      <ClaimInner />
    </Suspense>
  );
}
