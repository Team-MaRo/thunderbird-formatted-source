import type {SourceDocument} from './document';
import {htmlParser} from './language';

const SOURCE_ATTRIBUTES = ['src', 'srcset', 'background', 'poster'];
const URL_PATTERN = /https?:\/\/[^\s"'<>]+/dgi;
const CSS_URL_PATTERN = /(?:url\(|@import)\s*(?:["']|&quot;)?(https?:\/\/[^\s"')]+?)(?=&quot;|["')\s;]|$)/dgi;

export const LOAD_STATES = ['blocked', 'missing', 'loaded', 'unknown'] as const;
export type LoadState = typeof LOAD_STATES[number];

export interface ImageState {
  url: string;
  state: Exclude<LoadState, 'unknown'>;
}

/** An address in the shown text. */
export interface ExternalUrl {
  url: string;
  from: number;
  to: number;
}

export function findExternalUrls({text, mode, parts}: SourceDocument): ExternalUrl[] {
  if (mode === 'raw') {
    return [];
  }
  return parts.filter(({kind}) => kind === 'html').flatMap((part) => {
    const urls = externalUrls(text.slice(part.from, part.to));
    return urls.map(({url, from, to}) => ({url, from: part.from + from, to: part.from + to}));
  });
}

/**
 * Finds the addresses a mail client would load by itself. Links and conditional comments, which only
 * Outlook reads, are not among them.
 */
export function externalUrls(html: string): ExternalUrl[] {
  const urls: ExternalUrl[] = [];
  let tag = '';
  let attribute = '';

  const collect = (from: number, to: number, pattern: RegExp): void => {
    for (const {0: match, indices} of html.slice(from, to).matchAll(pattern)) {
      const [start, end] = indices?.[1] ?? indices?.[0] ?? [0, match.length];
      urls.push({url: html.slice(from + start, from + end).replaceAll('&amp;', '&'), from: from + start, to: from + end});
    }
  };

  htmlParser.parse(html).iterate({
    enter({name, from, to}) {
      switch (name) {
        case 'TagName':
          tag = html.slice(from, to).toLowerCase();
          return true;
        case 'AttributeName':
          attribute = html.slice(from, to).toLowerCase();
          return true;
        case 'AttributeValue':
        case 'UnquotedAttributeValue':
          if (SOURCE_ATTRIBUTES.includes(attribute) || (tag === 'link' && attribute === 'href')) {
            collect(from, to, URL_PATTERN);
          } else if (attribute === 'style') {
            collect(from, to, CSS_URL_PATTERN);
          }
          return false;
        case 'ImportStatement':
        case 'CallLiteral':
          collect(from, to, CSS_URL_PATTERN);
          return false;
        default:
          return true;
      }
    },
  });
  return urls;
}

/**
 * Tells for every address whether it was loaded. Only images report that themselves. The mail client
 * blocks per origin, so anything else is blocked with its origin, or loaded like an image from there.
 */
export function loadStates(images: ImageState[], blockedOrigins: string[]): (url: string) => LoadState {
  // Since version 153, a blocked image cannot be told from a missing one by itself.
  const byUrl = new Map<string, LoadState>(images.map(({url, state}) => {
    const isBlocked = state === 'missing' && blockedOrigins.includes(URL.parse(url)?.origin ?? '');
    return [url, isBlocked ? 'blocked' : state];
  }));
  const byOrigin = new Map<string | undefined, LoadState>(blockedOrigins.map((origin) => [origin, 'blocked']));
  for (const {url, state} of images) {
    const origin = URL.parse(url)?.origin;
    if (byOrigin.get(origin) !== 'blocked') {
      byOrigin.set(origin, state === 'blocked' ? 'blocked' : 'loaded');
    }
  }
  return (url) => {
    const parsed = URL.parse(url);
    return byUrl.get(parsed?.href ?? url) ?? byOrigin.get(parsed?.origin) ?? 'unknown';
  };
}

export function hostOf(url: string): string {
  return URL.parse(url)?.host ?? url;
}
