import Link from 'next/link';
import { BrandMark } from './brand-mark';
import { ThemeMenu } from './theme-switcher';

interface AuthShellProps {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footerText: string;
  footerLinkLabel: string;
  footerLinkHref: string;
}

/** Moldura das telas de acesso: uma coluna, uma tarefa. */
export function AuthShell({
  title,
  subtitle,
  children,
  footerText,
  footerLinkLabel,
  footerLinkHref,
}: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="light bg-accent text-accent-foreground">
        <div className="page-container flex h-17 items-center justify-between">
          <BrandMark className="[&>span]:bg-foreground [&>span]:text-accent" />
          <ThemeMenu className="hover:bg-accent-strong" />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[27rem] flex-1 flex-col px-4 py-10 sm:py-16">
        <h1 className="font-poster text-[40px] leading-none sm:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-3 text-[17px] text-muted-foreground">{subtitle}</p> : null}
        <div className="mt-8">{children}</div>
        <p className="mt-8 border-t border-border pt-6 text-[15px]">
          {footerText}{' '}
          <Link href={footerLinkHref} className="tap-target font-semibold underline underline-offset-4">
            {footerLinkLabel}
          </Link>
        </p>
      </main>
    </div>
  );
}
