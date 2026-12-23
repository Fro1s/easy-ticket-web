'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthShell } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { useAuthControllerConsumeMagicLink } from '@/generated/api';
import { saveSession } from '@/lib/auth';

function MagicInner() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get('token');
  const consume = useAuthControllerConsumeMagicLink();

  const [error, setError] = React.useState<string | null>(null);
  const triggered = React.useRef(false);

  React.useEffect(() => {
    if (triggered.current) return;
    triggered.current = true;
    if (!token) {
      setError('O link está incompleto. Peça um novo na tela de entrada.');
      return;
    }
    (async () => {
      try {
        const res = await consume.mutateAsync({ data: { token } });
        saveSession({
          accessToken: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          user: res.data.user,
        });
        const role = res.data.user.role;
        if (role === 'ADMIN') router.replace('/admin');
        else if (role === 'PRODUCER') router.replace('/painel-produtor');
        else router.replace('/meus-ingressos');
      } catch (err) {
        if (isAxiosError(err)) {
          const msg = (err.response?.data as { message?: string })?.message;
          if (/expired|invalid|already used/i.test(String(msg ?? ''))) {
            setError('Este link venceu ou já foi usado. Peça outro na tela de entrada.');
            return;
          }
        }
        setError('Algo deu errado ao conferir o link. Peça outro e tente de novo.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <AuthShell
      title={error ? 'Não foi possível entrar' : 'Entrando…'}
      subtitle={error ?? 'Estamos conferindo seu link. Leva só um instante.'}
      footerText="Ainda não tem conta?"
      footerLinkLabel="Criar conta"
      footerLinkHref="/cadastro"
    >
      {error ? (
        <Button asChild variant="accent" size="lg" full>
          <Link href="/entrar">Pedir outro link</Link>
        </Button>
      ) : null}
    </AuthShell>
  );
}

export default function MagicPage() {
  return (
    <Suspense fallback={null}>
      <MagicInner />
    </Suspense>
  );
}
