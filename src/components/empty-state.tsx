import { cn } from '@/lib/utils';

/** Tela ou lista vazia: diz o que falta e oferece o próximo passo. */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-xl bg-muted px-5 py-12 text-center sm:py-16', className)}>
      <p className="text-xl font-bold">{title}</p>
      {description && (
        <p className="mx-auto mt-2 max-w-[46ch] text-base text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
