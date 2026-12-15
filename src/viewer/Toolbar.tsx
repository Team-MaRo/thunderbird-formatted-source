import type {KeyboardEvent, ReactElement, RefObject} from 'react';
import type {Mode} from '~/source/document';
import {ToggleGroup} from 'radix-ui';
import {useTranslation} from 'react-i18next';
import {Button} from '~/components/ui/button';
import {Input} from '~/components/ui/input';
import {MODES} from '~/source/document';

interface Props {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  term: string;
  onTermChange: (term: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  currentMatch: number;
  matchCount: number;
  onStep: (step: 1 | -1) => void;
}

export function Toolbar(props: Props): ReactElement {
  const {mode, onModeChange, term, onTermChange, searchRef, currentMatch, matchCount, onStep} = props;
  const {t} = useTranslation();

  const handleKeyDown = ({key, shiftKey}: KeyboardEvent): void => {
    if (key === 'Enter') {
      onStep(shiftKey ? -1 : 1);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <ToggleGroup.Root
        type="single"
        value={mode}
        onValueChange={(value) => value !== '' && onModeChange(value as Mode)}
        aria-label={t('mode.label')}
        className="mr-2 flex overflow-hidden rounded-sm border border-border"
      >
        {MODES.map((value) => (
          <ToggleGroup.Item
            key={value}
            value={value}
            className="h-6.5 cursor-pointer px-2.5 text-xs hover:bg-accent focus-visible:outline-ring data-[state=on]:bg-foreground data-[state=on]:text-background"
          >
            {t(`mode.${value}`)}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <Input
        ref={searchRef}
        type="search"
        value={term}
        placeholder={t('search.label')}
        aria-label={t('search.label')}
        onChange={({target}) => onTermChange(target.value)}
        onKeyDown={handleKeyDown}
        className="w-70"
      />
      <Button size="icon" title={t('search.previous')} disabled={matchCount === 0} onClick={() => onStep(-1)}>↑</Button>
      <Button size="icon" title={t('search.next')} disabled={matchCount === 0} onClick={() => onStep(1)}>↓</Button>
      <output className="text-xs text-muted">
        {term !== '' && t('search.matches', {current: currentMatch + 1, total: matchCount})}
      </output>
    </div>
  );
}
