export interface Segment {
  kind: 'headers' | 'structure' | 'text' | 'html' | 'attachment';
  /** As in the message, one character per byte. */
  raw: string;
  /** The decoded content of text and HTML. */
  text?: string;
  /** The content type of an attachment. */
  type?: string;
}

/**
 * Splits a raw message into segments, in the order of the source. Joining every segment's `raw`
 * gives back the message.
 *
 * @param message the message as a binary string, one character per byte
 */
export function parseSource(message: string): Segment[] {
  return parseEntity(message, 'text/plain');
}

function parseEntity(entity: string, defaultType: string): Segment[] {
  const end = /^\r?\n|\r?\n\r?\n/.exec(entity);
  const bodyStart = end ? end.index + end[0].length : entity.length;
  const headers = entity.slice(0, bodyStart);
  const body = entity.slice(bodyStart);

  const contentType = header(headers, 'content-type');
  const type = /^[^\s;]+\/[^\s;]+/.exec(contentType)?.[0].toLowerCase() ?? defaultType;
  const segments: Segment[] = [{kind: 'headers', raw: headers}];

  const boundary = parameter(contentType, 'boundary');
  if (type.startsWith('multipart/') && boundary !== undefined) {
    const partType = type === 'multipart/digest' ? 'message/rfc822' : 'text/plain';
    return [...segments, ...parseMultipart(body, boundary, partType)];
  }

  const encoding = header(headers, 'content-transfer-encoding').trim().toLowerCase();
  if (type === 'message/rfc822' && !['quoted-printable', 'base64'].includes(encoding)) {
    return [...segments, ...parseEntity(body, 'text/plain')];
  }
  if (!type.startsWith('text/')) {
    return [...segments, {kind: 'attachment', raw: body, type}];
  }
  return [...segments, {
    kind: type === 'text/html' ? 'html' : 'text',
    raw: body,
    text: decodeCharset(decodeTransfer(body, encoding), parameter(contentType, 'charset')),
  }];
}

function parseMultipart(body: string, boundary: string, defaultType: string): Segment[] {
  const delimiter = new RegExp(`(?:^|\\r?\\n)--${RegExp.escape(boundary)}(--)?[ \\t]*(?=\\r?\\n|$)`, 'g');
  const segments: Segment[] = [];
  let position = 0;
  let inPart = false;

  for (const match of body.matchAll(delimiter)) {
    const start = Math.max(position, match.index); // An empty part shares its line break with both boundaries
    const content = body.slice(position, start);
    segments.push(...(inPart ? parseEntity(content, defaultType) : [{kind: 'structure', raw: content} as const]));

    const lineEnd = /^\r?\n/.exec(body.slice(match.index + match[0].length))?.[0] ?? '';
    position = match.index + match[0].length + lineEnd.length;
    segments.push({kind: 'structure', raw: body.slice(start, position)});
    inPart = match[1] === undefined;
    if (!inPart) {
      break;
    }
  }

  const rest = body.slice(position);
  segments.push(...(inPart ? parseEntity(rest, defaultType) : [{kind: 'structure', raw: rest} as const]));
  return segments.filter(({raw}) => raw !== '');
}

function header(headers: string, name: string): string {
  const unfolded = headers.replace(/\r?\n[ \t]+/g, ' ');
  return new RegExp(`^${name}:[ \\t]*(.*?)\\r?$`, 'im').exec(unfolded)?.[1] ?? '';
}

function parameter(value: string, name: string): string | undefined {
  const match = new RegExp(`;\\s*${name}\\s*=\\s*(?:"([^"]*)"|([^\\s;]+))`, 'i').exec(value);
  return match?.[1] ?? match?.[2];
}

function decodeTransfer(body: string, encoding: string): string {
  if (encoding === 'quoted-printable') {
    return body
      .replace(/[ \t]+(?=\r?\n|$)/g, '')
      .replace(/=\r?\n/g, '')
      .replace(/=([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
  }
  if (encoding === 'base64') {
    try {
      return atob(body.replace(/[^a-z0-9+/]/gi, ''));
    } catch {
      return body;
    }
  }
  return body;
}

export function decodeCharset(binary: string, charset = 'utf-8'): string {
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  for (const label of [charset, 'utf-8']) {
    try {
      return new TextDecoder(label, {fatal: true}).decode(bytes).replace(/\r\n/g, '\n');
    } catch {
      // Unknown or wrong charset: try the next one.
    }
  }
  return new TextDecoder('windows-1252').decode(bytes).replace(/\r\n/g, '\n');
}
