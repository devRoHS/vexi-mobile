import {
  EMS_DEVICE_TYPE,
  lengthFieldFromDataBytes,
  PACKET_TYPE_MASK,
  PREAMBLE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
} from './constants';
import { appendCrcToVexiFrame } from './crc';
import {
  formatDriveSpeedWord,
  parseSpeedInputToWord,
  type LiftSettingsWriteResult,
} from './emsDeviceSettings';
import {
  formatDriveRateWord,
  parseRateInputToWord,
  RTV_DEVICE_SETTINGS_CMD2,
  RTV_TRAVEL_DRIVE_RESPONSE,
} from './rtvDeviceSettings';
import type { RtvTravelDriveFieldKey, RtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { RTV_TRAVEL_DRIVE_FIELD_DEFS } from '../types/rtvTravelDriveSettings';

/** EMS 주행드라이브 조회 응답 — 절대 인덱스, Body 328바이트 @15 (UI 필드 오프셋은 RTV와 동일) */
export const EMS_TRAVEL_DRIVE_RESPONSE = {
  DATA_START: RTV_TRAVEL_DRIVE_RESPONSE.DATA_START,
  DATA_SIZE: 328,
} as const;

/** EMS 주행드라이브 쓰기 — A3 조회 328바이트 앞에 34바이트 헤더 */
export const EMS_TRAVEL_DRIVE_WRITE = {
  DATA_START: 15,
  PREFIX_SIZE: 34,
  SETTINGS_BLOCK_START: 49,
  SETTINGS_BLOCK_SIZE: 328,
  CONTROL_FLAG2: 0x7f,
  CONTROL_FLAG3: 0x1f,
  CONTROL_FLAG4: 0x1f,
  PREFIX_RESERVED_BYTES: 30,
} as const;

const R = EMS_TRAVEL_DRIVE_RESPONSE;
const W = EMS_TRAVEL_DRIVE_WRITE;

const FIELD_ABSOLUTE_OFFSET: Record<RtvTravelDriveFieldKey, number> = (() => {
  const G = RTV_TRAVEL_DRIVE_RESPONSE.GROUP_STARTS;
  const F = RTV_TRAVEL_DRIVE_RESPONSE.FIELD_OFFSET_IN_GROUP;
  return {
    autoHighSpeed: G.autoHigh + F.speed,
    autoHighAccel: G.autoHigh + F.accel,
    autoHighDecel: G.autoHigh + F.decel,
    autoMedSpeed: G.autoMed + F.speed,
    autoMedAccel: G.autoMed + F.accel,
    autoMedDecel: G.autoMed + F.decel,
    autoLowSpeed: G.autoLow + F.speed,
    autoLowAccel: G.autoLow + F.accel,
    autoLowDecel: G.autoLow + F.decel,
    manualMedSpeed: G.manualMed + F.speed,
    manualMedAccel: G.manualMed + F.accel,
    manualMedDecel: G.manualMed + F.decel,
    manualLowSpeed: G.manualLow + F.speed,
    manualLowAccel: G.manualLow + F.accel,
    manualLowDecel: G.manualLow + F.decel,
    forceModeSpeed: G.forceMode + F.speed,
    forceModeAccel: G.forceMode + F.accel,
    forceModeDecel: G.forceMode + F.decel,
    creepSpeed: G.creep + F.speed,
  };
})();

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
    options.dstType ?? EMS_DEVICE_TYPE,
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

/** EMS 주행드라이브 설정 읽기 — Cmd2=0xA3 */
export function buildEmsDeviceSettingsReadTravelDrivePacket(
  dstIndex: number,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_DEVICE_SETTINGS_CMD2.READ_TRAVEL_DRIVE,
    data: new Array<number>(20).fill(0),
    sequence: options?.sequence,
  });
}

export function extractEmsTravelDriveSettingsBlock(raw: number[]): number[] | null {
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

export function isValidEmsTravelDriveSettingsBlock(block: number[] | undefined): block is number[] {
  return block != null && block.length === W.SETTINGS_BLOCK_SIZE;
}

/** 절대 인덱스 — RTV와 동일, 328B 응답에서도 동일 위치 */
export function parseEmsTravelDriveSettingsFromPacket(
  raw: number[],
): Partial<RtvTravelDriveSettings> | null {
  if (raw.length < RTV_TRAVEL_DRIVE_RESPONSE.GROUP_STARTS.creep + 2) {
    return null;
  }

  const parsed: Partial<RtvTravelDriveSettings> = {};
  for (const field of RTV_TRAVEL_DRIVE_FIELD_DEFS) {
    const offset = FIELD_ABSOLUTE_OFFSET[field.key];
    parsed[field.key] = decodeFieldValue(field.key, readUInt16LE(raw, offset));
  }
  return parsed;
}

export function buildEmsTravelDriveWritePayload(
  settingsBlock: number[],
  settings: RtvTravelDriveSettings,
): number[] {
  if (!isValidEmsTravelDriveSettingsBlock(settingsBlock)) {
    throw new Error('EMS travel drive settings block must be loaded via read (328 bytes)');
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

/** EMS 주행드라이브 설정 쓰기 — Cmd2=0xA4 */
export function buildEmsDeviceSettingsWriteTravelDrivePacket(
  dstIndex: number,
  settingsBlock: number[],
  settings: RtvTravelDriveSettings,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  const data = buildEmsTravelDriveWritePayload(settingsBlock, settings);
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_DEVICE_SETTINGS_CMD2.WRITE_TRAVEL_DRIVE,
    data,
    sequence: options?.sequence,
  });
}

export function isEmsDeviceSettingsReadTravelDriveResponse(raw: number[]): boolean {
  if (raw.length < 18) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_DEVICE_SETTINGS_CMD2.READ_TRAVEL_DRIVE;
}

export function parseEmsDeviceSettingsReadTravelDriveResponse(
  raw: number[],
): Partial<RtvTravelDriveSettings> | null {
  if (!isEmsDeviceSettingsReadTravelDriveResponse(raw)) {
    return null;
  }
  return parseEmsTravelDriveSettingsFromPacket(raw);
}

export function isEmsDeviceSettingsWriteTravelDriveResponse(raw: number[]): boolean {
  if (raw.length < 20) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_DEVICE_SETTINGS_CMD2.WRITE_TRAVEL_DRIVE;
}

export function parseEmsDeviceSettingsWriteTravelDriveResponse(
  raw: number[],
): LiftSettingsWriteResult | null {
  if (!isEmsDeviceSettingsWriteTravelDriveResponse(raw)) {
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
