import * as React from 'react';
import { cn } from '@/lib/utils';

type InputProps = React.ComponentProps<'input'>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        data-slot="input"
        className={cn(
          'h-12 w-full rounded-lg border border-border-strong bg-background px-3.5 sm:h-11',
          // 16px no celular evita o zoom automático do iOS ao focar o campo.
          'text-base text-foreground placeholder:text-muted-foreground sm:text-[15px]',
          'outline-none transition-[border-color,box-shadow]',
          'focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground',
          'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
          'aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive',
          'file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-sm file:font-medium',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
