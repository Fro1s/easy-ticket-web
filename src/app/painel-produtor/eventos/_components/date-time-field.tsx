'use client';

import { useState } from 'react';
import { format as fmtDate } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export function DateTimeField({
  id,
  label,
  error,
  date,
  setDate,
  time,
  setTime,
}: {
  id: string;
  label: string;
  error?: string;
  date: Date | undefined;
  setDate: (d: Date | undefined) => void;
  time: string;
  setTime: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            id={id}
            className={cn(
              'inline-flex h-12 items-center gap-2 rounded-lg border border-border-strong bg-background px-3.5 text-base sm:h-11 sm:text-[15px]',
              'outline-none focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground',
              // sem min-w-0 a data por extenso vaza do gatilho no celular
              'min-w-0 text-left',
              error && 'border-destructive',
              !date && 'text-muted-foreground',
            )}
          >
            <CalendarIcon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">
              {date ? fmtDate(date, "d 'de' MMMM 'de' yyyy", { locale: ptBR }) : 'Escolha a data'}
            </span>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            {/* tamanho da célula vem do default responsivo de ui/calendar */}
            <Calendar
              mode="single"
              selected={date}
              onSelect={(d) => {
                setDate(d);
                setOpen(false);
              }}
              locale={ptBR}
              autoFocus
            />
          </PopoverContent>
        </Popover>
        <Input
          type="time"
          aria-label={`${label}, hora`}
          aria-invalid={error ? true : undefined}
          value={time}
          onChange={(e) => setTime(e.target.value)}
          required
        />
      </div>
    </Field>
  );
}
