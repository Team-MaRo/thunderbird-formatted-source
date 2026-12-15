import type {ComponentProps, ReactElement} from 'react';
import {cn} from '~/lib/utils';

export function Input({className, ...props}: ComponentProps<'input'>): ReactElement {
  return (
    <input
      className={cn(
        'h-7 min-w-0 rounded-sm border border-border bg-transparent px-2 text-xs outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      {...props}
    />
  );
}
