import type {Segment} from './parse';
import {Buffer} from 'node:buffer';
import {describe, expect, it} from 'vitest';
import {parseSource} from './parse';

const lines = (...text: string[]): string => Buffer.from(text.join('\r\n'), 'utf8').toString('latin1');
const joinRaw = (segments: Segment[]): string => segments.map(({raw}) => raw).join('');
const find = (segments: Segment[], kind: Segment['kind']): Segment | undefined => segments.find((segment) => segment.kind === kind);

const newsletter = lines(
  'Subject: Deals',
  'Content-Type: multipart/mixed;',
  ' boundary="outer=1"',
  '',
  'This is a multi-part message.',
  '--outer=1',
  'Content-Type: multipart/alternative; boundary=inner',
  '',
  '--inner',
  'Content-Type: text/plain; charset=utf-8',
  'Content-Transfer-Encoding: quoted-printable',
  '',
  'Howe=',
  'ver, gr=C3=BCezi=20',
  '--inner',
  'Content-Type: text/html; charset=utf-8',
  'Content-Transfer-Encoding: quoted-printable',
  '',
  '<h1 style=3D"fo=',
  'nt-size: 29px">END THE YEAR</h1>',
  '--inner--',
  '',
  '--outer=1',
  'Content-Type: image/png; name="a.png"',
  'Content-Transfer-Encoding: base64',
  '',
  'iVBORw0KGgo=',
  '--outer=1--',
  '',
);

describe('parseSource', () => {
  it('keeps the whole source, in order', () => {
    expect(joinRaw(parseSource(newsletter))).toBe(newsletter);
  });

  it('decodes text parts and leaves headers and boundaries alone', () => {
    const segments = parseSource(newsletter);
    expect(find(segments, 'text')?.text).toBe('However, grüezi ');
    expect(find(segments, 'html')?.text).toBe('<h1 style="font-size: 29px">END THE YEAR</h1>');
    expect(find(segments, 'attachment')?.type).toBe('image/png');
    expect(segments.filter(({kind}) => kind === 'structure').map(({raw}) => raw.trim())).toEqual(
      ['This is a multi-part message.', '--outer=1', '--inner', '--inner', '--inner--', '--outer=1', '--outer=1--'],
    );
  });

  it('decodes base64 text and other charsets', () => {
    const html = Buffer.from('<p>Zürich</p>', 'latin1').toString('base64');
    const message = lines('Content-Type: text/html; charset="iso-8859-1"', 'Content-Transfer-Encoding: BASE64', '', html, '');
    expect(find(parseSource(message), 'html')?.text).toBe('<p>Zürich</p>');
  });

  it.each([
    ['unknown', lines('Content-Type: text/plain; charset=nonsense', '', 'grüezi')],
    ['wrong', 'Content-Type: text/plain; charset=utf-8\n\ngr\xFCezi'],
  ])('falls back when the charset is %s', (_, message) => {
    expect(find(parseSource(message), 'text')?.text).toBe('grüezi');
  });

  it('follows forwarded messages', () => {
    const segments = parseSource(lines(
      'Content-Type: message/rfc822',
      '',
      'Subject: inner',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'a=3Db',
    ));
    expect(segments.map(({kind}) => kind)).toEqual(['headers', 'headers', 'text']);
    expect(segments.at(-1)?.text).toBe('a=b');
  });

  it.each([
    ['empty', ''],
    ['without a body', 'Subject: only headers'],
    ['multipart without a boundary', lines('Content-Type: multipart/mixed', '', 'x')],
    ['with an empty part and no end', lines('Content-Type: multipart/mixed; boundary=a', '', '--a', '--a', '', 'no end')],
  ])('keeps a message that is %s', (_, message) => {
    expect(joinRaw(parseSource(message))).toBe(message);
  });
});
