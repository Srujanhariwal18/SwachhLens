import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'touch' | 'icon';
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', isLoading, children, disabled, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-45 disabled:pointer-events-none select-none active:scale-[0.98] cursor-pointer';

    const variants = {
      default:
        'bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm shadow-primary/15 border border-transparent',
      destructive:
        'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 shadow-sm shadow-rose-600/15 border border-transparent focus-visible:ring-rose-600',
      outline:
        'border border-border bg-card text-foreground hover:bg-secondary/80 hover:border-foreground/20',
      secondary:
        'bg-secondary text-secondary-foreground hover:bg-secondary/75 border border-border/60',
      ghost: 'text-muted-foreground hover:bg-secondary hover:text-foreground',
      link: 'text-primary underline-offset-4 hover:underline p-0 h-auto active:scale-100',
    };

    const sizes = {
      sm: 'h-9 px-3.5 text-xs',
      default: 'h-10 px-4 text-sm',
      lg: 'h-12 px-6 text-sm font-semibold',
      touch: 'h-14 px-6 text-base font-semibold',
      icon: 'h-9 w-9 p-0',
    };

    return (
      <button
        ref={ref}
        data-button={variant}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button };
