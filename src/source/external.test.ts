import {describe, expect, it} from 'vitest';
import {externalUrls, loadStates} from './external';

const paths = (html: string): string[] => externalUrls(html).map(({url, from, to}) => {
  expect(html.slice(from, to).replaceAll('&amp;', '&')).toBe(url);
  return url.replace('https://a.ch/', '');
});

describe('externalUrls', () => {
  it.each([
    ['an imported style sheet', '<style>@import url("https://a.ch/font.css?version=1");</style>', ['font.css?version=1']],
    ['an import without url()', '<style>@import "https://a.ch/font.css";</style>', ['font.css']],
    ['a background in a style sheet', '<style>td { background: url(\'https://a.ch/css.png\') }</style>', ['css.png']],
    ['a linked style sheet', '<link rel="stylesheet" href="https://a.ch/link.css">', ['link.css']],
    ['a background attribute', '<table background="https://a.ch/table.png">', ['table.png']],
    ['an inline background', '<td style="color: red; background: url(https://a.ch/inline.png)">', ['inline.png']],
    ['an image with an entity', '<img src="https://a.ch/i.png?a=1&amp;b=2" alt="https://a.ch/alt">', ['i.png?a=1&b=2']],
    ['an image without quotes', '<img src=https://a.ch/i.png>', ['i.png']],
    ['an image set', '<img srcset="https://a.ch/1x.png 1x, https://a.ch/2x.png 2x">', ['1x.png', '2x.png']],
  ])('finds %s', (_, html, expected) => {
    expect(paths(html)).toEqual(expected);
  });

  it.each([
    ['links', '<a href="https://a.ch">x</a>'],
    ['embedded images', '<img src="cid:1"><img src="data:image/png;base64,AA">'],
    ['comments for Outlook', '<!--[if mso]><img src="https://a.ch/x.png"><![endif]-->'],
  ])('ignores %s', (_, html) => {
    expect(paths(html)).toEqual([]);
  });
});

describe('loadStates', () => {
  const stateOf = loadStates([
    {url: 'https://a.ch/ok.png', state: 'loaded'},
    {url: 'https://a.ch/gone.png', state: 'missing'},
    {url: 'https://b.ch/x.png', state: 'blocked'},
    {url: 'https://d.ch/x.png', state: 'missing'},
  ], ['https://b.ch', 'https://d.ch']);

  it.each([
    ['https://a.ch/gone.png', 'missing'],
    ['https://a.ch/font.css', 'loaded'],
    ['https://b.ch/font.css', 'blocked'],
    ['https://d.ch/font.css', 'blocked'],
    ['https://d.ch/x.png', 'blocked'],
    ['https://c.ch/font.css', 'unknown'],
  ])('tells that %s is %s', (url, state) => {
    expect(stateOf(url)).toBe(state);
  });
});
