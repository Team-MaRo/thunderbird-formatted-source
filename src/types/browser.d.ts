// The part of Thunderbird's add-on interface that is used here. The published types describe Manifest V2.
declare namespace browser {
  interface Message {
    id: number;
    subject: string;
  }

  interface Event<Arguments extends unknown[]> {
    addListener: (listener: (...args: Arguments) => void) => void;
  }

  const commands: {onCommand: Event<[command: string, tab: {id: number}]>};
  const i18n: {getUILanguage: () => string};
  const messageDisplay: {getDisplayedMessages: (tabId: number) => Promise<{messages: Message[]}>};
  const messages: {
    get: (id: number) => Promise<Message>;
    getRaw: (id: number, options: {data_format: 'File'}) => Promise<File>;
  };
  const scripting: {
    executeScript: <Result>(injection: {target: {tabId: number}; func: () => Result}) => Promise<[{result: Result}]>;
  };
  const tabs: {create: (properties: {url: string}) => Promise<unknown>};
  const windows: {openDefaultBrowser: (url: string) => Promise<void>};

  /** Our own, see public/api. */
  const messageView: {
    onClicked: Event<[tabId: number]>;
    getBlockedOrigins: (tabId: number) => Promise<string[]>;
  };
}
