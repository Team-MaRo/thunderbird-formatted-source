import type {KeyboardEvent, ReactElement, RefObject} from 'react';
import type {Mode} from '~/source/document';
import {ChevronDown, ChevronUp} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Input} from '~/components/ui/input';
import {ToggleGroup, ToggleGroupItem} from '~/components/ui/toggle-group';
import {MODES} from '~/source/document';
import {IconButton} from './IconButton';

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
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        value={mode}
        onValueChange={(value) => value !== '' && onModeChange(value as Mode)}
        aria-label={t('mode.label')}
        className="mr-2"
      >
        {MODES.map((value) => (
          <ToggleGroupItem key={value} value={value}>{t(`mode.${value}`)}</ToggleGroupItem>
        ))}
      </ToggleGroup>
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
      <IconButton
        icon={ChevronUp}
        label={t('search.previous')}
        disabled={matchCount === 0}
        onClick={() => onStep(-1)}
      />
      <IconButton
        icon={ChevronDown}
        label={t('search.next')}
        disabled={matchCount === 0}
        onClick={() => onStep(1)}
      />
      <output className="text-xs text-muted-foreground">
        {term !== '' && t('search.matches', {current: currentMatch + 1, total: matchCount})}
      </output>
    </div>
  );
}
