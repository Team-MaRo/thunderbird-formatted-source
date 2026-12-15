import type {Extension, Range} from '@codemirror/state';
import type {Part, SourceDocument} from '~/source/document';
import type {ExternalUrl, LoadState} from '~/source/external';
import {defaultKeymap} from '@codemirror/commands';
import {codeFolding, foldedRanges, foldEffect, foldGutter, HighlightStyle, syntaxHighlighting, unfoldEffect} from '@codemirror/language';
import {SearchCursor} from '@codemirror/search';
import {Compartment, EditorState, Text} from '@codemirror/state';
import {Decoration, EditorView, keymap, lineNumbers} from '@codemirror/view';
import {tags} from '@lezer/highlight';
import {mailLanguage} from '~/source/language';

export interface TextRange {
  from: number;
  to: number;
}

const HEADER_NAME = /^[^\s:]+:/gm;

const highlightStyle = HighlightStyle.define([
  {tag: [tags.tagName, tags.keyword, tags.definitionKeyword], color: 'var(--color-tag)'},
  {tag: [tags.attributeName, tags.propertyName], color: 'var(--color-attribute)'},
  {tag: [tags.attributeValue, tags.string, tags.number, tags.color, tags.unit, tags.atom, tags.character, tags.modifier, tags.url], color: 'var(--color-string)'},
  {tag: [tags.comment, tags.meta], color: 'var(--color-muted-foreground)'},
]);

const theme = EditorView.theme({
  '&': {height: '100%', fontSize: '12px'},
  '&.cm-focused': {outline: 'none'},
  '.cm-scroller': {fontFamily: 'var(--font-mono)', lineHeight: '1.5'},
  '.cm-gutters': {backgroundColor: 'transparent', border: 'none', color: 'var(--color-muted-foreground)'},
  '.cm-foldPlaceholder': {backgroundColor: 'transparent', border: '1px solid var(--color-border)', color: 'var(--color-muted-foreground)', padding: '0 4px'},
  '.source-header': {color: 'var(--color-header)'},
  '.source-structure': {color: 'var(--color-muted-foreground)'},
  '.source-external': {cursor: 'pointer'},
  '.source-blocked': {backgroundColor: 'var(--color-blocked-surface)'},
  '.source-missing': {backgroundColor: 'var(--color-missing-surface)'},
  '.source-loaded': {backgroundColor: 'var(--color-loaded-surface)'},
  '.source-unknown': {backgroundColor: 'var(--color-unknown-surface)'},
  '.source-previewed, .source-previewed *': {backgroundColor: '#2563eb', color: '#fff'},
  '.source-match, .source-match *': {backgroundColor: '#fde047', color: '#000'},
  '.source-current-match, .source-current-match *': {backgroundColor: '#f97316', color: '#000'},
});

/** The marks that change while a document is shown. The later ones win. */
export const externalMarks = new Compartment();
export const previewMark = new Compartment();
export const matchMarks = new Compartment();

type AttachmentLabel = (attachment: NonNullable<Part['attachment']>) => string;

export function createState(source: SourceDocument, attachmentLabel: AttachmentLabel): EditorState {
  return EditorState.create({
    doc: source.text,
    extensions: [
      EditorState.readOnly.of(true),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({spellcheck: 'false'}),
      keymap.of(defaultKeymap),
      lineNumbers(),
      foldGutter(),
      codeFolding({
        preparePlaceholder: (_state, {from}) => {
          const attachment = source.parts.find((part) => part.from === from)?.attachment;
          return attachment ? attachmentLabel(attachment) : '…';
        },
        placeholderDOM: (_view, onclick, label: string) => {
          const placeholder = document.createElement('button');
          placeholder.className = 'cm-foldPlaceholder';
          placeholder.textContent = label;
          placeholder.addEventListener('click', onclick);
          return placeholder;
        },
      }),
      matchMarks.of([]),
      previewMark.of([]),
      externalMarks.of([]),
      source.mode === 'raw' ? [] : mailLanguage(source.parts),
      syntaxHighlighting(highlightStyle),
      EditorView.decorations.of(Decoration.set(structureMarks(source), true)),
      theme,
    ],
  });
}

function structureMarks({text, parts}: SourceDocument): Range<Decoration>[] {
  const headerName = Decoration.mark({class: 'source-header'});
  const structure = Decoration.mark({class: 'source-structure'});
  return parts.filter(({from, to}) => to > from).flatMap(({kind, from, to}) => {
    if (kind === 'structure') {
      return [structure.range(from, to)];
    }
    if (kind === 'headers') {
      const names = [...text.slice(from, to).matchAll(HEADER_NAME)];
      return names.map(({0: name, index}) => headerName.range(from + index, from + index + name.length));
    }
    return [];
  });
}

/** Attachments start folded, up to the line break before the next boundary. */
export function foldAttachments({mode, parts}: SourceDocument) {
  return mode === 'raw'
    ? []
    : parts.filter(({kind, from, to}) => kind === 'attachment' && to > from).map(({from, to}) => foldEffect.of({from, to}));
}

export function unfoldAt({state}: EditorView, {from, to}: TextRange) {
  const effects: ReturnType<typeof unfoldEffect.of>[] = [];
  foldedRanges(state).between(from, to, (foldFrom, foldTo) => {
    effects.push(unfoldEffect.of({from: foldFrom, to: foldTo}));
  });
  return effects;
}

export function findMatches({text}: SourceDocument, term: string): TextRange[] {
  if (term === '') {
    return [];
  }
  const cursor = new SearchCursor(Text.of(text.split('\n')), term, 0, text.length, (part) => part.toLowerCase());
  return [...cursor].map(({from, to}) => ({from, to}));
}

export function markExternals(externals: (ExternalUrl & {state: LoadState; title: string})[]): Extension {
  return EditorView.decorations.of(Decoration.set(externals.map(({from, to, state, title}, index) =>
    Decoration.mark({
      class: `source-external source-${state}`,
      attributes: {title, 'data-external': String(index)},
    }).range(from, to))));
}

export function markPreview(range: TextRange | null): Extension {
  return range ? EditorView.decorations.of(Decoration.set(Decoration.mark({class: 'source-previewed'}).range(range.from, range.to))) : [];
}

export function markMatches(matches: TextRange[], current: number): Extension {
  const match = Decoration.mark({class: 'source-match'});
  const currentMatch = Decoration.mark({class: 'source-current-match'});
  return EditorView.decorations.of(Decoration.set(matches.map(({from, to}, index) =>
    (index === current ? currentMatch : match).range(from, to))));
}
