import {cva} from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-sm border text-xs whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-border',
  {
    variants: {
      variant: {
        default: 'border-border bg-background hover:bg-accent',
        outline: 'border-current hover:bg-accent',
      },
      size: {
        default: 'h-7 px-2.5',
        sm: 'h-6 px-1.5',
        icon: 'size-7',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);
