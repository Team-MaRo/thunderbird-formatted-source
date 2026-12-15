import type {ReactElement} from 'react';
import type {TextRange} from './extensions';
import type {Platform} from '~/platform/platform';
import type {Mode} from '~/source/document';
import type {ExternalUrl} from '~/source/external';
import type {Segment} from '~/source/parse';
import {useEffect, useMemo, useRef, useState} from 'react';
import {TooltipProvider} from '~/components/ui/tooltip';
import {buildDocument} from '~/source/document';
import {findExternalUrls} from '~/source/external';
import {findMatches} from './extensions';
import {ExternalContent} from './ExternalContent';
import {Preview} from './Preview';
import {SourceView} from './SourceView';
import {Toolbar} from './Toolbar';
import {useExternalState} from './useExternalState';

interface Props {
  segments: Segment[];
  platform: Platform;
}

export function App({segments, platform}: Props): ReactElement {
  const [mode, setMode] = useState<Mode>('formatted');
  const [term, setTerm] = useState('');
  const [currentMatch, setCurrentMatch] = useState(0);
  const [previewed, setPreviewed] = useState<ExternalUrl | null>(null);
  const [target, setTarget] = useState<TextRange | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const {stateOf, blockedOrigins} = useExternalState(platform);

  const source = useMemo(() => buildDocument(segments, mode), [segments, mode]);
  const matches = useMemo(() => findMatches(source, term), [source, term]);
  const urls = useMemo(() => findExternalUrls(source), [source]);
  const externals = useMemo(() => urls.map((url) => ({...url, state: stateOf(url.url)})), [urls, stateOf]);
  const indirectOrigins = useMemo(() => {
    const origins = new Set(urls.map(({url}) => URL.parse(url)?.origin));
    return mode === 'raw' ? [] : blockedOrigins.filter((origin) => !origins.has(origin));
  }, [mode, urls, blockedOrigins]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'f') {
        event.preventDefault();
        searchRef.current?.select();
      } else if (event.key === 'Escape') {
        setPreviewed(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showMatch = (found: TextRange[], index: number): void => {
    setCurrentMatch(index);
    setTarget(found[index] ?? null);
  };

  const step = (direction: 1 | -1): void => {
    if (matches.length > 0) {
      showMatch(matches, (currentMatch + direction + matches.length) % matches.length);
    }
  };

  const changeMode = (next: Mode): void => {
    setMode(next);
    setPreviewed(null); // Its place is another one there.
    setTarget(null);
    setCurrentMatch(0);
  };

  const changeTerm = (next: string): void => {
    setTerm(next);
    showMatch(findMatches(source, next), 0);
  };

  const preview = (external: ExternalUrl): void => {
    setPreviewed(external);
    setTarget({from: external.from, to: external.to}); // The narrower text wraps differently.
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="grid h-screen grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)]">
        <header className="col-span-full flex flex-col gap-2 border-b px-3 py-2">
          <Toolbar
            mode={mode}
            onModeChange={changeMode}
            term={term}
            onTermChange={changeTerm}
            searchRef={searchRef}
            currentMatch={matches.length === 0 ? -1 : currentMatch}
            matchCount={matches.length}
            onStep={step}
          />
          <ExternalContent
            externals={externals}
            indirectOrigins={indirectOrigins}
            onShow={({from, to}) => setTarget({from, to})}
          />
        </header>
        <SourceView
          source={source}
          externals={externals}
          previewed={previewed}
          matches={matches}
          currentMatch={currentMatch}
          target={target}
          onSelect={preview}
        />
        {previewed && (
          <Preview
            key={previewed.from}
            url={previewed.url}
            state={stateOf(previewed.url)}
            onClose={() => setPreviewed(null)}
            onOpenInBrowser={platform.openInBrowser}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
