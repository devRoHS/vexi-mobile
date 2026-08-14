import { EMS_RESPONSE_HEADER_SIZE, PREAMBLE_SIZE } from './constants';
import { EMS_JOB_CODE } from './emsTransferCommand';

/** Rev.92 0x0030 — 상태 바디 시작 (SYN 4 + 응답헤더 22 = 절대 26) */
export const EMS_STATUS_BODY_OFFSET = PREAMBLE_SIZE + EMS_RESPONSE_HEADER_SIZE;

/**
 * Rev.92 Loader1 작업 블록 — 명세 절대 오프셋 (패킷 byte index)
 * 케이지상태3(132) + Reserved(133–134) + 구간/DI 등 이후
 */
export const EMS_STATUS_JOB_ABSOLUTE = {
  LOADER1: 161,
  LOADER2: 186,
  JOB_NUMBER: 161,
  FROM_STATION: 165,
  FROM_POSITION: 167,
  TO_STATION: 169,
  TO_POSITION: 171,
  CHUCKING_WIDTH: 173,
  PROCESS_STATUS: 174,
  PROCESS_STEP: 175,
  LOADING_HEIGHT: 176,
  UNLOADING_HEIGHT: 178,
  JOB_CODE: 180,
} as const;

/** Rev.92 0x0030 — 케이지상태3(132) + Reserved(133–134) 다음 작업 블록 (바디 기준) */
export const EMS_STATUS_CAGE_STATUS3_OFFSET = 132;
export const EMS_STATUS_JOB_RESERVED_OFFSET = 133;
export const EMS_STATUS_LOADER1_OFFSET =
  EMS_STATUS_JOB_ABSOLUTE.LOADER1 - EMS_STATUS_BODY_OFFSET;
/** Loader1 코어(15B) — 화물/단순이동 공통 TO·처리상태·단계. Loader2(186)는 작업번호·FROM·지령코드 */
export const EMS_STATUS_LOADER1_CORE_SIZE = 15;
export const EMS_STATUS_JOB_BLOCK_SIZE = EMS_STATUS_LOADER1_CORE_SIZE;
/** Loader1(화물반송): 코어(15) + Loading/Unloading(4) + JobCode(1) = 20B */
export const EMS_STATUS_LOADER1_CARGO_BLOCK_SIZE = 20;
/** Loader1(20B) 직후 5B — Loader2는 절대 186 (바디+160) */
export const EMS_STATUS_LOADER1_LOADER2_GAP = 5;
export const EMS_STATUS_LOADER2_OFFSET =
  EMS_STATUS_LOADER1_OFFSET +
  EMS_STATUS_LOADER1_CARGO_BLOCK_SIZE +
  EMS_STATUS_LOADER1_LOADER2_GAP;
export const EMS_STATUS_TO_STATION_OFFSET =
  EMS_STATUS_JOB_ABSOLUTE.TO_STATION - EMS_STATUS_BODY_OFFSET;
export const EMS_STATUS_TO_POSITION_OFFSET =
  EMS_STATUS_JOB_ABSOLUTE.TO_POSITION - EMS_STATUS_BODY_OFFSET;
export const EMS_STATUS_PROCESS_STATUS_OFFSET =
  EMS_STATUS_JOB_ABSOLUTE.PROCESS_STATUS - EMS_STATUS_BODY_OFFSET;
export const EMS_STATUS_PROCESS_STEP_OFFSET =
  EMS_STATUS_JOB_ABSOLUTE.PROCESS_STEP - EMS_STATUS_BODY_OFFSET;
/** @deprecated use parseEmsStatusCargoJobBlock */
export const EMS_STATUS_LOADER1_CARGO_EXT_OFFSET =
  EMS_STATUS_LOADER1_OFFSET + 12;
export const EMS_STATUS_LOADER1_CARGO_EXT_SIZE = 5;

export interface EmsStatusCargoExtension {
  chuckingWidth: number;
  loadingHeightCm: number;
  unloadingHeightCm: number;
}

export interface EmsStatusJobBlock {
  jobNumber: number;
  fromStation: number;
  fromPosition: number;
  toStation: number;
  toPosition: number;
  jobCode: number;
  processStatus: number;
  processStep: number;
}

