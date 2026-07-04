import type { EquipmentStatus } from '../types/device';

export type ModeButtonHighlights = {
  auto: boolean;
  manual: boolean;
  setup: boolean;
  force: boolean;
};

/** 절대 63 장비모드 — Bit0=Auto Bit1=Manual Bit2=Force Bit3=Setup */
function readModeFlags(status: EquipmentStatus): ModeButtonHighlights {
  const byte = status.equipmentModeByte ?? 0;
  if (byte !== 0) {
    return {
      auto: (byte & (1 << 0)) !== 0,
      manual: (byte & (1 << 1)) !== 0,
      force: (byte & (1 << 2)) !== 0,
      setup: (byte & (1 << 3)) !== 0,
    };
  }

  const state = status.equipmentState ?? '';
  const setupFromState =
    state === '셋업모드1' ||
    state === '셋업모드2' ||
    status.setupModeActive === true ||
    status.operationMode === 'Setup';
  const forceFromState =
    state === '강제모드' ||
    state === '셋업모드2' ||
    status.forceModeActive === true ||
    status.operationMode === 'Force';

  return {
    auto: state === '자동' || status.operationMode === 'Auto',
    manual: state === '수동' || status.operationMode === 'Manual',
    setup: setupFromState,
    force: forceFromState,
  };
}

export function resolveModeButtonHighlights(
  status: EquipmentStatus | undefined,
): ModeButtonHighlights {
  if (!status) {
    return { auto: false, manual: false, setup: false, force: false };
  }
  return readModeFlags(status);
}

export function hasEquipmentModeBit(status: EquipmentStatus | undefined, bit: number): boolean {
  const flags = resolveModeButtonHighlights(status);
  switch (bit) {
    case 0:
      return flags.auto;
    case 1:
      return flags.manual;
    case 2:
      return flags.force;
    case 3:
      return flags.setup;
    default:
      return false;
  }
}

export function resolveEquipmentState(status: EquipmentStatus | undefined): string {
  if (!status) return '-';
  if (status.abnormality === 'error') return '에러';

  const flags = readModeFlags(status);
  if (flags.setup && flags.force) return '셋업모드2';
  if (flags.setup) return '셋업모드1';
  if (flags.force) return '강제모드';
  if (flags.manual) return '수동';
  if (flags.auto) return '자동';

  if (status.equipmentState && status.equipmentState !== '-') {
    return status.equipmentState;
  }
  return '-';
}

export function formatMainErrorCode(status: EquipmentStatus | undefined): string {
  if (!status) return '-';
  return status.errorCodeDisplay;
}

export function formatRequestSignal(status: EquipmentStatus | undefined): string {
  if (!status) return '-';
  return status.workRequest === '요구중' || status.jobRequest ? '요구중' : '없음';
}

export function isForceModeHighlighted(status: EquipmentStatus | undefined): boolean {
  return resolveModeButtonHighlights(status).force;
}

export function isSetupModeHighlighted(status: EquipmentStatus | undefined): boolean {
  return resolveModeButtonHighlights(status).setup;
}

export type EquipmentStateTone = 'normal' | 'warning' | 'error' | 'idle';

export function equipmentStateTone(status: EquipmentStatus | undefined): EquipmentStateTone {
  if (!status) return 'idle';
  if (status.abnormality === 'error') return 'error';
  return 'normal';
}
