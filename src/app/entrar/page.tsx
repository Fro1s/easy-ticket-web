'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthShell } from '@/components/auth-shell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  useAuthControllerLogin,
  useAuthControllerMagicLink,
} from '@/generated/api';
import { saveSession } from '@/lib/auth';

export default function EntrarPage() {
  const router = useRouter();
  const login = useAuthControllerLogin();
  const magic = useAuthControllerMagicLink();

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [magicSent, setMagicSent] = React.useState(false);
  const [magicError, setMagicError] = React.useState<string | null>(null);

  const loading = login.isPending;

  async function handleMagicLink() {
    setMagicError(null);
    setMagicSent(false);
    if (!email) {
      setMagicError('Digite seu e-mail no campo acima e tente de novo.');
      return;
    }
    try {
      await magic.mutateAsync({ data: { email } });
      setMagicSent(true);
    } catch {
      setMagicError('Não foi possível enviar agora. Tente de novo.');
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError('Preencha e-mail e senha para continuar.');
      return;
    }

    try {
      const res = await login.mutateAsync({ data: { email, password } });
      saveSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });

      const nextParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      if (nextParam) {
        router.push(nextParam);
      } else if (res.data.user.role === 'ADMIN') {
        router.push('/admin');
      } else if (res.data.user.role === 'PRODUCER') {
        router.push('/painel-produtor');
      } else {
        router.push('/');
      }
    } catch (err: unknown) {
      if (isAxiosError(err) && err.response?.status === 401) {
        setError('E-mail ou senha inválidos.');
      } else {
        setError('Não foi possível entrar agora. Tente novamente.');
      }
    }
  }

  return (
    <AuthShell
      title="Entrar"
      subtitle="Use o e-mail e a senha da sua conta."
      footerText="Ainda não tem conta?"
      footerLinkLabel="Criar conta"
      footerLinkHref="/cadastro"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Field label="E-mail" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error) || undefined}
            disabled={loading}
          />
        </Field>

        <Field label="Senha" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error) || undefined}
            disabled={loading}
          />
        </Field>

        <Link
          href="/auth/esqueci-senha"
          className="tap-target -mt-2 self-start text-[15px] underline underline-offset-4"
        >
          Esqueci minha senha
        </Link>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <Button type="submit" variant="accent" size="lg" full disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </Button>

        <div className="mt-3 border-t border-border pt-6">
          <h2 className="text-xl font-bold">Entrar sem senha</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Enviamos um link de acesso para o e-mail digitado acima.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          full
          onClick={handleMagicLink}
          disabled={magic.isPending || magicSent}
        >
          {magic.isPending
            ? 'Enviando…'
            : magicSent
              ? 'Link enviado'
              : 'Receber link por e-mail'}
        </Button>
        {magicSent ? (
          <Alert variant="success">
            <AlertDescription>
              Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por 15
              minutos.
            </AlertDescription>
          </Alert>
        ) : magicError ? (
          <Alert variant="destructive">
            <AlertDescription>{magicError}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </AuthShell>
  );
}
