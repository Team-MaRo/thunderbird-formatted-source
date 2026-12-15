import type {ReactElement} from 'react';
import type {ExternalUrl, LoadState} from '~/source/external';
import {useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {Badge} from '~/components/ui/badge';
import {Button} from '~/components/ui/button';
import {Tooltip, TooltipContent, TooltipTrigger} from '~/components/ui/tooltip';
import {hostOf, LOAD_STATES} from '~/source/external';

const COLORS: Record<LoadState, string> = {
  blocked: 'text-blocked',
  missing: 'text-missing',
  loaded: 'text-loaded',
  unknown: 'text-muted-foreground',
};

interface Props {
  externals: (ExternalUrl & {state: LoadState})[];
  /** Blocked, but asked for by a loaded file instead of the source. */
  indirectOrigins: string[];
  onShow: (external: ExternalUrl) => void;
}

export function ExternalContent({externals, indirectOrigins, onShow}: Props): ReactElement | null {
  const {t} = useTranslation();
  const shownRef = useRef(new Map<string, number>());

  if (externals.length === 0 && indirectOrigins.length === 0) {
    return null;
  }

  // Every click goes on to the next address of the group.
  const showNext = (key: string, group: ExternalUrl[]): void => {
    const index = (shownRef.current.get(key) ?? -1) + 1;
    shownRef.current.set(key, index);
    const next = group[index % group.length];
    if (next) {
      onShow(next);
    }
  };

  const groups = LOAD_STATES.flatMap((state) => {
    const byHost = Map.groupBy(externals.filter((external) => external.state === state), ({url}) => hostOf(url));
    return [...byHost].map(([host, group]) => ({key: `${state} ${host}`, state, host, group}));
  });

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span>{t('external.label')}</span>
      {groups.map(({key, state, host, group}) => (
        <Button key={key} variant="outline" size="sm" className={COLORS[state]} onClick={() => showNext(key, group)}>
          {t(`external.${state}`, {host, count: group.length})}
        </Button>
      ))}
      {indirectOrigins.map((origin) => (
        <Tooltip key={origin}>
          <TooltipTrigger asChild>
            <Badge variant="outline" tabIndex={0} className={COLORS.blocked}>
              {t('external.indirect', {host: hostOf(origin)})}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>{t('external.indirect_reason')}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
