import {
  WRITE_MAP_BYTES,
  readWordLE,
} from './memoryMap';
import { buildEmsTransferJobData } from './emsTransferCommand';
import {
  buildEmsMaintenanceJobData,
  isEmsMaintenanceJobCommand,
  maintenanceCommandIndex,
} from './emsMaintenanceCommand';

export const EMS_MOVE_JOB_NUMBER = 0x0001_001f;

export const D7002_BITS = {
  MOVE: 1 << 0,
  LOADING: 1 << 1,
  UNLOADING: 1 << 2,
  LOADING_UNLOADING: 1 << 3,
  MOVE_LOOP: 1 << 4,
  IGNORE_INTERLOCK: 1 << 14,
  ALLOW_EMPTY: 1 << 15,
} as const;

/** 레거시 D7000 Write 영역 — 작업삭제 등 유지보수 명령용 */
export const EMS_JOB_WRITE_BYTES = 52;

export interface EmsTransferOptions {
  ignorePlcInterface?: boolean;
  allowEmptyInOut?: boolean;
  returnHomeStation?: number;
}

export interface EmsTransferParams extends EmsTransferOptions {
  jobNumber?: number;
  chuckingWidthCode?: number;
  loadingHeightCm?: number;
  unloadingHeightCm?: number;
}

export type EmsJobCommand =
  | { type: 'move'; destination: number; params?: EmsTransferParams }
  | {
      type: 'loading';
      station: number;
      loadingHeightCm: number;
      chuckingWidthCode?: number;
      params?: EmsTransferParams;
    }
  | {
      type: 'unloading';
      station: number;
      unloadingHeightCm: number;
      params?: EmsTransferParams;
    }
  | {
      type: 'transfer';
      loadStation: number;
      unloadStation: number;
      loadingHeightCm: number;
      unloadingHeightCm: number;
      chuckingWidthCode?: number;
      params?: EmsTransferParams;
    }
  | {
      type: 'destChange';
      loadStation: number;
      unloadStation: number;
      loadingHeightCm: number;
      unloadingHeightCm: number;
      chuckingWidthCode?: number;
      params?: EmsTransferParams;
    }
  | { type: 'deleteAll' }
  | { type: 'forceCompleteLoader1' }
  | { type: 'forceCompleteLoader2' };

export interface EmsCargoJobStatus {
  jobId: number;
  jobLabel: string;
  chuckingWidth: string;
  loadingHeightCm: string;
  unloadingHeightCm: string;
  from: string;
  to: string;
  processStatus: string;
  processStep: string;
}

export interface EmsMoveJobStatus {
  jobId: number;
  jobLabel: string;
  from: string;
  to: string;
  processStatus: string;
  processStep: string;
}

export function emptyEmsCargoJobStatus(): EmsCargoJobStatus {
  return {
    jobId: 0,
    jobLabel: '0 / 작업없음',
    chuckingWidth: '0',
    loadingHeightCm: '0',
    unloadingHeightCm: '0',
    from: 'S0-P0',
    to: 'S0-P0',
    processStatus: '지령없음',
    processStep: '지령없음',
  };
}

export function emptyEmsMoveJobStatus(): EmsMoveJobStatus {
  return {
    jobId: 0,
    jobLabel: '0 / 작업없음',
    from: 'S0-P0',
    to: 'S0-P0',
    processStatus: '지령없음',
    processStep: '지령없음',
  };
}

export function buildEmsJobWritePayload(command: EmsJobCommand): number[] {
  if (isEmsMaintenanceJobCommand(command)) {
    return buildEmsMaintenanceJobData(command);
  }
  return buildEmsTransferJobData(command);
}

export function resolveEmsJobCommandIndex(command: EmsJobCommand): number {
  if (isEmsMaintenanceJobCommand(command)) {
    return maintenanceCommandIndex(command);
  }
  return 0x0041;
}

function formatStationPosition(station: number, position = 0): string {
  return `S${station}-P${position}`;
}

function describeOrderType(orderType: number): string {
  if ((orderType & D7002_BITS.MOVE_LOOP) !== 0) return '순환주행';
  if ((orderType & D7002_BITS.LOADING_UNLOADING) !== 0) return '로딩&언로딩';
  if ((orderType & D7002_BITS.UNLOADING) !== 0) return '언로딩';
  if ((orderType & D7002_BITS.LOADING) !== 0) return '로딩';
  if ((orderType & D7002_BITS.MOVE) !== 0) return '이동';
  return '작업없음';
}

