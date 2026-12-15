import type {ReactElement} from 'react';
import type {LoadState} from '~/source/external';
import {X} from 'lucide-react';
import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Button} from '~/components/ui/button';
import {hostOf} from '~/source/external';
import {IconButton} from './IconButton';

interface Props {
  url: string;
  state: LoadState;
  onClose: () => void;
  onOpenInBrowser: (url: string) => void;
}

/** Needs the address as its key, so that consent to load one image does not cover the next. */
export function Preview({url, state, onClose, onOpenInBrowser}: Props): ReactElement {
  const {t} = useTranslation();
  const [allowed, setAllowed] = useState(state === 'loaded');

  return (
    <aside aria-label={t('preview.label')} className="flex w-[40vw] flex-col items-start gap-3 overflow-auto border-l p-3 text-xs">
      <div className="flex w-full items-start gap-2">
        <p className="grow wrap-anywhere">{url}</p>
        <IconButton icon={X} label={t('preview.close')} onClick={onClose} />
      </div>
      {allowed
        ? <PreviewImage url={url} />
        : (
            <>
              <p>{t('preview.warning', {host: hostOf(url)})}</p>
              <Button onClick={() => setAllowed(true)}>{t('preview.load')}</Button>
            </>
          )}
      <Button variant="outline" onClick={() => onOpenInBrowser(url)}>{t('preview.open_in_browser')}</Button>
    </aside>
  );
}

function PreviewImage({url}: {url: string}): ReactElement {
  const {t} = useTranslation();
  const [size, setSize] = useState<{width: number; height: number}>();
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <p>{t('preview.unavailable')}</p>;
  }
  return (
    <>
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        className="max-w-full bg-checkerboard"
        onLoad={({currentTarget}) => setSize({width: currentTarget.naturalWidth, height: currentTarget.naturalHeight})}
        onError={() => setFailed(true)}
      />
      {size && <p>{t('preview.dimensions', size)}</p>}
    </>
  );
}
