'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth, type AuthUser } from '@/lib/auth';

interface RequireAuthProps {
  children: (user: AuthUser) => React.ReactNode;
  fallback?: React.ReactNode;
}

export function RequireAuth({ children, fallback }: RequireAuthProps) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (ready && !user) {
      const next = encodeURIComponent(pathname);
      router.replace(`/entrar?next=${next}`);
    }
  }, [ready, user, router, pathname]);

  if (!ready || !user) {
    return (
      fallback ?? (
        <div
          role="status"
          className="grid min-h-[40dvh] place-items-center text-base text-muted-foreground"
        >
          Carregando…
        </div>
      )
    );
  }

  return <>{children(user)}</>;
}
