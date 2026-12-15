import {cleanup} from '@testing-library/react';
import {afterEach, beforeAll, vi} from 'vitest';
import {setupI18n} from '~/i18n';
import '@testing-library/jest-dom/vitest';

beforeAll(async () => setupI18n('en'));
afterEach(cleanup);

// jsdom has no layout. CodeMirror measures it, and draws only the lines that fit in.
const viewport = new DOMRect(0, 0, 1000, 10_000);
const line = new DOMRect(0, 0, 100, 15);
vi.stubGlobal('innerHeight', viewport.height);
vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(viewport.height);
vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
  return this.matches('.cm-editor, .cm-scroller, .cm-content') ? viewport : line;
});
Range.prototype.getBoundingClientRect = () => line;
Range.prototype.getClientRects = () => [line] as unknown as DOMRectList;
vi.stubGlobal('ResizeObserver', class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
});
