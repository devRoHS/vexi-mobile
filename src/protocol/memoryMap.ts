import { parseEmsJobStatus, type EmsCargoJobStatus, type EmsMoveJobStatus } from './emsJob';
import { defaultEquipmentStatus, type EquipmentStatus } from '../types/device';

export const MAP_HEADER_SIZE = 32;
export const READ_MAP_WORDS = 300;
export const WRITE_MAP_WORDS = 100;
export const READ_MAP_BYTES = READ_MAP_WORDS * 2;
export const WRITE_MAP_BYTES = WRITE_MAP_WORDS * 2;

export const REQ_TYPE = {
  BASIC_STATUS: 0x00,
  EXTENDED_STATUS: 0x01,
} as const;

export const RECV_TYPE = {
  BASIC_RESPONSE: 0x80,
  EXTENDED_RESPONSE: 0x81,
} as const;

export const D7500_BITS = {
  EMS_JOB_REQUEST: 1 << 0,
  LOADER1_JOB_EXIST: 1 << 1,
  EMS_BUSY: 1 << 3,
  LOADER1_GOODS_DETECT: 1 << 4,
  LOADER1_JOB_COMPLETE: 1 << 6,
  EMS_ALARM: 1 << 10,
  EMS_RECOVERABLE_ALARM: 1 << 11,
  EMS_MOVE_ONLY_MODE: 1 << 13,
} as const;

export const D7025_BITS = {
  HEART_BEAT: 1 << 0,
  ALARM_RESET: 1 << 2,
  ALL_DATA_CLEAR: 1 << 3,
  LOADER1_DATA_CLEAR: 1 << 4,
  TIME_SYNC_REQUEST: 1 << 6,
  EMS_DATA_REPORT_OK: 1 << 8,
  EMS_AUTO_REQUEST: 1 << 10,
  EMS_MANUAL_REQUEST: 1 << 11,
  EMS_DEST_CHANGE_REQUEST: 1 << 12,
  EMS_CYCLE_STOP: 1 << 14,
  EMS_EMERGENCY_STOP: 1 << 15,
} as const;

export const D7625_BITS = {
  ALARM_RESET_ACK: 1 << 2,
  ALL_DATA_CLEAR_ACK: 1 << 3,
  LOADER1_DATA_CLEAR_ACK: 1 << 4,
  EMS_DATA_REPORT_OK_STATUS: 1 << 8,
  EMS_AUTO_READY_STATUS: 1 << 9,
  EMS_AUTO_STATUS: 1 << 10,
  EMS_MANUAL_STATUS: 1 << 11,
  EMS_DEST_CHANGE_ACK: 1 << 12,
  EMS_DEST_CHANGE_NAK: 1 << 13,
  EMS_CYCLE_STOP_ACK: 1 << 14,
  EMS_EMERGENCY_STOP_ACK: 1 << 15,
} as const;

export const D7515_BITS = {
  LOADER1_HOME_POSITION: 1 << 1,
  GRIPPER1_HOME_POSITION: 1 << 2,
  TRAVEL_DEST_IN_POSITION: 1 << 4,
  LOADER1_DEST_IN_POSITION: 1 << 5,
  GRIPPER1_DEST_IN_POSITION: 1 << 6,
} as const;

export const GRIPPER_ACTION = {
  STOP: 0,
  JOG_UP_LOW: 1,
  JOG_BACK_LOW: 2,
  JOG_FWD_LOW: 3,
  JOG_DN_LOW: 4,
  JOG_UP_MED: 5,
  JOG_BACK_MED: 6,
  JOG_FWD_MED: 7,
  JOG_DN_MED: 8,
  PRESET: 9,
  MOVE_HOME: 10,
  MOVE_POS1: 11,
  MOVE_POS2: 12,
  MOVE_POS3: 13,
  MOVE_POS4: 14,
  MOVE_POS5: 15,
  MOVE_POS6: 16,
  MOVE_POS7: 17,
  MOVE_POS8: 18,
  MOVE_POS9: 19,
  CATCH_LOW: 20,
  UNCATCH_LOW: 21,
  CATCH_MED: 22,
  UNCATCH_MED: 23,
  LIFT_ORIGIN_SET: 24,
  CHUCK_ORIGIN_SET: 25,
} as const;

