import type {LucideIcon} from 'lucide-react';
import type {ReactElement} from 'react';
import {Button} from '~/components/ui/button';
import {Tooltip, TooltipContent, TooltipTrigger} from '~/components/ui/tooltip';

interface Props {
  icon: LucideIcon;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export function IconButton({icon: Icon, label, disabled = false, onClick}: Props): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" size="icon" aria-label={label} disabled={disabled} onClick={onClick}>
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
