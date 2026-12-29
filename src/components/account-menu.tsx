'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Ticket,
  UserRound,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth';

/** Menu da pessoa logada. É o mesmo na loja, no painel e no admin. */
export function AccountMenu() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  if (!user) return null;

  const name = user.name ?? user.email;
  const isAdmin = user.role === 'ADMIN';
  const hasPanel = isAdmin || user.role === 'PRODUCER' || user.role === 'STAFF';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 min-w-0 items-center gap-2 rounded-lg border border-border-strong px-3 text-[15px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:h-10">
        <UserRound className="size-4.5 shrink-0" aria-hidden />
        <span className="max-w-[7.5rem] truncate max-[380px]:sr-only">{name.split(' ')[0]}</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="px-3 py-2">
          <div className="truncate font-semibold">{name}</div>
          <div className="truncate text-sm text-muted-foreground">{user.email}</div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/meus-ingressos" />}>
          <Ticket />
          Meus ingressos
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/minha-conta" />}>
          <UserRound />
          Minha conta
        </DropdownMenuItem>
        {hasPanel && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/painel-produtor" />}>
              <LayoutDashboard />
              Painel do produtor
            </DropdownMenuItem>
            {isAdmin && (
              <DropdownMenuItem render={<Link href="/admin" />}>
                <ShieldCheck />
                Administração
              </DropdownMenuItem>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            signOut();
            router.push('/');
          }}
        >
          <LogOut />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
