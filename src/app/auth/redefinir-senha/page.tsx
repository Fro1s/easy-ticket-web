'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthShell } from '@/components/auth-shell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuthControllerResetPassword } from '@/generated/api';
import { saveSession } from '@/lib/auth';

function RedefinirSenhaInner() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get('token');
  const reset = useAuthControllerResetPassword();

  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [linkDead, setLinkDead] = React.useState(!token);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }
    if (!token) {
      setLinkDead(true);
      return;
    }

    try {
      const res = await reset.mutateAsync({ data: { token, password } });
      saveSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });
      const role = res.data.user.role;
      if (role === 'ADMIN') router.replace('/admin');
      else if (role === 'PRODUCER') router.replace('/painel-produtor');
      else router.replace('/minha-conta');
    } catch (err) {
      if (isAxiosError(err)) {
        const msg = String(
          (err.response?.data as { message?: string })?.message ?? ''
        );
        if (/expired|invalid|already used/i.test(msg)) {
          setLinkDead(true);
          return;
        }
      }
      setError('Não foi possível redefinir agora. Tente de novo.');
    }
  }

  if (linkDead) {
    return (
      <AuthShell
        title="Este link não vale mais"
        subtitle="Ele venceu, já foi usado ou veio incompleto. O link de senha vale por 30 minutos e funciona uma vez."
        footerText="Lembrou a senha?"
        footerLinkLabel="Entrar"
        footerLinkHref="/entrar"
      >
        <Button asChild variant="accent" size="lg" full>
          <Link href="/auth/esqueci-senha">Pedir um novo link</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Criar senha nova"
      subtitle="Ao salvar, sua conta sai dos outros aparelhos."
      footerText="Lembrou a senha?"
      footerLinkLabel="Entrar"
      footerLinkHref="/entrar"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Field label="Nova senha" htmlFor="password" hint="Pelo menos 8 caracteres.">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error) || undefined}
            disabled={reset.isPending}
          />
        </Field>

        <Field label="Confirmar nova senha" htmlFor="confirm">
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={Boolean(error) || undefined}
            disabled={reset.isPending}
          />
        </Field>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <Button
          type="submit"
          variant="accent"
          size="lg"
          full
          disabled={reset.isPending}
        >
          {reset.isPending ? 'Salvando…' : 'Salvar e entrar'}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <Suspense fallback={null}>
      <RedefinirSenhaInner />
    </Suspense>
  );
}