function describeProcessStep(step: number): string {
  const labels: Record<number, string> = {
    0x01: '지령수신',
    0x02: 'From 이동',
    0x03: 'From 도착',
    0x04: 'From 하강',
    0x05: 'From 적재',
    0x06: 'From 상승',
    0x0f: '적재완료',
    0x11: 'To 이동',
    0x12: 'To 도착',
    0x13: 'To 하강',
    0x14: 'To 이재',
    0x15: 'To 상승',
    0x1f: '이재완료',
  };
  return labels[step] ?? (step > 0 ? `0x${step.toString(16)}` : '지령없음');
}

function describeProcessStatus(d7500: number, jobId: number): string {
  if (jobId === 0) return '지령없음';
  if ((d7500 & (1 << 6)) !== 0) return '작업완료';
  if ((d7500 & (1 << 3)) !== 0) return '작업중';
  if ((d7500 & (1 << 0)) !== 0) return '요구중';
  if ((d7500 & (1 << 1)) !== 0) return '작업있음';
  return '지령없음';
}

export function parseEmsJobStatus(mapBytes: number[]): {
  cargo: EmsCargoJobStatus;
  move: EmsMoveJobStatus;
} {
  const d7500 = readWordLE(mapBytes, 0);
  const currentStation = readWordLE(mapBytes, 3);

  const jobId = readWordLE(mapBytes, 101);
  const orderType = readWordLE(mapBytes, 102);
  const loadStation = readWordLE(mapBytes, 103);
  const tireCode = readWordLE(mapBytes, 104);
  const loadingHeight = readWordLE(mapBytes, 105);
  const processStep = readWordLE(mapBytes, 106);
  const unloadStation = readWordLE(mapBytes, 107);
  const unloadingHeight = readWordLE(mapBytes, 108);

  const orderLabel = describeOrderType(orderType);
  const statusLabel = describeProcessStatus(d7500, jobId);
  const stepLabel = describeProcessStep(processStep);
  const hasCargoJob =
    jobId > 0 &&
    ((orderType & D7002_BITS.LOADING) !== 0 ||
      (orderType & D7002_BITS.UNLOADING) !== 0 ||
      (orderType & D7002_BITS.LOADING_UNLOADING) !== 0);
  const hasMoveJob = jobId > 0 && (orderType & D7002_BITS.MOVE) !== 0;

  const cargo: EmsCargoJobStatus = {
    jobId,
    jobLabel: hasCargoJob ? `${jobId} / ${orderLabel}` : '0 / 작업없음',
    chuckingWidth: hasCargoJob ? String(tireCode) : '0',
    loadingHeightCm: hasCargoJob ? String(loadingHeight) : '0',
    unloadingHeightCm: hasCargoJob ? String(unloadingHeight) : '0',
    from: hasCargoJob ? formatStationPosition(currentStation) : 'S0-P0',
    to: hasCargoJob
      ? formatStationPosition(unloadStation > 0 ? unloadStation : loadStation)
      : 'S0-P0',
    processStatus: hasCargoJob ? statusLabel : '지령없음',
    processStep: hasCargoJob ? stepLabel : '지령없음',
  };

  const move: EmsMoveJobStatus = {
    jobId: hasMoveJob ? jobId : 0,
    jobLabel: hasMoveJob ? `${jobId} / ${orderLabel}` : '0 / 작업없음',
    from: hasMoveJob ? formatStationPosition(currentStation) : 'S0-P0',
    to: hasMoveJob ? formatStationPosition(loadStation) : 'S0-P0',
    processStatus: hasMoveJob ? statusLabel : '지령없음',
    processStep: hasMoveJob ? stepLabel : '지령없음',
  };

  return { cargo, move };
}

export function isFullJobPayload(payload: number[]): boolean {
  return payload.length >= 23;
}

export function assertWriteMapSize(map: number[]): void {
  if (map.length !== WRITE_MAP_BYTES) {
    throw new Error(`Write map must be ${WRITE_MAP_BYTES} bytes`);
  }
}
