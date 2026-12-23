'use client';

import * as React from 'react';
import { isAxiosError } from 'axios';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useMeControllerChangePassword } from '@/generated/api';
import { saveSession } from '@/lib/auth';

interface ChangePasswordSectionProps {
  /**
   * Contas criadas por venda-por-e-mail ou que só usaram link mágico ainda não
   * têm senha — nesse caso não há senha atual a confirmar.
   */
  hasPassword: boolean;
}

export function ChangePasswordSection({
  hasPassword,
}: ChangePasswordSectionProps) {
  const change = useMeControllerChangePassword();

  const [open, setOpen] = React.useState(false);
  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  function reset() {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (hasPassword && !current) {
      setError('Digite sua senha atual.');
      return;
    }
    if (next.length < 8) {
      setError('A nova senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    if (next !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }

    try {
      const res = await change.mutateAsync({
        data: {
          newPassword: next,
          ...(hasPassword ? { currentPassword: current } : {}),
        },
      });
      // A troca revoga as sessões antigas; guardamos o par novo para esta aba
      // continuar autenticada.
      saveSession({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });
      reset();
      setOpen(false);
      setDone(true);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        setError('Senha atual incorreta.');
        return;
      }
      setError('Não foi possível alterar a senha agora. Tente de novo.');
    }
  }

  return (
    <section className="border-t border-border pt-8">
      <h2 className="text-2xl font-bold">Senha</h2>

      {!open ? (
        <>
          {done ? (
            <Alert variant="success" className="mt-4">
              <AlertDescription>
                Senha salva. Os outros aparelhos foram desconectados.
              </AlertDescription>
            </Alert>
          ) : (
            <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
              {hasPassword
                ? 'Você usa esta senha para entrar com seu e-mail.'
                : 'Você ainda não tem senha e entra pelo link que enviamos por e-mail. Se preferir, crie uma senha.'}
            </p>
          )}
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              setDone(false);
              setOpen(true);
            }}
          >
            {hasPassword ? 'Alterar senha' : 'Criar senha'}
          </Button>
        </>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex max-w-[27rem] flex-col gap-5"
          noValidate
        >
          {hasPassword ? (
            <Field label="Senha atual" htmlFor="current-password">
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                disabled={change.isPending}
              />
            </Field>
          ) : null}

          <Field
            label="Nova senha"
            htmlFor="new-password"
            hint="Pelo menos 8 caracteres."
          >
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              disabled={change.isPending}
            />
          </Field>

          <Field label="Confirmar nova senha" htmlFor="confirm-password">
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={change.isPending}
            />
          </Field>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <p className="text-[15px] text-muted-foreground">
            Ao salvar, sua conta sai dos outros aparelhos.
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" variant="accent" disabled={change.isPending}>
              {change.isPending ? 'Salvando…' : 'Salvar senha'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                reset();
                setOpen(false);
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
