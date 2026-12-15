import type {Platform} from '~/platform/platform';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {sample} from '~/platform/sample';
import {parseSource} from '~/source/parse';
import {App} from './App';

const openInBrowser = vi.fn<Platform['openInBrowser']>();

const shownSource = (): string => document.querySelector('.cm-content')?.textContent ?? '';

async function renderApp(): Promise<ReturnType<typeof userEvent.setup>> {
  const {source} = await sample.loadMessage();
  render(<App segments={parseSource(source)} platform={{...sample, openInBrowser}} />);
  await screen.findByText('blocked.example: 1 blocked');
  await waitFor(() => expect(shownSource()).toContain('--outer--')); // CodeMirror draws the rest after it measured
  return userEvent.setup();
}

const external = (path: string): Element => {
  const element = [...document.querySelectorAll('[data-external]')].find(({textContent}) => textContent.includes(path));
  expect(element).toBeDefined();
  return element!;
};

describe('the viewer', () => {
  beforeEach(() => openInBrowser.mockClear());

  it('shows the source decoded and keeps headers and boundaries', async () => {
    await renderApp();
    expect(shownSource()).toContain('Subject: End the year with more');
    expect(shownSource()).toContain('--inner--');
    expect(shownSource()).toContain('<h1 style="font-size: 29px; text-align: center;">END THE YEAR WITH MORE</h1>');
  });

  it('folds attachments', async () => {
    await renderApp();
    expect(screen.getByText('image/png, 1 KB encoded')).toBeInTheDocument();
    expect(shownSource()).not.toContain('iVBORw0');
  });

  it('switches to the original source', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('radio', {name: 'Raw'}));
    expect(shownSource()).toContain('=3D');
    expect(screen.queryByText('External content:')).not.toBeInTheDocument();
  });

  it('counts and steps through the matches', async () => {
    const user = await renderApp();
    await user.type(screen.getByRole('searchbox'), 'the year with');
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2');
  });

  it('says when nothing matches', async () => {
    const user = await renderApp();
    await user.type(screen.getByRole('searchbox'), 'nowhere');
    expect(screen.getByRole('status')).toHaveTextContent('0 of 0');
  });

  it('marks external content and lists sources that are not in the message', async () => {
    await renderApp();
    expect(external('pixel.png')).toHaveAttribute('title', 'Blocked, not loaded from blocked.example');
    expect(external('icon.svg')).toHaveClass('source-loaded');
    expect(screen.getByText('files.example: blocked, not in the source')).toBeInTheDocument();
  });

  it('shows a loaded image at once', async () => {
    const user = await renderApp();
    await user.click(external('icon.svg'));
    expect(document.querySelector('aside img')).toHaveAttribute('src', 'http://localhost:5173/icon.svg');
  });

  it('names its icon buttons, and explains them in a tooltip', async () => {
    const user = await renderApp();
    await user.type(screen.getByRole('searchbox'), 'the year with');
    await user.tab();
    expect(screen.getByRole('button', {name: 'Previous match'})).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Previous match');
  });

  it('asks before it loads blocked content', async () => {
    const user = await renderApp();
    await user.click(external('pixel.png'));
    expect(screen.getByText(/Loading it tells blocked\.example/)).toBeInTheDocument();
    expect(document.querySelector('aside img')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Load image'}));
    expect(document.querySelector('aside img')).toHaveAttribute('src', 'https://blocked.example/pixel.png?a=1&b=2');
  });

  it('asks again for the next address', async () => {
    const user = await renderApp();
    await user.click(external('pixel.png'));
    await user.click(screen.getByRole('button', {name: 'Load image'}));
    await user.click(external('missing.png'));
    expect(document.querySelector('aside img')).not.toBeInTheDocument();
  });

  it('opens an address in the browser and closes with Escape', async () => {
    const user = await renderApp();
    await user.click(external('fonts.css'));
    await user.click(screen.getByRole('button', {name: 'Open in browser'}));
    expect(openInBrowser).toHaveBeenCalledWith('https://fonts.example/fonts.css?v=1');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  });
});
