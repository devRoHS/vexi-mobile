import {
  lengthFieldFromDataBytes,
  PACKET_TYPE_MASK,
  PREAMBLE,
  RTV_DEVICE_TYPE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
} from './constants';
import { appendCrcToVexiFrame } from './crc';
import {
  formatDriveSpeedWord,
  parseSpeedInputToWord,
  type LiftSettingsWriteResult,
} from './emsDeviceSettings';
import type { RtvTravelDriveFieldKey, RtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { RTV_TRAVEL_DRIVE_FIELD_DEFS } from '../types/rtvTravelDriveSettings';

/** Rev.92 RTV 장치설정 — Command2 */
export const RTV_DEVICE_SETTINGS_CMD2 = {
  /** 주행드라이브 설정 읽기 */
  READ_TRAVEL_DRIVE: 0xa3,
  /** 주행드라이브 설정 쓰기 */
  WRITE_TRAVEL_DRIVE: 0xa4,
} as const;

export const RTV_DEVICE_SETTINGS_RESERVED_BYTES = 20;

/** 주행드라이브 조회 응답 — 절대 인덱스 (SYN 포함), Body 277바이트 @15 */
export const RTV_TRAVEL_DRIVE_RESPONSE = {
  DATA_START: 15,
  DATA_SIZE: 277,
  /** 속도·가속·감속·저크×2·Reserved(4) — 자동/수동 5구간 + 강제모드 */
  GROUP_STRIDE: 14,
  GROUP_STARTS: {
    autoHigh: 15,
    autoMed: 29,
    autoLow: 43,
    manualMed: 57,
    manualLow: 71,
    forceMode: 85,
    /** 크립속도 — uint16 1개만 (다음 14B reserved 블록과 별도) */
    creep: 99,
  },
  FIELD_OFFSET_IN_GROUP: {
    speed: 0,
    accel: 2,
    decel: 4,
  },
} as const;

/** 주행드라이브 쓰기 요청 — A3 조회 277바이트 앞에 34바이트 헤더 */
export const RTV_TRAVEL_DRIVE_WRITE = {
  DATA_START: 15,
  PREFIX_SIZE: 34,
  SETTINGS_BLOCK_START: 49,
  SETTINGS_BLOCK_SIZE: 277,
  /** 00 + 7F + 1F + 1F + Reserved(30) */
  CONTROL_FLAG2: 0x7f,
  CONTROL_FLAG3: 0x1f,
  CONTROL_FLAG4: 0x1f,
  PREFIX_RESERVED_BYTES: 30,
} as const;

const R = RTV_TRAVEL_DRIVE_RESPONSE;
const W = RTV_TRAVEL_DRIVE_WRITE;

const FIELD_ABSOLUTE_OFFSET: Record<RtvTravelDriveFieldKey, number> = {
  autoHighSpeed: R.GROUP_STARTS.autoHigh + R.FIELD_OFFSET_IN_GROUP.speed,
  autoHighAccel: R.GROUP_STARTS.autoHigh + R.FIELD_OFFSET_IN_GROUP.accel,
  autoHighDecel: R.GROUP_STARTS.autoHigh + R.FIELD_OFFSET_IN_GROUP.decel,
  autoMedSpeed: R.GROUP_STARTS.autoMed + R.FIELD_OFFSET_IN_GROUP.speed,
  autoMedAccel: R.GROUP_STARTS.autoMed + R.FIELD_OFFSET_IN_GROUP.accel,
  autoMedDecel: R.GROUP_STARTS.autoMed + R.FIELD_OFFSET_IN_GROUP.decel,
  autoLowSpeed: R.GROUP_STARTS.autoLow + R.FIELD_OFFSET_IN_GROUP.speed,
  autoLowAccel: R.GROUP_STARTS.autoLow + R.FIELD_OFFSET_IN_GROUP.accel,
  autoLowDecel: R.GROUP_STARTS.autoLow + R.FIELD_OFFSET_IN_GROUP.decel,
  manualMedSpeed: R.GROUP_STARTS.manualMed + R.FIELD_OFFSET_IN_GROUP.speed,
  manualMedAccel: R.GROUP_STARTS.manualMed + R.FIELD_OFFSET_IN_GROUP.accel,
  manualMedDecel: R.GROUP_STARTS.manualMed + R.FIELD_OFFSET_IN_GROUP.decel,
  manualLowSpeed: R.GROUP_STARTS.manualLow + R.FIELD_OFFSET_IN_GROUP.speed,
  manualLowAccel: R.GROUP_STARTS.manualLow + R.FIELD_OFFSET_IN_GROUP.accel,
  manualLowDecel: R.GROUP_STARTS.manualLow + R.FIELD_OFFSET_IN_GROUP.decel,
  forceModeSpeed: R.GROUP_STARTS.forceMode + R.FIELD_OFFSET_IN_GROUP.speed,
  forceModeAccel: R.GROUP_STARTS.forceMode + R.FIELD_OFFSET_IN_GROUP.accel,
  forceModeDecel: R.GROUP_STARTS.forceMode + R.FIELD_OFFSET_IN_GROUP.decel,
  creepSpeed: R.GROUP_STARTS.creep + R.FIELD_OFFSET_IN_GROUP.speed,
};

let sequenceCounter = 0;

function nextSequenceByte(): number {
  sequenceCounter = (sequenceCounter + 1) & 0xff;
  return sequenceCounter === 0 ? 1 : sequenceCounter;
}

function writeUInt16LE(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff];
}

