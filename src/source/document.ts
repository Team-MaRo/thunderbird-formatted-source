import type {Segment} from './parse';
import beautify from 'js-beautify';
import {decodeCharset} from './parse';

export const MODES = ['formatted', 'decoded', 'raw'] as const;
export type Mode = typeof MODES[number];

/** A segment's place in the shown text. */
export interface Part {
  kind: Segment['kind'];
  from: number;
  to: number;
  /** Only of attachments: their content type and encoded size in bytes. */
  attachment?: {type: string; size: number};
}

export interface SourceDocument {
  text: string;
  mode: Mode;
  parts: Part[];
}

export function buildDocument(segments: Segment[], mode: Mode): SourceDocument {
  const parts: Part[] = [];
  let text = '';
  for (const segment of segments) {
    const from = text.length;
    text += segmentText(segment, mode);
    parts.push({
      kind: segment.kind,
      from,
      to: text.length,
      ...(segment.kind === 'attachment' && {attachment: {type: segment.type ?? '', size: segment.raw.length}}),
    });
  }
  return {text, mode, parts};
}

function segmentText({kind, raw, text}: Segment, mode: Mode): string {
  if (mode === 'raw' || text === undefined) {
    return decodeCharset(raw);
  }
  if (mode === 'formatted' && kind === 'html') {
    return `${beautify.html(text, {indent_size: 2, wrap_line_length: 0, max_preserve_newlines: 1})}\n`;
  }
  return text;
}
