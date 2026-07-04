import type { ControlCommand } from '../protocol/packet';
import type { EquipmentStatus } from '../types/device';
import { resolveModeButtonHighlights } from './equipmentStatusDisplay';

export type RemoteJogAxis = 'fwd' | 'rev' | 'up' | 'down' | 'catch' | 'uncatch';

/** S.STOP ON → 저속(L), OFF → 중속(M) — 전문가 수동운전명령과 동일 */
export function resolveRemoteJogCommand(
  axis: RemoteJogAxis,
  slowSpeed: boolean,
): ControlCommand {
  if (slowSpeed) {
    const low: Record<RemoteJogAxis, ControlCommand> = {
      fwd: 'travelFwdLow',
      rev: 'travelBackLow',
      up: 'liftUpLow',
      down: 'liftDnLow',
      catch: 'chuckCatchLow',
      uncatch: 'chuckUncatchLow',
    };
    return low[axis];
  }

  const med: Record<RemoteJogAxis, ControlCommand> = {
    fwd: 'travelFwdMed',
    rev: 'travelBackMed',
    up: 'liftUpMed',
    down: 'liftDnMed',
    catch: 'chuckCatchMed',
    uncatch: 'chuckUncatchMed',
  };
  return med[axis];
}

/** AUTO/MAN — 시작 ON ↔ Manual (전문가 하단 Start ON / Manual) */
export function isRemoteAutoSideActive(status: EquipmentStatus | undefined): boolean {
  return status?.startStatus === '시작';
}

export function isRemoteManSideActive(status: EquipmentStatus | undefined): boolean {
  if (!status) return true;
  const flags = resolveModeButtonHighlights(status);
  return flags.manual && status.startStatus !== '시작';
}

export function resolveRemoteAutoManAction(
  status: EquipmentStatus | undefined,
): ControlCommand {
  return isRemoteAutoSideActive(status) ? 'manualMode' : 'startOn';
}

export function remoteAutoManLabel(status: EquipmentStatus | undefined): {
  title: string;
  subTitle: string;
} {
  if (isRemoteAutoSideActive(status)) {
    return { title: 'AUTO/MAN', subTitle: '시작 ON' };
  }
  return { title: 'AUTO/MAN', subTitle: 'Manual' };
}

export function remoteSlowStopLabel(slowSpeed: boolean): { title: string; subTitle: string } {
  return {
    title: 'S.STOP',
    subTitle: slowSpeed ? '저속 운전' : '중속 운전',
  };
}

/**
 * 셋업모드 토글 — OFF: setupMode 진입(강제 ON이면 setupMode2)
 * 셋업모드2: forceMode(강제만 유지) · 셋업모드1: manualMode(셋업 해제)
 */
export function resolveRemoteSetupAction(status: EquipmentStatus | undefined): ControlCommand {
  const flags = resolveModeButtonHighlights(status);
  if (!flags.setup) {
    return 'setupMode';
  }
  if (flags.setup && flags.force) {
    return 'forceMode';
  }
  return 'manualMode';
}

export function remoteSetupLabel(status: EquipmentStatus | undefined): {
  title: string;
  subTitle: string;
} {
  const flags = resolveModeButtonHighlights(status);
  if (flags.setup && flags.force) {
    return { title: '셋업모드', subTitle: 'Mode 2' };
  }
  if (flags.setup) {
    return { title: '셋업모드', subTitle: 'Mode 1' };
  }
  return { title: '셋업모드', subTitle: 'Setup' };
}