function readUInt16LE(raw: number[], index: number): number {
  return (raw[index] ?? 0) | ((raw[index + 1] ?? 0) << 8);
}

function readByte(raw: number[], index: number): number {
  return raw[index] ?? 0;
}

function writeUInt16At(raw: number[], index: number, value: number): void {
  raw[index] = value & 0xff;
  raw[index + 1] = (value >> 8) & 0xff;
}

/** mm/s · ms 등 — uint16 그대로 */
export function formatDriveRateWord(value: number): string {
  return String(value);
}

export function parseRateInputToWord(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) {
    return 0;
  }
  const value = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, value);
}

function buildSettingsRequestBody(options: {
  dstIndex: number;
  dstType?: number;
  command2: number;
  data: number[];
  sequence?: number;
}): Uint8Array {
  const data = options.data;
  const header = [
    SRC_DEVICE_TYPE,
    SRC_DEVICE_INDEX,
    options.dstType ?? RTV_DEVICE_TYPE,
    options.dstIndex & 0xff,
    (options.sequence ?? nextSequenceByte()) & 0xff,
    0x00,
    0x00,
    0x00,
    ...writeUInt16LE(lengthFieldFromDataBytes(data.length)),
    options.command2 & 0xff,
    ...data,
  ];
  return Uint8Array.from(appendCrcToVexiFrame([...PREAMBLE, ...header]));
}

/** RTV 주행드라이브 설정 읽기 — Cmd2=0xA3, Reserved 20바이트 */
export function buildRtvDeviceSettingsReadTravelDrivePacket(
  dstIndex: number,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_DEVICE_SETTINGS_CMD2.READ_TRAVEL_DRIVE,
    data: new Array<number>(RTV_DEVICE_SETTINGS_RESERVED_BYTES).fill(0),
    sequence: options?.sequence,
  });
}

export function extractRtvTravelDriveSettingsBlock(raw: number[]): number[] | null {
  if (raw.length < R.DATA_START + 3) {
    return null;
  }
  const available = raw.length - R.DATA_START - 3;
  if (available < 1) {
    return null;
  }
  const block = raw.slice(R.DATA_START, R.DATA_START + Math.min(available, R.DATA_SIZE));
  while (block.length < R.DATA_SIZE) {
    block.push(0);
  }
  return block;
}

export function isValidRtvTravelDriveSettingsBlock(block: number[] | undefined): block is number[] {
  return block != null && block.length === W.SETTINGS_BLOCK_SIZE;
}

function encodeFieldValue(key: RtvTravelDriveFieldKey, displayValue: string): number {
  const def = RTV_TRAVEL_DRIVE_FIELD_DEFS.find((field) => field.key === key);
  if (def?.kind === 'speed') {
    return parseSpeedInputToWord(displayValue);
  }
  return parseRateInputToWord(displayValue);
}

