'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthShell } from '@/components/auth-shell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuthControllerRegister } from '@/generated/api';
import { saveSession } from '@/lib/auth';

type FieldErrors = Partial<Record<'email' | 'name' | 'cpf' | 'phone' | 'password' | 'form', string>>;

function onlyDigits(v: string) {
  return v.replace(/\D+/g, '');
}

function formatCpf(raw: string) {
  const d = onlyDigits(raw).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function formatPhone(raw: string) {
  const d = onlyDigits(raw).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export default function CadastroPage() {
  const router = useRouter();
  const register = useAuthControllerRegister();

  const [form, setForm] = React.useState({
    name: '',
    email: '',
    cpf: '',
    phone: '',
    password: '',
  });
  const [errors, setErrors] = React.useState<FieldErrors>({});

  const loading = register.isPending;

  function setField<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): FieldErrors {
    const e: FieldErrors = {};
    if (form.name.trim().length < 2) e.name = 'Digite seu nome completo.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) e.email = 'Confira o e-mail. Exemplo: voce@exemplo.com';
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
      const res = await register.mutateAsync({
        data: {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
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
        const status = err.response?.status;
        const msg = (err.response?.data as { message?: string | string[] })?.message;
        if (status === 400 && typeof msg === 'string' && /email/i.test(msg)) {
          setErrors({ email: 'Esse e-mail já está cadastrado.' });
          return;
        }
        if (Array.isArray(msg)) {
          setErrors({ form: msg[0] });
          return;
        }
      }
      setErrors({ form: 'Não foi possível criar sua conta agora. Tente novamente.' });
    }
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Com a conta você compra ingressos e guarda o QR Code de entrada."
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

        <Field label="E-mail" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={form.email}
            onChange={(e) => setField('email', e.target.value)}
            aria-invalid={Boolean(errors.email) || undefined}
            disabled={loading}
          />
        </Field>

        {/* Duas colunas só a partir de sm: em 360px sobram ~118px por campo e
            a máscara de CPF/telefone (e os erros) não cabem. */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-3">
          <Field label="CPF" htmlFor="cpf" error={errors.cpf}>
            <Input
              id="cpf"
              inputMode="numeric"
              autoComplete="off"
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
              autoComplete="tel-national"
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

        {errors.form ? (
          <Alert variant="destructive">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        ) : null}

        <Button type="submit" variant="accent" size="lg" full disabled={loading}>
          {loading ? 'Criando conta…' : 'Criar conta'}
        </Button>

        <p className="text-sm text-muted-foreground">
          Ao criar sua conta, você concorda com os termos de uso e a política de privacidade da
          Easy Ticket.
        </p>
      </form>
    </AuthShell>
  );
}
