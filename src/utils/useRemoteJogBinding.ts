import { useCallback, useRef } from 'react';

import type { ControlCommand } from '../protocol/packet';
import { useDeviceStore } from '../stores/deviceStore';
import { resolveRemoteJogCommand, type RemoteJogAxis } from './remoteControlCommands';

/** 리모콘 조그 — 누르는 동안 반복 TX, 손 뗄 때 동일 명령으로 정지 */
export function useRemoteJogBinding(axis: RemoteJogAxis, slowSpeed: boolean) {
  const sendControl = useDeviceStore((s) => s.sendControl);
  const sendManualJogRelease = useDeviceStore((s) => s.sendManualJogRelease);
  const commandRef = useRef<ControlCommand>(resolveRemoteJogCommand(axis, slowSpeed));
  const slowSpeedRef = useRef(slowSpeed);
  const isRepeatRef = useRef(false);
  slowSpeedRef.current = slowSpeed;

  const onPress = useCallback(() => {
    const command = resolveRemoteJogCommand(axis, slowSpeedRef.current);
    commandRef.current = command;
    sendControl(command, { skipCommLog: isRepeatRef.current });
    isRepeatRef.current = true;
  }, [axis, sendControl]);

  const onRelease = useCallback(() => {
    isRepeatRef.current = false;
    sendManualJogRelease(commandRef.current);
  }, [sendManualJogRelease]);

  return { onPress, onRelease };
}
