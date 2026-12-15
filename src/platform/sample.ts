import type {Platform} from './platform';
import source from './sample.eml?raw';

/** Stands in for the mail client, so that `pnpm dev` runs in any browser. */
export const sample: Platform = {
  language: new URLSearchParams(location.search).get('lang') ?? navigator.language,
  loadMessage: async () => Promise.resolve({subject: 'End the year with more', source}),
  loadExternalState: async () => Promise.resolve({
    images: [
      {url: 'http://localhost:5173/icon.svg', state: 'loaded'},
      {url: 'http://localhost:5173/missing.png', state: 'missing'},
      {url: 'https://blocked.example/pixel.png?a=1&b=2', state: 'blocked'},
    ],
    blockedOrigins: ['https://blocked.example', 'https://files.example'],
  }),
  openInBrowser: (url) => void window.open(url, '_blank', 'noreferrer'),
};