export function readWordLE(map: number[], wordIndex: number): number {
  const offset = wordIndex * 2;
  if (offset + 1 >= map.length) {
    return 0;
  }
  return map[offset] | (map[offset + 1] << 8);
}

function readDwordLE(map: number[], wordIndex: number): number {
  const low = readWordLE(map, wordIndex);
  const high = readWordLE(map, wordIndex + 1);
  let value = (low & 0xffff) | ((high & 0xffff) << 16);
  if (value > 0x7fffffff) {
    value -= 0x100000000;
  }
  return value;
}

function readPositionMm(map: number[], currentWord: number, fallbackWord: number): number {
  const current = readDwordLE(map, currentWord);
  if (current > 0 && current < 1_000_000) {
    return current;
  }
  const fallback = readWordLE(map, fallbackWord);
  return fallback > 0 && fallback < 1_000_000 ? fallback : current;
}

export function writeWordLE(map: number[], wordIndex: number, value: number): void {
  const offset = wordIndex * 2;
  map[offset] = value & 0xff;
  map[offset + 1] = (value >> 8) & 0xff;
}

export function setWordBit(map: number[], wordIndex: number, bit: number, on: boolean): void {
  const current = readWordLE(map, wordIndex);
  const next = on ? current | bit : current & ~bit;
  writeWordLE(map, wordIndex, next);
}

export function createEmptyWriteMap(): number[] {
  return new Array(WRITE_MAP_BYTES).fill(0);
}

export function createEmptyReadMap(): number[] {
  return new Array(READ_MAP_BYTES).fill(0);
}

export function setWriteOperationBit(
  map: number[],
  bit: number,
  on = true,
): number[] {
  const next = [...map];
  setWordBit(next, 25, bit, on);
  return next;
}

export function setGripperAction(map: number[], action: number): number[] {
  const next = [...map];
  writeWordLE(next, 6, action);
  return next;
}

export interface ParsedMemoryMap {
  d7500: number;
  mainAlarmCode: number;
  subAlarmCode: number;
  currentStation: number;
  travelPositionMm: number;
  liftPositionMm: number;
  d7515: number;
  d7625: number;
  d7506: number;
  equipmentTime: string;
  operationMode: string;
  equipmentState: string;
  workRequest: string;
  startStatus: string;
  inverterConnected: boolean;
  emergencySwitch: string;
  abnormality: EquipmentStatus['abnormality'];
  travelOrigin: EquipmentStatus['travelOrigin'];
  liftOrigin: EquipmentStatus['liftOrigin'];
  chuckOrigin: EquipmentStatus['chuckOrigin'];
}

