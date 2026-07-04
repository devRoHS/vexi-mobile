import { useCallback, useRef } from 'react';

import type { ControlCommand } from '../protocol/packet';
import { useDeviceStore } from '../stores/deviceStore';

/** 전문가 수동조작 — 안정적인 onPress/onRelease (리모콘 useRemoteJogBinding과 동일 패턴) */
export function useManualJogBinding(command: ControlCommand) {
  const sendControl = useDeviceStore((s) => s.sendControl);
  const sendManualJogRelease = useDeviceStore((s) => s.sendManualJogRelease);
  const isRepeatRef = useRef(false);

  const onPress = useCallback(() => {
    sendControl(command, { skipCommLog: isRepeatRef.current });
    isRepeatRef.current = true;
  }, [command, sendControl]);

  const onRelease = useCallback(() => {
    isRepeatRef.current = false;
    sendManualJogRelease(command);
  }, [command, sendManualJogRelease]);

  return { onPress, onRelease };
}
