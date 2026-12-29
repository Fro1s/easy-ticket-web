import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-transparent font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-[1.15em]',
  {
    variants: {
      // `accent` é a ação principal da tela: só uma por vez. As demais usam
      // `outline` ou `ghost`.
      variant: {
        accent: 'border-accent-strong bg-accent text-accent-foreground hover:bg-accent-strong',
        primary: 'bg-foreground text-background hover:bg-foreground/85',
        outline: 'border-border-strong bg-background text-foreground hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        destructive: 'border-destructive/40 bg-background text-destructive hover:bg-destructive-soft',
        link: 'px-0! text-foreground underline decoration-1 underline-offset-4 hover:decoration-2',
      },
      // No celular nenhum tamanho fica abaixo de 44px.
      size: {
        sm: 'h-11 px-3.5 text-[15px] sm:h-9 sm:text-sm',
        md: 'h-12 px-5 text-base sm:h-11 sm:text-[15px]',
        lg: 'h-14 px-7 text-[17px]',
        icon: 'size-11 p-0 sm:size-10',
        'icon-sm': 'size-11 p-0 sm:size-8',
      },
      full: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  full?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, full, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, full, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