export function parseReadMap(mapBytes: number[]): ParsedMemoryMap {
  const d7500 = readWordLE(mapBytes, 0);
  const d7515 = readWordLE(mapBytes, 15);
  const d7625 = readWordLE(mapBytes, 125);
  const d7506 = readWordLE(mapBytes, 6);

  const year = readWordLE(mapBytes, 131);
  const month = readWordLE(mapBytes, 132);
  const day = readWordLE(mapBytes, 133);
  const hour = readWordLE(mapBytes, 134);
  const minute = readWordLE(mapBytes, 135);
  const second = readWordLE(mapBytes, 136);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const equipmentTime =
    year > 0
      ? `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:${pad(second)}`
      : '-';

  const isAuto = (d7625 & D7625_BITS.EMS_AUTO_STATUS) !== 0;
  const isManual = (d7625 & D7625_BITS.EMS_MANUAL_STATUS) !== 0;
  const hasAlarm = (d7500 & D7500_BITS.EMS_ALARM) !== 0;
  const hasRecoverable = (d7500 & D7500_BITS.EMS_RECOVERABLE_ALARM) !== 0;
  const mainAlarmCode = readWordLE(mapBytes, 1);
  const operationMode = isManual ? 'Manual' : isAuto ? 'Auto' : '-';
  const equipmentState =
    hasAlarm || hasRecoverable || mainAlarmCode !== 0
      ? '에러'
      : isManual
        ? '수동'
        : isAuto
          ? '자동'
          : '-';

  return {
    d7500,
    mainAlarmCode,
    subAlarmCode: readWordLE(mapBytes, 2),
    currentStation: readWordLE(mapBytes, 3),
    travelPositionMm: readPositionMm(mapBytes, 20, 31),
    liftPositionMm: readPositionMm(mapBytes, 22, 33),
    d7515,
    d7625,
    d7506,
    equipmentTime,
    operationMode,
    equipmentState,
    workRequest: (d7500 & D7500_BITS.EMS_JOB_REQUEST) !== 0 ? '요구중' : '없음',
    startStatus: (d7500 & D7500_BITS.EMS_BUSY) !== 0 ? '시작' : '정지',
    inverterConnected: (d7625 & D7625_BITS.EMS_AUTO_READY_STATUS) !== 0,
    emergencySwitch: (d7625 & D7625_BITS.EMS_EMERGENCY_STOP_ACK) !== 0 ? 'ON' : 'OFF',
    abnormality: hasAlarm || hasRecoverable ? 'error' : 'normal',
    travelOrigin:
      (d7515 & D7515_BITS.TRAVEL_DEST_IN_POSITION) !== 0 ? 'confirmed' : 'unconfirmed',
    liftOrigin:
      (d7515 & D7515_BITS.LOADER1_HOME_POSITION) !== 0 ? 'confirmed' : 'unconfirmed',
    chuckOrigin:
      (d7515 & D7515_BITS.GRIPPER1_HOME_POSITION) !== 0 ? 'confirmed' : 'unconfirmed',
  };
}

export function mapReadMapToStatus(
  mapBytes: number[],
  equipmentId: string,
  previous?: EquipmentStatus,
): EquipmentStatus {
  const parsed = parseReadMap(mapBytes);
  const base = previous ?? defaultEquipmentStatus();
  const jobs = parseEmsJobStatus(mapBytes);
  const modeByte = base.equipmentModeByte;

  return {
    ...base,
    emsCargoJob: jobs.cargo,
    emsMoveJob: jobs.move,
    equipmentId,
    equipmentTime: parsed.equipmentTime,
    operationMode: parsed.operationMode,
    equipmentState: parsed.equipmentState,
    equipmentModeByte: modeByte,
    forceModeActive: (modeByte & (1 << 2)) !== 0,
    setupModeActive: (modeByte & (1 << 3)) !== 0,
    workRequest: parsed.workRequest,
    startStatus: parsed.startStatus,
    inverterConnected: parsed.inverterConnected,
    emergencySwitch: parsed.emergencySwitch,
    abnormality: parsed.abnormality,
    travelPositionMm: parsed.travelPositionMm,
    liftPositionMm: parsed.liftPositionMm,
    travelOrigin: parsed.travelOrigin,
    liftOrigin: parsed.liftOrigin,
    chuckOrigin: parsed.chuckOrigin,
    mainAlarmCode: parsed.mainAlarmCode,
    subAlarmCode: parsed.subAlarmCode,
    currentStation: parsed.currentStation,
    gripperAction: parsed.d7506,
    jobRequest: (parsed.d7500 & D7500_BITS.EMS_JOB_REQUEST) !== 0,
    emsBusy: (parsed.d7500 & D7500_BITS.EMS_BUSY) !== 0,
    emsAlarm: (parsed.d7500 & D7500_BITS.EMS_ALARM) !== 0,
  };
}
