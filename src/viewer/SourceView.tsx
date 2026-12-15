import type {ReactElement} from 'react';
import type {TextRange} from './extensions';
import type {SourceDocument} from '~/source/document';
import type {ExternalUrl, LoadState} from '~/source/external';
import {EditorView} from '@codemirror/view';
import {useEffect, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {hostOf} from '~/source/external';
import {createState, externalMarks, foldAttachments, markExternals, markMatches, markPreview, matchMarks, previewMark, unfoldAt} from './extensions';

interface Props {
  source: SourceDocument;
  externals: (ExternalUrl & {state: LoadState})[];
  previewed: TextRange | null;
  matches: TextRange[];
  currentMatch: number;
  /** Scrolled into view whenever this is a new object. */
  target: TextRange | null;
  onSelect: (external: ExternalUrl) => void;
}

export function SourceView(props: Props): ReactElement {
  const {source, externals, previewed, matches, currentMatch, target, onSelect} = props;
  const {t} = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(null);

  useEffect(() => {
    const editor = new EditorView({parent: containerRef.current ?? undefined});
    viewRef.current = editor;
    return () => editor.destroy();
  }, []);

  useEffect(() => {
    const state = createState(source, ({type, size}) => t('attachment', {type, size: Math.ceil(size / 1024)}));
    viewRef.current?.setState(state);
    viewRef.current?.dispatch({effects: foldAttachments(source)});
  }, [source, t]);

  // The marks belong to a state, so a new source needs them again.
  useEffect(() => {
    const titled = externals.map((external) => {
      const title = t(`state.${external.state}`, {host: hostOf(external.url)});
      return {...external, title};
    });
    viewRef.current?.dispatch({effects: externalMarks.reconfigure(markExternals(titled))});
  }, [source, externals, t]);

  useEffect(() => {
    viewRef.current?.dispatch({effects: previewMark.reconfigure(markPreview(previewed))});
  }, [source, previewed]);

  useEffect(() => {
    viewRef.current?.dispatch({effects: matchMarks.reconfigure(markMatches(matches, currentMatch))});
  }, [source, matches, currentMatch]);

  useEffect(() => {
    if (target && viewRef.current) {
      viewRef.current.dispatch({effects: [...unfoldAt(viewRef.current, target), EditorView.scrollIntoView(target.from, {y: 'center'})]});
    }
  }, [target]);

  const handleClick = ({target: element}: {target: EventTarget}): void => {
    const index = (element as Element).closest('[data-external]')?.getAttribute('data-external');
    const external = externals[Number(index ?? -1)];
    if (external && getSelection()?.isCollapsed !== false) {
      onSelect(external);
    }
  };

  return <div ref={containerRef} className="min-h-0 min-w-0" onClick={handleClick} />;
}