function decodeFieldValue(key: RtvTravelDriveFieldKey, word: number): string {
  const def = RTV_TRAVEL_DRIVE_FIELD_DEFS.find((field) => field.key === key);
  if (def?.kind === 'speed') {
    return formatDriveSpeedWord(word);
  }
  return formatDriveRateWord(word);
}

export function parseRtvTravelDriveSettingsFromPacket(raw: number[]): Partial<RtvTravelDriveSettings> | null {
  if (raw.length < R.GROUP_STARTS.creep + 2) {
    return null;
  }

  const parsed: Partial<RtvTravelDriveSettings> = {};
  for (const field of RTV_TRAVEL_DRIVE_FIELD_DEFS) {
    const offset = FIELD_ABSOLUTE_OFFSET[field.key];
    parsed[field.key] = decodeFieldValue(field.key, readUInt16LE(raw, offset));
  }
  return parsed;
}

export function buildRtvTravelDriveWritePayload(
  settingsBlock: number[],
  settings: RtvTravelDriveSettings,
): number[] {
  if (!isValidRtvTravelDriveSettingsBlock(settingsBlock)) {
    throw new Error('RTV travel drive settings block must be loaded via read (277 bytes)');
  }

  const block = [...settingsBlock];
  for (const field of RTV_TRAVEL_DRIVE_FIELD_DEFS) {
    const absolute = FIELD_ABSOLUTE_OFFSET[field.key];
    const relative = absolute - R.DATA_START;
    writeUInt16At(block, relative, encodeFieldValue(field.key, settings[field.key]));
  }

  return [
    0x00,
    W.CONTROL_FLAG2,
    W.CONTROL_FLAG3,
    W.CONTROL_FLAG4,
    ...new Array<number>(W.PREFIX_RESERVED_BYTES).fill(0),
    ...block,
  ];
}

/** RTV 주행드라이브 설정 쓰기 — Cmd2=0xA4 */
export function buildRtvDeviceSettingsWriteTravelDrivePacket(
  dstIndex: number,
  settingsBlock: number[],
  settings: RtvTravelDriveSettings,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  const data = buildRtvTravelDriveWritePayload(settingsBlock, settings);
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_DEVICE_SETTINGS_CMD2.WRITE_TRAVEL_DRIVE,
    data,
    sequence: options?.sequence,
  });
}

export function isRtvDeviceSettingsReadTravelDriveResponse(raw: number[]): boolean {
  if (raw.length < 18) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_DEVICE_SETTINGS_CMD2.READ_TRAVEL_DRIVE;
}

export function parseRtvDeviceSettingsReadTravelDriveResponse(
  raw: number[],
): Partial<RtvTravelDriveSettings> | null {
  if (!isRtvDeviceSettingsReadTravelDriveResponse(raw)) {
    return null;
  }
  return parseRtvTravelDriveSettingsFromPacket(raw);
}

export function isRtvDeviceSettingsWriteTravelDriveResponse(raw: number[]): boolean {
  if (raw.length < 20) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_DEVICE_SETTINGS_CMD2.WRITE_TRAVEL_DRIVE;
}

export function parseRtvDeviceSettingsWriteTravelDriveResponse(
  raw: number[],
): LiftSettingsWriteResult | null {
  if (!isRtvDeviceSettingsWriteTravelDriveResponse(raw)) {
    return null;
  }

  const ackByte = readByte(raw, 15);
  const errorCode = readByte(raw, 16);
  const ack = ackByte === 0;
  const success = ack && errorCode === 0;

  let message: string;
  if (success) {
    message = '주행드라이브 데이터 쓰기 성공';
  } else if (errorCode === 10) {
    message = '주행드라이브 데이터 쓰기 실패 — 셋업모드에서만 쓸 수 있습니다';
  } else if (!ack) {
    message = `주행드라이브 데이터 쓰기 거부(NACK) — Error ${errorCode}`;
  } else {
    message = `주행드라이브 데이터 쓰기 실패 — Error ${errorCode}`;
  }

  return { ack, errorCode, success, message };
}
