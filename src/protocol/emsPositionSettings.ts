import {
  EMS_DEVICE_TYPE,
  dataBytesFromLengthField,
  lengthFieldFromDataBytes,
  PACKET_TYPE_MASK,
  PREAMBLE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
} from './constants';
import { appendCrcToVexiFrame } from './crc';
import type { LiftSettingsWriteResult } from './emsDeviceSettings';
import { RTV_POSITION_SETTINGS_CMD2 } from './rtvPositionSettings';
import { EMS_POSITION_COUNT } from '../types/emsPositionSettings';

/** EMS 위치설정(주행 레일) 조회 요청 — Reserved 10바이트 */
export const EMS_POSITION_READ_REQUEST_RESERVED_BYTES = 10;

/**
 * EMS 위치설정 조회 응답 — 절대 인덱스 (SYN 포함), Body 475바이트 @15 (Length 0x01DC).
 * RTV(855B)와 헤더 필드는 유사하나 홈/보수 Reserved 구간이 길어 Position Total @89.
 */
export const EMS_POSITION_RESPONSE = {
  DATA_START: 15,
  DATA_SIZE: 475,
  RAIL_TYPE: 15,
  BARCODE_DIRECTION: 16,
  BARCODE_REFERENCE: 17,
  RESERVED_1: 21,
  RESERVED_1_BYTES: 10,
  TRAVEL_RANGE_START: 31,
  TRAVEL_RANGE_END: 35,
  HOME_SPEED_TYPE: 39,
  HOME_POSITION: 40,
  HOME_RESERVED: 44,
  HOME_RESERVED_BYTES: 20,
  MAINT_SPEED_TYPE: 64,
  MAINT_POSITION: 65,
  MAINT_RESERVED: 69,
  MAINT_RESERVED_BYTES: 20,
  POSITION_TOTAL: 89,
  POSITIONS_START: 90,
  POSITION_STRIDE: 4,
  positionOffset(id: number): number {
    return this.POSITIONS_START + (id - 1) * this.POSITION_STRIDE;
  },
} as const;

/** EMS 위치설정 쓰기 응답(0x8095) — 패킷 절대 인덱스 */
export const EMS_POSITION_WRITE_RESPONSE = {
  POSITION_TOTAL: 15,
  RESERVED: 16,
  RESERVED_BYTES: 4,
  ACK_RESULT: 20,
  ERROR_CODE: 21,
  MIN_LENGTH: 25,
} as const;

export const EMS_POSITION_WRITE_ERROR = {
  NONE: 0,
  COUNT: 3,
  VALUE_6: 6,
  VALUE_7: 7,
  NOT_SETUP_MODE: 10,
} as const;

const R = EMS_POSITION_RESPONSE;
const WR = EMS_POSITION_WRITE_RESPONSE;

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

function readUInt32LE(raw: number[], index: number): number {
  return (
    (raw[index] ?? 0) |
    ((raw[index + 1] ?? 0) << 8) |
    ((raw[index + 2] ?? 0) << 16) |
    ((raw[index + 3] ?? 0) << 24)
  );
}

function readByte(raw: number[], index: number): number {
  return raw[index] ?? 0;
}

function writeUInt32At(raw: number[], index: number, value: number): void {
  const word = value >>> 0;
  raw[index] = word & 0xff;
  raw[index + 1] = (word >> 8) & 0xff;
  raw[index + 2] = (word >> 16) & 0xff;
  raw[index + 3] = (word >> 24) & 0xff;
}

function payloadOffset(absoluteIndex: number): number {
  return absoluteIndex - R.DATA_START;
}

export function formatPositionWord(value: number): string {
  return String(value);
}

export function parsePositionInputToWord(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) {
    return 0;
  }
  const value = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(0xffffffff, value));
}

export function readEmsPositionTotalFromPacket(raw: number[]): number {
  return readByte(raw, R.POSITION_TOTAL);
}

export function readEmsPositionTotalFromBlock(block: number[]): number {
  return readByte(block, R.POSITION_TOTAL - R.DATA_START);
}

export function formatEmsPositionReadSuccessMessage(positionTotal: number): string {
  return `위치설정 데이터 읽기 성공 (Position ${positionTotal}개)`;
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

/** EMS 위치설정 읽기 — Cmd2=0x94 */
export function buildEmsPositionSettingsReadPacket(
  dstIndex: number,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_POSITION_SETTINGS_CMD2.READ,
    data: new Array<number>(EMS_POSITION_READ_REQUEST_RESERVED_BYTES).fill(0),
    sequence: options?.sequence,
  });
}