/** @deprecated use EmsStatusJobBlock */
export type EmsStatusLoaderTask = EmsStatusJobBlock;

function readByte(bytes: number[], index: number): number {
  return bytes[index] ?? 0;
}

function readUInt16LE(bytes: number[], index: number): number {
  return readByte(bytes, index) | (readByte(bytes, index + 1) << 8);
}

function readUInt32LE(bytes: number[], index: number): number {
  return (
    readByte(bytes, index) |
    (readByte(bytes, index + 1) << 8) |
    (readByte(bytes, index + 2) << 16) |
    (readByte(bytes, index + 3) << 24)
  ) >>> 0;
}

export interface EmsStatusCargoJobBlock extends EmsStatusJobBlock, EmsStatusCargoExtension {}

/** Loader1 코어 — 화물반송·단순이동 공통 TO / 처리상태 / 처리단계 */
export interface EmsStatusLoaderCoreFields {
  toStation: number;
  toPosition: number;
  processStatus: number;
  processStep: number;
}

export function parseEmsLoaderCoreFields(bytes: number[]): EmsStatusLoaderCoreFields {
  return {
    toStation: readUInt16LE(bytes, EMS_STATUS_TO_STATION_OFFSET),
    toPosition: readUInt16LE(bytes, EMS_STATUS_TO_POSITION_OFFSET),
    processStatus: readByte(bytes, EMS_STATUS_PROCESS_STATUS_OFFSET),
    processStep: readByte(bytes, EMS_STATUS_PROCESS_STEP_OFFSET),
  };
}

/** @deprecated use parseEmsLoaderCoreFields */
export const parseEmsSharedJobFields = parseEmsLoaderCoreFields;

export type EmsStatusSharedJobFields = EmsStatusLoaderCoreFields;

export function withLoaderCoreFields<T extends EmsStatusJobBlock>(
  task: T,
  core: EmsStatusLoaderCoreFields,
): T {
  return {
    ...task,
    toStation: core.toStation,
    toPosition: core.toPosition,
    processStatus: core.processStatus,
    processStep: core.processStep,
  };
}

/** @deprecated use withLoaderCoreFields */
export const withSharedProcessFields = withLoaderCoreFields;
export const withSharedJobFields = withLoaderCoreFields;

/** Loader2(단순이동) — 작업번호·FROM·지령코드. TO/처리상태·단계는 Loader1 코어 공통 */
export function parseEmsStatusJobBlock(bytes: number[], baseOffset: number): EmsStatusJobBlock {
  return {
    jobNumber: readUInt32LE(bytes, baseOffset),
    fromStation: readUInt16LE(bytes, baseOffset + 4),
    fromPosition: readUInt16LE(bytes, baseOffset + 6),
    jobCode: readByte(bytes, baseOffset + 8),
    toStation: 0,
    toPosition: 0,
    processStatus: 0,
    processStep: 0,
  };
}

/** Loader1 화물반송 — 코어(From/To/Chucking/Status/Step) + 확장(Heights/JobCode) */
export function parseEmsStatusCargoJobBlock(
  bytes: number[],
  baseOffset: number,
): EmsStatusCargoJobBlock {
  return {
    jobNumber: readUInt32LE(bytes, baseOffset),
    fromStation: readUInt16LE(bytes, baseOffset + 4),
    fromPosition: readUInt16LE(bytes, baseOffset + 6),
    toStation: readUInt16LE(bytes, baseOffset + 8),
    toPosition: readUInt16LE(bytes, baseOffset + 10),
    chuckingWidth: readByte(bytes, baseOffset + 12),
    loadingHeightCm: readUInt16LE(bytes, baseOffset + 15),
    unloadingHeightCm: readUInt16LE(bytes, baseOffset + 17),
    jobCode: readByte(bytes, baseOffset + 19),
    processStatus: readByte(bytes, baseOffset + 13),
    processStep: readByte(bytes, baseOffset + 14),
  };
}

