'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const THEMES = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Automático', icon: Monitor },
];

const noopSubscribe = () => () => {};

/** O tema mora no navegador: no HTML do servidor ainda não dá para saber qual é. */
function useThemeChoice() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  return {
    theme: mounted ? theme : undefined,
    isDark: mounted && resolvedTheme === 'dark',
    setTheme,
  };
}

/** Botão com menu, para as barras do topo. */
export function ThemeMenu({ className }: { className?: string }) {
  const { theme, isDark, setTheme } = useThemeChoice();
  const Icon = isDark ? Moon : Sun;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Mudar o tema"
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-10',
          className,
        )}
      >
        <Icon className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuRadioGroup value={theme ?? ''} onValueChange={(v) => setTheme(String(v))}>
          {THEMES.map((t) => (
            <DropdownMenuRadioItem key={t.value} value={t.value} closeOnClick>
              <t.icon />
              {t.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** As três opções à vista, para o menu do celular. */
export function ThemeOptions({ className }: { className?: string }) {
  const { theme, setTheme } = useThemeChoice();
  return (
    <div role="group" aria-label="Tema" className={cn('grid grid-cols-3 gap-2', className)}>
      {THEMES.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={theme === t.value}
          onClick={() => setTheme(t.value)}
          className={cn(
            'flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
            theme === t.value
              ? 'border-foreground bg-foreground text-background'
              : 'border-border-strong hover:bg-muted',
          )}
        >
          <t.icon className="size-4 shrink-0" aria-hidden />
          {t.label}
        </button>
      ))}
    </div>
  );
}
