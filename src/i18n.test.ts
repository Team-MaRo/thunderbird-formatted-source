import {expect, it} from 'vitest';
import de from './locales/de.yml';
import en from './locales/en.yml';

function describeTexts(texts: Record<string, unknown>, path = ''): string[] {
  return Object.entries(texts).flatMap(([key, value]) => typeof value === 'string'
    ? `${path}${key} ${(value.match(/\{\{\w+\}\}/g) ?? []).sort().join(' ')}`
    : describeTexts(value as Record<string, unknown>, `${path}${key}.`));
}

it('has the same texts and placeholders in both languages', () => {
  expect(describeTexts(de)).toEqual(describeTexts(en));
});
