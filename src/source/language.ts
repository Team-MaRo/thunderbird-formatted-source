import type {Input, PartialParse} from '@lezer/common';
import type {Part} from './document';
import {html} from '@codemirror/lang-html';
import {defineLanguageFacet, Language, languageDataProp} from '@codemirror/language';
import {NodeType, parseMixed, Parser, Tree} from '@lezer/common';

/** HTML with the CSS in it. */
export const htmlParser = html({autoCloseTags: false, matchClosingTags: false}).language.parser;

const data = defineLanguageFacet();
const mailType = NodeType.define({id: 0, name: 'Mail', top: true, props: [languageDataProp.add(() => data)]});
const htmlType = NodeType.define({id: 1, name: 'Html'});
const parseHtml = parseMixed(({type}) => type === htmlType ? {parser: htmlParser} : null);

/** The language of one shown message: HTML in its HTML parts, plain text elsewhere. */
export function mailLanguage(parts: Part[]): Language {
  return new Language(data, new MailParser(parts.filter(({kind}) => kind === 'html')), [], 'mail');
}

class MailParser extends Parser {
  constructor(private readonly htmlParts: Part[]) {
    super();
  }

  createParse(input: Input, ...rest: [fragments: Parameters<Parser['createParse']>[1], ranges: Parameters<Parser['createParse']>[2]]): PartialParse {
    const tree = new Tree(
      mailType,
      this.htmlParts.map(({from, to}) => new Tree(htmlType, [], [], to - from)),
      this.htmlParts.map(({from}) => from),
      input.length,
    );
    // The parts are known already, so there is nothing to parse before the HTML.
    const known: PartialParse = {advance: () => tree, parsedPos: input.length, stopAt: () => {}, stoppedAt: null};
    return parseHtml(known, input, ...rest);
  }
}
