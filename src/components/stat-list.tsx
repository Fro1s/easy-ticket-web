import { cn } from '@/lib/utils';

export type StatItem = { label: string; value: React.ReactNode; hint?: React.ReactNode };

/** Números do painel numa faixa só, separados por linha e não por cards. */
export function StatList({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-x-6 gap-y-6 border-y border-border py-6 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none',
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col">
          <dt className="text-[15px] text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 text-[22px] leading-tight font-bold break-words tabular-nums sm:text-[28px]">
            {item.value}
          </dd>
          {item.hint && <dd className="mt-1 text-sm text-muted-foreground">{item.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