/** @deprecated use parseEmsStatusCargoJobBlock */
export function parseEmsStatusCargoExtension(
  bytes: number[],
  baseOffset: number = EMS_STATUS_LOADER1_CARGO_EXT_OFFSET,
): EmsStatusCargoExtension {
  return {
    chuckingWidth: readByte(bytes, baseOffset),
    loadingHeightCm: readUInt16LE(bytes, baseOffset + 1),
    unloadingHeightCm: readUInt16LE(bytes, baseOffset + 3),
  };
}

/** @deprecated use parseEmsStatusJobBlock */
export const parseEmsStatusLoaderTask = parseEmsStatusJobBlock;

export function describeEmsJobCode(jobCode: number): string {
  switch (jobCode) {
    case EMS_JOB_CODE.MOVE:
      return '이동';
    case EMS_JOB_CODE.LOADING:
      return 'Loading';
    case EMS_JOB_CODE.UNLOADING:
      return 'Unloading';
    case EMS_JOB_CODE.HOME:
      return 'Home 이동';
    case EMS_JOB_CODE.STATION_TRANSFER:
      return '스테이션간반송';
    case EMS_JOB_CODE.DEST_CHANGE:
      return '스테이션 목적지 변경';
    default:
      return jobCode > 0 ? `0x${jobCode.toString(16).padStart(2, '0')}` : '작업없음';
  }
}

export function describeEmsProcessStatus(status: number, active: boolean): string {
  if (!active) return '지령없음';
  switch (status) {
    case 1:
      return 'Reserved';
    case 2:
      return '수행중';
    case 3:
      return '실패';
    case 4:
      return '성공완료';
    case 5:
      return '중지';
    default:
      return status === 0 ? '지령없음' : `상태${status}`;
  }
}

export function describeEmsProcessStep(step: number): string {
  const labels: Record<number, string> = {
    0x01: '지령수신',
    0x02: 'From 위치로 이동',
    0x03: 'From 위치 도착',
    0x04: 'From 위치 하강',
    0x05: 'From 위치 적재',
    0x06: 'From 위치 상승',
    0x0f: '화물 적재 완료',
    0x11: 'To 위치로 이동',
    0x12: 'To 위치 도착',
    0x13: 'To 위치 하강',
    0x14: 'To 위치 이재',
    0x15: 'To 위치 상승',
    0x1f: '화물 이재 완료',
  };
  return labels[step] ?? (step > 0 ? `0x${step.toString(16)}` : '지령없음');
}

/** BF 0A → 2751, 35 0B → 2869 (하위 16비트 LE) */
export function formatEmsJobNumber(jobNumber: number): number {
  if (jobNumber === 0) return 0;
  const low = jobNumber & 0xffff;
  return low > 0 ? low : jobNumber;
}

export function formatEmsStationLabel(station: number, position: number): string {
  if (station <= 0 && position <= 0) return 'S0-P0';
  return `S${station}-P${position.toString().padStart(2, '0')}`;
}

export function isCargoJobCode(jobCode: number): boolean {
  return (
    jobCode === EMS_JOB_CODE.LOADING ||
    jobCode === EMS_JOB_CODE.UNLOADING ||
    jobCode === EMS_JOB_CODE.STATION_TRANSFER ||
    jobCode === EMS_JOB_CODE.DEST_CHANGE
  );
}

export function isMoveJobCode(jobCode: number): boolean {
  return jobCode === EMS_JOB_CODE.MOVE || jobCode === EMS_JOB_CODE.HOME;
}

export function isActiveLoaderTask(task: EmsStatusJobBlock): boolean {
  return (
    task.jobNumber !== 0 ||
    task.jobCode !== 0 ||
    task.processStatus !== 0 ||
    task.processStep !== 0
  );
}

/** Loader1=화물반송, Loader2=단순이동 — 슬롯에 데이터가 있으면 표시 */
export function isLoaderSlotActive(task: EmsStatusJobBlock, kind: 'cargo' | 'move'): boolean {
  if (!isActiveLoaderTask(task)) {
    return false;
  }
  if (task.jobCode === 0) {
    return true;
  }
  if (kind === 'cargo') {
    return isCargoJobCode(task.jobCode) || !isMoveJobCode(task.jobCode);
  }
  return isMoveJobCode(task.jobCode) || !isCargoJobCode(task.jobCode);
}
