'use client';

import * as React from 'react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAuthControllerForgotPassword } from '@/generated/api';

export default function EsqueciSenhaPage() {
  const forgot = useAuthControllerForgotPassword();

  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!email) {
      setError('Digite o e-mail da sua conta.');
      return;
    }

    try {
      await forgot.mutateAsync({ data: { email } });
      setSent(true);
    } catch {
      setError('Não foi possível enviar agora. Tente de novo.');
    }
  }

  return (
    <AuthShell
      title="Esqueci minha senha"
      subtitle="Digite o e-mail da sua conta. Enviamos um link para você criar uma senha nova."
      footerText="Lembrou a senha?"
      footerLinkLabel="Entrar"
      footerLinkHref="/entrar"
    >
      {sent ? (
        <div className="flex flex-col gap-5">
          <Alert variant="success">
            <AlertTitle>Confira seu e-mail</AlertTitle>
            <AlertDescription>
              Se houver uma conta com {email}, o link chega em instantes. Ele vale por 30 minutos e
              só pode ser usado uma vez.
            </AlertDescription>
          </Alert>
          <p className="text-base">Não chegou? Veja também a caixa de spam.</p>
          <Button variant="outline" size="lg" full onClick={() => setSent(false)}>
            Tentar outro e-mail
          </Button>
        </div>
      ) : (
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
              disabled={forgot.isPending}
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
            disabled={forgot.isPending}
          >
            {forgot.isPending ? 'Enviando…' : 'Enviar link'}
          </Button>

          <p className="text-[15px] text-muted-foreground">
            Sua senha atual continua valendo até você criar uma nova.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