export function extractEmsPositionSettingsBlock(raw: number[]): number[] | null {
  if (raw.length < R.DATA_START + 3) {
    return null;
  }
  const dataSize =
    raw.length >= 14 ? dataBytesFromLengthField(readUInt16LE(raw, 12)) : R.DATA_SIZE;
  const targetSize = Math.max(R.DATA_SIZE, dataSize);
  const available = raw.length - R.DATA_START - 3;
  if (available < 1) {
    return null;
  }
  const block = raw.slice(R.DATA_START, R.DATA_START + Math.min(available, targetSize));
  while (block.length < R.DATA_SIZE) {
    block.push(0);
  }
  return block.slice(0, R.DATA_SIZE);
}

export function isValidEmsPositionSettingsBlock(block: number[] | undefined): block is number[] {
  return block != null && block.length === R.DATA_SIZE;
}

export function parseEmsPositionSettingsFromPacket(raw: number[]): string[] | null {
  if (raw.length < R.POSITIONS_START + R.POSITION_STRIDE) {
    return null;
  }

  const positionTotal = readEmsPositionTotalFromPacket(raw);
  const parseCount = Math.min(positionTotal, EMS_POSITION_COUNT);

  const positions = Array.from({ length: EMS_POSITION_COUNT }, () => '0');
  for (let id = 1; id <= parseCount; id += 1) {
    positions[id - 1] = formatPositionWord(readUInt32LE(raw, R.positionOffset(id)));
  }
  return positions;
}

export function buildEmsPositionWritePayload(
  settingsBlock: number[],
  positions: readonly string[],
): number[] {
  if (!isValidEmsPositionSettingsBlock(settingsBlock)) {
    throw new Error('EMS position settings block must be loaded via read (475 bytes)');
  }

  const block = [...settingsBlock];
  const positionTotal = Math.min(
    block[payloadOffset(R.POSITION_TOTAL)] ?? 0,
    EMS_POSITION_COUNT,
  );
  for (let id = 1; id <= positionTotal; id += 1) {
    writeUInt32At(
      block,
      payloadOffset(R.positionOffset(id)),
      parsePositionInputToWord(positions[id - 1] ?? '0'),
    );
  }
  return block;
}

/** EMS 위치설정 쓰기 — Cmd2=0x95, 475B 직접 송신 */
export function buildEmsPositionSettingsWritePacket(
  dstIndex: number,
  settingsBlock: number[],
  positions: readonly string[],
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  const data = buildEmsPositionWritePayload(settingsBlock, positions);
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: RTV_POSITION_SETTINGS_CMD2.WRITE,
    data,
    sequence: options?.sequence,
  });
}

export function isEmsPositionSettingsReadResponse(raw: number[]): boolean {
  if (raw.length < 18) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_POSITION_SETTINGS_CMD2.READ;
}

export function parseEmsPositionSettingsReadResponse(raw: number[]): string[] | null {
  if (!isEmsPositionSettingsReadResponse(raw)) {
    return null;
  }
  return parseEmsPositionSettingsFromPacket(raw);
}

export function isEmsPositionSettingsWriteResponse(raw: number[]): boolean {
  if (raw.length < EMS_POSITION_WRITE_RESPONSE.MIN_LENGTH) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === RTV_POSITION_SETTINGS_CMD2.WRITE;
}

function describeEmsPositionWriteError(errorCode: number): string {
  switch (errorCode) {
    case EMS_POSITION_WRITE_ERROR.NONE:
      return 'Error None';
    case EMS_POSITION_WRITE_ERROR.COUNT:
      return 'Count 이상';
    case EMS_POSITION_WRITE_ERROR.VALUE_6:
    case EMS_POSITION_WRITE_ERROR.VALUE_7:
      return '값 이상';
    case EMS_POSITION_WRITE_ERROR.NOT_SETUP_MODE:
      return '셋업모드 아님';
    default:
      return `Error ${errorCode}`;
  }
}

export function parseEmsPositionSettingsWriteResponse(raw: number[]): LiftSettingsWriteResult | null {
  if (!isEmsPositionSettingsWriteResponse(raw)) {
    return null;
  }

  const positionTotal = readByte(raw, WR.POSITION_TOTAL);
  const ackResult = readByte(raw, WR.ACK_RESULT);
  const errorCode = readByte(raw, WR.ERROR_CODE);
  const ack = ackResult === 0;
  const success = ack && errorCode === EMS_POSITION_WRITE_ERROR.NONE;

  let message: string;
  if (success) {
    message = `위치설정 데이터 쓰기 성공 (Position ${positionTotal}개)`;
  } else if (!ack) {
    message = `위치설정 데이터 쓰기 거부(NACK) — ${describeEmsPositionWriteError(errorCode)}`;
  } else {
    message = `위치설정 데이터 쓰기 실패 — ${describeEmsPositionWriteError(errorCode)}`;
  }

  return { ack, errorCode, success, message };
}
