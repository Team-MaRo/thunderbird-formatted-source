import type {ImageState} from '~/source/external';

/** What the viewer needs from the mail client. */
export interface Platform {
  language: string;
  /** The source is a binary string, one character per byte. */
  loadMessage: () => Promise<{subject: string; source: string}>;
  /** Null while the message is not displayed, or still loading. */
  loadExternalState: () => Promise<{images: ImageState[]; blockedOrigins: string[]} | null>;
  openInBrowser: (url: string) => void;
}
