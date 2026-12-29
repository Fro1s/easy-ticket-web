import Link from 'next/link';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: 'sm' | 'md';
  asLink?: boolean;
  href?: string;
  className?: string;
}

export function BrandMark({ size = 'sm', asLink = true, href = '/', className }: BrandMarkProps) {
  const mark = (
    <span
      className={cn(
        'font-poster inline-flex items-baseline leading-none whitespace-nowrap',
        size === 'md' ? 'text-[32px]' : 'text-[25px]',
        className,
      )}
    >
      easy
      <span className="ml-[0.14em] rounded-[0.14em] bg-accent px-[0.2em] pt-[0.06em] pb-[0.16em] leading-[0.95] text-accent-foreground">
        ticket
      </span>
    </span>
  );

  return asLink ? (
    <Link href={href} aria-label="Easy Ticket, página inicial" className="shrink-0 rounded-md">
      {mark}
    </Link>
  ) : (
    mark
  );
}
