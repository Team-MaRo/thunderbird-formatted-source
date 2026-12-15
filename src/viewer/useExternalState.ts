import type {Platform} from '~/platform/platform';
import type {LoadState} from '~/source/external';
import {useEffect, useState} from 'react';
import {loadStates} from '~/source/external';

interface ExternalState {
  stateOf: (url: string) => LoadState;
  blockedOrigins: string[];
}

/** What was loaded in the message. Asks again when the tab is shown, as content may have been allowed. */
export function useExternalState(platform: Platform): ExternalState {
  const [state, setState] = useState<ExternalState>(() => ({stateOf: loadStates([], []), blockedOrigins: []}));

  useEffect(() => {
    const update = async (): Promise<void> => {
      const result = document.hidden ? null : await platform.loadExternalState();
      if (result) {
        setState({stateOf: loadStates(result.images, result.blockedOrigins), blockedOrigins: result.blockedOrigins});
      }
    };
    const handleVisibilityChange = (): void => void update();

    void update();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [platform]);

  return state;
}
