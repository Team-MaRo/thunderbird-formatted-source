import type {ChildProcess} from 'node:child_process';
import type {Socket} from 'node:net';
import {Buffer} from 'node:buffer';
import {spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {connect} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import process from 'node:process';
import {setTimeout as sleep} from 'node:timers/promises';

export const EXECUTABLE = process.env.BETTERBIRD ?? '/Applications/Betterbird.app/Contents/MacOS/betterbird';
const ADDON = join(import.meta.dirname, '../../formatted-source.xpi');
const ADDON_ID = 'formatted-source@d3strukt0r';
const PORT = 2899;

const PREFERENCES = {
  'app.update.enabled': false,
  'mail.account.account1.server': 'server1',
  'mail.accountmanager.accounts': 'account1',
  'mail.accountmanager.localfoldersserver': 'server1',
  'mail.provider.suppress_dialog_on_startup': true,
  'mail.server.server1.directory-rel': '[ProfD]Mail/Local Folders',
  'mail.server.server1.hostname': 'Local Folders',
  'mail.server.server1.name': 'Local Folders',
  'mail.server.server1.type': 'none',
  'mail.server.server1.userName': 'nobody',
  'mailnews.start_page.enabled': false,
  'marionette.port': PORT,
  // Everything except the test server leads nowhere.
  'network.proxy.http': '127.0.0.1',
  'network.proxy.http_port': 9,
  'network.proxy.no_proxies_on': '127.0.0.1',
  'network.proxy.ssl': '127.0.0.1',
  'network.proxy.ssl_port': 9,
  'network.proxy.type': 1,
};

/** Available to every script that runs in Betterbird. */
const HELPERS = `
  const window = Services.wm.getMostRecentWindow('mail:3pane');
  const tabmail = window.document.getElementById('tabmail');
  const wait = (time) => new Promise((resolve) => window.setTimeout(resolve, time));
  const until = async (condition) => {
    for (let attempt = 0; attempt < 200; attempt++) {
      const result = await condition();
      if (result) {
        return result;
      }
      await wait(50);
    }
    throw new Error('Timed out waiting for ' + condition);
  };
  const menuItem = (about) => about?.document.getElementById('formattedSourceMenuItem');
  const message = () => tabmail.currentAboutMessage;
  const rowOf = (number) => {
    const {gDBView} = tabmail.tabInfo[0].chromeBrowser.contentWindow;
    const subjects = Array.from({length: gDBView.rowCount}, (_, row) => gDBView.getMsgHdrAt(row).subject);
    return subjects.indexOf('Message ' + number);
  };
  const viewerTab = () => {
    const tab = tabmail.currentTabInfo;
    return tab.browser?.currentURI.spec.includes('viewer.html') && tab;
  };
`;

/** A hidden Betterbird with a profile of its own, driven through Marionette. */
export class Betterbird {
  private received = '';
  private lastId = 0;
  private readonly waiting = new Map<number, {resolve: (value: unknown) => void; reject: (error: Error) => void}>();

  private socket?: Socket;

  private constructor(private readonly profile: string, private readonly process: ChildProcess) {}

  static async start(messages: string[], preferences: Record<string, unknown> = {}): Promise<Betterbird> {
    const profile = mkdtempSync(join(tmpdir(), 'formatted-source-'));
    mkdirSync(join(profile, 'Mail/Local Folders'), {recursive: true});
    writeFileSync(join(profile, 'Mail/Local Folders/Test'), messages.join(''));
    writeFileSync(join(profile, 'user.js'), Object.entries({...PREFERENCES, ...preferences})
      .map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});\n`)
      .join(''));

    const child = spawn(
      EXECUTABLE,
      ['--headless', '--no-remote', '--marionette', '--remote-allow-system-access', '--profile', profile],
      {stdio: ['ignore', 'ignore', 'pipe'], env: {...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1'}},
    );
    const betterbird = new Betterbird(profile, child);
    try {
      await betterbird.prepare(messages.length);
    } catch (error) {
      await betterbird.stop();
      throw error;
    }
    return betterbird;
  }

  /** Runs a script in Betterbird itself. */
  async run<Result = void>(script: string, ...args: unknown[]): Promise<Result> {
    const {value} = await this.send('WebDriver:ExecuteAsyncScript', {
      script: `
        const done = arguments[arguments.length - 1];
        (async (...args) => {${HELPERS} ${script}})(...arguments)
          .then((value) => done({value}), (error) => done({error: String(error)}));
      `,
      args,
      newSandbox: false,
      sandbox: 'system',
    }) as {value: {value: Result; error?: string}};
    if (value.error !== undefined) {
      throw new Error(value.error);
    }
    return value.value;
  }

  /** Runs a script in the open viewer, with `document` and `window` of the page. */
  async runInViewer<Result = void>(script: string): Promise<Result> {
    return this.run<Result>(`
      const {browser} = await until(viewerTab);
      const id = 'result' + Math.random();
      const result = await new Promise((resolve) => {
        browser.messageManager.addMessageListener(id, ({data}) => resolve(data));
        browser.messageManager.loadFrameScript('data:,' + encodeURIComponent(\`
          (async (document, window) => {\${args[0]}})(content.document, content)
            .then((value) => ({value}), (error) => ({error: String(error)}))
            .then((result) => sendAsyncMessage('\${id}', result));
        \`), false);
      });
      if (result.error !== undefined) {
        throw new Error(result.error);
      }
      return result.value;
    `, script);
  }

  /** Displays a message, by its number. */
  async select(number: number): Promise<void> {
    await this.run(`
      tabmail.switchToTab(0);
      const pane = tabmail.currentAbout3Pane;
      pane.threadTree.selectedIndex = -1;
      pane.threadTree.selectedIndex = rowOf(args[0]);
      await until(() => message()?.gMessage?.subject === 'Message ' + args[0] && message().msgLoaded);
      await wait(300);
    `, number);
  }

  /** Opens the source of the displayed message through the menu. */
  async openSource(): Promise<void> {
    await this.run(`
      const count = tabmail.tabInfo.length;
      menuItem(message()).doCommand();
      await until(() => tabmail.tabInfo.length > count && viewerTab());
    `);
    await this.waitForViewer();
  }

  async waitForViewer(): Promise<void> {
    await this.runInViewer(`
      for (let attempt = 0; attempt < 400; attempt++) {
        if (document.querySelector('.cm-content')?.textContent) {
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 25));
      }
      throw new Error('The viewer stayed empty: ' + document.body?.textContent);
    `);
  }

  async allow(origin: string): Promise<void> {
    await this.run(`
      const principal = Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI(args[0]), {});
      Services.perms.addFromPrincipal(principal, 'image', Services.perms.ALLOW_ACTION);
    `, origin);
  }

  async setAddonEnabled(enabled: boolean): Promise<void> {
    await this.run(`
      const {AddonManager} = ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');
      const addon = await AddonManager.getAddonByID('${ADDON_ID}');
      await (args[0] ? addon.enable() : addon.disable());
      await wait(500);
    `, enabled);
  }

  async stopBackground(): Promise<void> {
    await this.run(`await WebExtensionPolicy.getByID('${ADDON_ID}').extension.terminateBackground();`);
  }

  async closeTabs(): Promise<void> {
    await this.run('while (tabmail.tabInfo.length > 1) { tabmail.closeTab(tabmail.tabInfo[1]); }');
  }

  async screenshot(path: string): Promise<void> {
    const {value} = await this.send('WebDriver:TakeScreenshot', {full: false}) as {value: string};
    writeFileSync(path, value, 'base64');
  }

  async stop(): Promise<void> {
    this.socket?.destroy();
    this.process.kill('SIGKILL');
    await sleep(500);
    rmSync(this.profile, {recursive: true, force: true, maxRetries: 5});
  }

  private async prepare(messageCount: number): Promise<void> {
    this.socket = await connectTo(PORT, this.process);
    this.socket.setEncoding('latin1');
    this.socket.on('data', (data: Buffer | string) => this.receive(data.toString()));
    await this.send('WebDriver:NewSession', {capabilities: {}});
    await this.send('Marionette:SetContext', {value: 'chrome'});
    await this.send('WebDriver:SetTimeouts', {script: 30_000});
    await this.send('Addon:Install', {path: ADDON, temporary: false});
    await this.run(`
      const {MailServices} = ChromeUtils.importESModule('resource:///modules/MailServices.sys.mjs');
      const pane = await until(() => tabmail.currentAbout3Pane);
      await until(() => pane.displayFolder && pane.threadTree);
      const folder = MailServices.accounts.localFoldersServer.rootFolder.getChildNamed('Test');
      pane.displayFolder(folder.URI);
      await until(() => pane.gDBView?.rowCount === ${messageCount});
    `);
  }

  private async send(name: string, parameters: object): Promise<unknown> {
    const id = ++this.lastId;
    const message = JSON.stringify([0, id, name, parameters]).replace(/[^\0-\x7F]/g, (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
    const {promise, resolve, reject} = Promise.withResolvers<unknown>();
    this.waiting.set(id, {resolve, reject});
    this.socket?.write(`${message.length}:${message}`);
    return promise;
  }

  // Every message is its length in bytes, a colon and JSON.
  private receive(data: string): void {
    this.received += data;
    for (;;) {
      const colon = this.received.indexOf(':');
      const end = colon + 1 + Number(this.received.slice(0, colon));
      if (colon === -1 || this.received.length < end) {
        return;
      }
      const message = JSON.parse(Buffer.from(this.received.slice(colon + 1, end), 'latin1').toString()) as
        | [type: 1, id: number, error: {message: string} | null, result: unknown]
        | object;
      this.received = this.received.slice(end);
      if (Array.isArray(message)) {
        const [, id, error, result] = message;
        const {resolve, reject} = this.waiting.get(id) ?? {};
        this.waiting.delete(id);
        if (error) {
          reject?.(new Error(error.message));
        } else {
          resolve?.(result);
        }
      }
    }
  }
}

async function connectTo(port: number, child: ChildProcess): Promise<Socket> {
  let output = '';
  child.stderr?.on('data', (data: Buffer) => output += data.toString());
  child.once('error', (error) => output += error.message);

  for (let attempt = 0; attempt < 200 && child.exitCode === null && child.pid !== undefined; attempt++) {
    const socket = connect(port, '127.0.0.1');
    const connected = await new Promise<boolean>((resolve) => {
      socket.once('connect', () => resolve(true));
      socket.once('error', () => resolve(false));
    });
    if (connected) {
      return socket;
    }
    await sleep(250);
  }
  throw new Error(`Betterbird did not start: ${EXECUTABLE}\n${output}`);
}
