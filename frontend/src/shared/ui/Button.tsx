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
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-40 disabled:pointer-events-none select-none duration-150 ease-out';

    const variants = {
      default: 'bg-primary text-primary-foreground hover:bg-primary-hover border border-transparent',
      destructive: 'bg-[#9F1239] text-white hover:bg-[#881337] dark:bg-[#BE123C] dark:hover:bg-[#9F1239] border border-transparent focus-visible:ring-[#9F1239]',
      outline: 'border border-border bg-card text-foreground hover:bg-secondary hover:border-stone-300 dark:hover:border-stone-700',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-stone-200/80 dark:hover:bg-stone-800 border border-border',
      ghost: 'text-foreground hover:bg-secondary',
      link: 'text-primary underline-offset-4 hover:underline p-0 h-auto',
    };

    const sizes = {
      sm: 'h-8 px-2.5 text-xs',
      default: 'h-9 px-3.5 text-sm',
      lg: 'h-11 px-5 text-sm font-semibold',
      touch: 'h-14 px-6 text-base font-semibold', // 56px field touch target
      icon: 'h-9 w-9 p-0',
    };

    return (
      <button
        ref={ref}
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
