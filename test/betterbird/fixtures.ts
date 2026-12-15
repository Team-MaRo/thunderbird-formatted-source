import type {Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {Buffer} from 'node:buffer';
import {once} from 'node:events';
import {createServer} from 'node:http';

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** A web server that remembers what was requested. Paths with "missing" are not found. */
export class TestServer {
  readonly requests: string[] = [];
  private readonly styleSheets = new Map<string, string>();

  private constructor(private readonly server: Server) {}

  static async start(): Promise<TestServer> {
    const server = createServer();
    const testServer = new TestServer(server);
    server.on('request', ({url = ''}, response) => {
      testServer.requests.push(url);
      const styleSheet = testServer.styleSheets.get(url);
      if (url.includes('missing')) {
        response.writeHead(404).end();
      } else if (styleSheet === undefined) {
        response.writeHead(200, {'Content-Type': 'image/png'}).end(Buffer.from(PIXEL, 'base64'));
      } else {
        response.writeHead(200, {'Content-Type': 'text/css'}).end(styleSheet);
      }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return testServer;
  }

  get host(): string {
    return `127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  get origin(): string {
    return `http://${this.host}`;
  }

  addStyleSheet(path: string, content: string): void {
    this.styleSheets.set(path, content);
  }

  stop(): void {
    this.server.close();
    this.server.closeAllConnections();
  }
}

/** A message as it is stored in a folder. Those with a higher number are newer, and listed last. */
export function message(number: number, html: string): string {
  return [
    'From - Tue Dec 15 12:00:00 2026',
    'From: Shop <shop@example.com>',
    `Subject: Message ${number}`,
    `Date: Tue, 15 Dec 2026 12:0${number}:00 +0100`,
    `Message-ID: <${number}@example.com>`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    '',
    html,
    '',
    '',
  ].join('\n');
}
