import { useCallback, useEffect, useRef } from 'react';

import {
  beginManualJogSession,
  endManualJogSession,
} from './manualJogController';

export function useHoldToRepeatJog(onPress: () => void, onRelease?: () => void) {
  const ownerIdRef = useRef(Symbol('manual-jog'));
  const onPressRef = useRef(onPress);
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  const startJog = useCallback(() => {
    if (!onReleaseRef.current) {
      onPressRef.current();
      return;
    }
    beginManualJogSession(
      ownerIdRef.current,
      () => onPressRef.current(),
      () => onReleaseRef.current?.(),
    );
  }, []);

  const stopJog = useCallback(() => {
    endManualJogSession(true, ownerIdRef.current);
  }, []);

  useEffect(
    () => () => {
      endManualJogSession(true, ownerIdRef.current);
    },
    [],
  );

  const enabled = Boolean(onRelease);

  return {
    enabled,
    startJog: enabled ? startJog : undefined,
    stopJog: enabled ? stopJog : undefined,
    press: enabled ? undefined : onPress,
  };
}
