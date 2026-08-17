import { cn } from '@/lib/utils';
import { formatBRL } from '@/lib/format';

interface SectorRowProps {
  name: string;
  colorHex: string;
  price: number;
  available: number;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}

export function SectorRow({
  name,
  colorHex,
  price,
  available,
  selected = false,
  onClick,
  className,
}: SectorRowProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 rounded-[2px] border-[1.5px] cursor-pointer w-full text-left transition-colors',
        selected
          ? 'border-accent bg-accent text-accent-foreground'
          : 'border-border bg-transparent hover:border-foreground',
        className
      )}
    >
      <div
        className="w-3 h-3 border-[1.5px] border-ink shrink-0"
        style={{ backgroundColor: colorHex }}
      />
      <div className="flex-1 min-w-0 text-sm font-semibold">{name}</div>
      {/* no celular disponibilidade + preço descem para a 2ª linha; a partir de sm
          o `contents` devolve os dois blocos como filhos diretos da linha */}
      <div className="flex w-full items-center justify-between gap-3 sm:contents">
        <div
          className={cn(
            'font-mono text-[11px]',
            selected ? 'text-accent-foreground/70' : 'text-ink-muted',
          )}
        >
          {available} disp.
        </div>
        <div className="font-display text-xl font-extrabold tracking-tight">
          {formatBRL(price)}
        </div>
      </div>
    </button>
  );
}
