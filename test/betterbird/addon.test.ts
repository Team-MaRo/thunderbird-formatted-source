import process from 'node:process';
import {afterAll, afterEach, beforeAll, describe, expect, it} from 'vitest';
import {Betterbird, EXECUTABLE} from './betterbird';
import {message, TestServer} from './fixtures';

const TITLE = 'return document.title;';
const HIGHLIGHTED = `return [...document.querySelectorAll('[data-external]')].map(({className, textContent}) =>
  className.match(/source-(blocked|missing|loaded|unknown)/)[1] + ' ' + textContent);`;
const SUMMARY = `return [...document.querySelectorAll('header [data-size=sm], header span[tabindex]')]
  .map((element) => element.textContent);`;

describe('the add-on', () => {
  let betterbird: Betterbird;
  let allowed: TestServer;
  let blocked: TestServer;
  let fonts: TestServer;

  beforeAll(async () => {
    [allowed, blocked, fonts] = await Promise.all([TestServer.start(), TestServer.start(), TestServer.start()]);
    allowed.addStyleSheet('/fonts.css', `@import "${fonts.origin}/css?family=Roboto";`);
    betterbird = await Betterbird.start([
      message(1, '<p>one</p>'),
      message(2, `<table background="${blocked.origin}/background.png"><tr><td>
        <img src="${allowed.origin}/logo.png"><img src="${allowed.origin}/missing.png">
        <img src="${blocked.origin}/facebook.png"></td></tr></table>`),
      message(3, `<style>@import url("${allowed.origin}/fonts.css");</style><img src="${allowed.origin}/logo.png">`),
      message(4, `<table>${'<tr><td style="padding: 0; color: #fff" class="x">row</td></tr>'.repeat(8000)}</table>`),
    ]);
    await betterbird.allow(allowed.origin);
  });

  afterEach(async () => betterbird?.closeTabs());

  afterAll(async () => {
    await betterbird?.stop();
    [allowed, blocked, fonts].forEach((server) => server?.stop());
  });

  it('adds its entry below View Source', async () => {
    await betterbird.select(1);
    const entry = 'return message().document.getElementById("viewSourceMenuItem").nextElementSibling.label;';
    expect(await betterbird.run(entry)).toBe('View Formatted Source');
  });

  it('opens the source of the displayed message', async () => {
    await betterbird.select(2);
    await betterbird.openSource();
    expect(await betterbird.runInViewer(TITLE)).toBe('Message 2 – Formatted Source');
  });

  it('works in a tab of its own', async () => {
    await betterbird.run(`
      const header = tabmail.currentAbout3Pane.gDBView.getMsgHdrAt(rowOf(1));
      tabmail.openTab('mailMessageTab', {messageURI: header.folder.getUriForMsg(header), background: false});
      await until(() => message()?.msgLoaded && menuItem(message()));
    `);
    await betterbird.openSource();
    expect(await betterbird.runInViewer(TITLE)).toBe('Message 1 – Formatted Source');
  });

  it('works in a window of its own', async () => {
    await betterbird.run(`
      const {MailUtils} = ChromeUtils.importESModule('resource:///modules/MailUtils.sys.mjs');
      MailUtils.openMessageInNewWindow(tabmail.currentAbout3Pane.gDBView.getMsgHdrAt(rowOf(1)));
      const messageWindow = await until(() => Services.wm.getMostRecentWindow('mail:messageWindow'));
      const about = await until(() => messageWindow.messageBrowser?.contentWindow);
      (await until(() => about.msgLoaded && menuItem(about))).doCommand();
      await until(viewerTab);
      messageWindow.close();
    `);
    await betterbird.waitForViewer();
    expect(await betterbird.runInViewer(TITLE)).toBe('Message 1 – Formatted Source');
  });

  it('opens with the shortcut', async () => {
    await betterbird.select(1);
    await betterbird.run(`
      const key = window.document.querySelector('[id^="ext-keyset-id-formatted-source"] key');
      key.doCommand();
      await until(viewerTab);
    `);
    await betterbird.waitForViewer();
    expect(await betterbird.runInViewer(TITLE)).toBe('Message 1 – Formatted Source');
  });

  it('still opens after its background page was put to sleep', async () => {
    await betterbird.select(1);
    await betterbird.stopBackground();
    await betterbird.openSource();
    expect(await betterbird.runInViewer(TITLE)).toBe('Message 1 – Formatted Source');
  });

  it('removes its entry when it is switched off', async () => {
    await betterbird.select(1);
    await betterbird.setAddonEnabled(false);
    expect(await betterbird.run('return Boolean(menuItem(message()));')).toBe(false);
    await betterbird.setAddonEnabled(true);
    expect(await betterbird.run('return Boolean(menuItem(message()));')).toBe(true);
  });

  it('tells what was blocked, and loads it only when asked', async () => {
    await betterbird.select(2);
    await betterbird.openSource();
    await expect.poll(async () => betterbird.runInViewer(HIGHLIGHTED)).toEqual([
      `blocked ${blocked.origin}/background.png`,
      `loaded ${allowed.origin}/logo.png`,
      `missing ${allowed.origin}/missing.png`,
      `blocked ${blocked.origin}/facebook.png`,
    ]);

    await betterbird.runInViewer(`[...document.querySelectorAll('[data-external]')].at(-1).click();`);
    await betterbird.runInViewer('await new Promise((resolve) => window.setTimeout(resolve, 500));');
    expect(blocked.requests).toEqual([]);

    await betterbird.runInViewer(`
      [...document.querySelectorAll('aside button')].find((button) => button.textContent === 'Load image').click();
      await new Promise((resolve) => window.setTimeout(resolve, 500));
    `);
    expect(blocked.requests).toEqual(['/facebook.png']);
    expect(await betterbird.runInViewer('return document.querySelector("aside").textContent;')).toContain('1 × 1 pixels');
  });

  it('cannot send data anywhere', async () => {
    await betterbird.select(2);
    await betterbird.openSource();
    allowed.requests.length = 0;
    expect(await betterbird.runInViewer(`return window.fetch('${allowed.origin}/fetch', {mode: 'no-cors'})
      .then(() => 'sent', () => 'refused');`)).toBe('refused');
    expect(await betterbird.runInViewer(`return new window.WebSocket('ws://${allowed.host}/socket').readyState;`)
      .catch(() => 'refused')).toBe('refused');
    expect(allowed.requests).toEqual([]);
  });

  // Thunderbird loads no external style sheets.
  it.runIf(EXECUTABLE.endsWith('betterbird'))('lists a source that only a loaded style sheet asks for', async () => {
    await betterbird.select(3);
    await betterbird.openSource();
    await expect.poll(async () => betterbird.runInViewer(SUMMARY)).toEqual([
      `${allowed.host}: 2 loaded`,
      `${fonts.host}: blocked, not in the source`,
    ]);
    expect(fonts.requests).toEqual([]);
  });

  // About half a second on a fast machine; GitHub's are slower.
  it('opens a message with 590,000 characters without a noticeable wait', async () => {
    await betterbird.select(4);
    const start = performance.now();
    await betterbird.openSource();
    const duration = performance.now() - start;
    expect(duration).toBeLessThan(process.env.CI === undefined ? 1000 : 3000);
  });
});
