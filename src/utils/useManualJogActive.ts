import { useSyncExternalStore } from 'react';

import { isManualJogActive, subscribeManualJogActive } from './manualJogController';

export function useManualJogActive(): boolean {
  return useSyncExternalStore(subscribeManualJogActive, isManualJogActive, () => false);
}
