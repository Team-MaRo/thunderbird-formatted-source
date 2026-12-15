import type {Platform} from './platform';
import type {ImageState} from '~/source/external';

const parameters = new URLSearchParams(location.search);
const messageId = Number(parameters.get('id'));
const tabId = Number(parameters.get('tab'));

export const thunderbird: Platform = {
  language: browser.i18n.getUILanguage(),

  async loadMessage() {
    const [{subject}, file] = await Promise.all([
      browser.messages.get(messageId),
      browser.messages.getRaw(messageId, {data_format: 'File'}),
    ]);
    return {subject, source: await readBinary(file)};
  },

  async loadExternalState() {
    try {
      const {messages} = await browser.messageDisplay.getDisplayedMessages(tabId);
      if (messages[0]?.id !== messageId) {
        return null;
      }
      const [{result: images}] = await browser.scripting.executeScript({target: {tabId}, func: readImages});
      return images && {images, blockedOrigins: await browser.messageView.getBlockedOrigins(tabId)};
    } catch (error) {
      console.warn(error); // The tab of the message was closed.
      return null;
    }
  },

  openInBrowser: (url) => void browser.windows.openDefaultBrowser(url),
};

// Runs in the displayed message, so it can use nothing from this file. A blocked image never
// completes, a missing one completes without a size.
function readImages(): ImageState[] | null {
  if (document.readyState !== 'complete') {
    return null;
  }
  return [...document.images].map(({src, complete, naturalWidth}) => {
    const finished = naturalWidth > 0 ? 'loaded' : 'missing';
    return {url: src, state: complete ? finished : 'blocked'};
  });
}

async function readBinary(file: File): Promise<string> {
  const {promise, resolve, reject} = Promise.withResolvers<string>();
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(reader.result as string));
  reader.addEventListener('error', () => reject(reader.error ?? new Error('The message could not be read')));
  reader.readAsBinaryString(file);
  return promise;
}
