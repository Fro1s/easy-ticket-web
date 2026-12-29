import { Button } from '@/components/ui/button';

/** Navegação de lista longa: mostra onde a pessoa está e quanto falta. */
export function Pager({
  page,
  pageSize,
  total,
  busy,
  onPrevious,
  onNext,
}: {
  page: number;
  pageSize: number;
  total: number;
  busy: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  if (total <= pageSize) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[15px] text-muted-foreground tabular-nums">
        {(page - 1) * pageSize + 1} a {Math.min(page * pageSize, total)} de {total}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onPrevious} disabled={page <= 1 || busy}>
          Anterior
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onNext}
          disabled={page * pageSize >= total || busy}
        >
          Próxima
        </Button>
      </div>
    </div>
  );
}
