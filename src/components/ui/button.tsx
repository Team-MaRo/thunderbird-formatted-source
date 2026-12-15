import type {VariantProps} from 'class-variance-authority';
import type {ComponentProps, ReactElement} from 'react';
import {cn} from '~/lib/utils';
import {buttonVariants} from './button-variants';

type Props = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({className, variant, size, ...props}: Props): ReactElement {
  return <button type="button" className={cn(buttonVariants({variant, size}), className)} {...props} />;
}
