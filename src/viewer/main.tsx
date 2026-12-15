import type {Platform} from '~/platform/platform';
import i18n from 'i18next';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {setupI18n} from '~/i18n';
import {parseSource} from '~/source/parse';
import {App} from './App';
import './viewer.css';

void start();

async function start(): Promise<void> {
  const platform: Platform = import.meta.env.DEV
    ? (await import('~/platform/sample')).sample
    : (await import('~/platform/thunderbird')).thunderbird;

  await setupI18n(platform.language);
  const root = createRoot(document.querySelector('#root')!);

  try {
    const {subject, source} = await platform.loadMessage();
    document.title = `${subject} – ${i18n.t('title')}`;
    root.render(<StrictMode><App segments={parseSource(source)} platform={platform} /></StrictMode>);
  } catch (error) {
    console.error(error);
    document.title = i18n.t('title');
    root.render(<p className="p-3">{i18n.t('unreadable')}</p>);
  }
}
