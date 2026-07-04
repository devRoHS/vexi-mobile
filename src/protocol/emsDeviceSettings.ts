import {
  EMS_DEVICE_TYPE,
  lengthFieldFromDataBytes,
  PACKET_TYPE_MASK,
  PREAMBLE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
} from './constants';
import { appendCrcToVexiFrame } from './crc';
import type { AxisDeviceSettings, OffsetBatchOption, OriginReference } from '../types/deviceSettings';

/** Rev.92 장치설정 — Command2 */
export const EMS_DEVICE_SETTINGS_CMD2 = {
  /** 승강 설정 읽기 */
  READ_LIFT: 0xa5,
  /** 승강 설정 쓰기 */
  WRITE_LIFT: 0xa6,
} as const;

export const EMS_DEVICE_SETTINGS_RESERVED_BYTES = 20;

/** 승강 설정 조회 응답 — 패킷 절대 인덱스 */
export const EMS_LIFT_SETTINGS_RESPONSE = {
  DATA_START: 15,
  DATA_SIZE: 320,
  MANUAL_MED_SPEED: 57,
  MANUAL_LOW_SPEED: 71,
  FORCE_MODE_SPEED: 85,
  HOME_A_OFFSET: 261,
  HOME_B_OFFSET: 262,
  ORIGIN_SENSOR: 263,
  OFFSET_BATCH: 264,
} as const;

/** 승강 설정 쓰기 — 패킷 절대 인덱스 (조회 320바이트 앞에 34바이트 헤더) */
export const EMS_LIFT_SETTINGS_WRITE = {
  DATA_START: 15,
  PREFIX_SIZE: 34,
  SETTINGS_BLOCK_START: 49,
  SETTINGS_BLOCK_SIZE: 320,
  /** 00 + 7F + 1F + 1F + Reserved(30) */
  CONTROL_FLAG2: 0x7f,
  CONTROL_FLAG3: 0x1f,
  CONTROL_FLAG4: 0x1f,
  PREFIX_RESERVED_BYTES: 30,
  MANUAL_MED_SPEED: 91,
  MANUAL_LOW_SPEED: 105,
  FORCE_MODE_SPEED: 119,
  HOME_A_OFFSET: 295,
  HOME_B_OFFSET: 296,
  /** 조회(263/264) + PREFIX_SIZE */
  ORIGIN_SENSOR: 297,
  OFFSET_BATCH: 298,
} as const;

const R = EMS_LIFT_SETTINGS_RESPONSE;
const W = EMS_LIFT_SETTINGS_WRITE;
const MIN_RESPONSE_LENGTH = R.OFFSET_BATCH + 1;
const WRITE_PAYLOAD_SIZE = W.PREFIX_SIZE + W.SETTINGS_BLOCK_SIZE;

/** 승강 설정 쓰기 응답(0x80A6) — 패킷 절대 인덱스 */
export const EMS_LIFT_SETTINGS_WRITE_RESPONSE = {
  ACK: 15,
  ERROR: 16,
  /** ACK + Error + CRC(2) + ETX */
  MIN_LENGTH: 20,
} as const;

export const EMS_LIFT_SETTINGS_WRITE_ERROR = {
  NONE: 0,
  /** 셋업모드 아님 */
  NOT_SETUP_MODE: 10,
} as const;

export interface LiftSettingsWriteResult {
  ack: boolean;
  errorCode: number;
  success: boolean;
  message: string;
}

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

function payloadOffset(absoluteIndex: number): number {
  return absoluteIndex - W.DATA_START;
}

/** uint16 LE — 소수점 한 자리 (예: 0x00C8 → 20.0) */
export function formatDriveSpeedWord(value: number): string {
  return (value / 10).toFixed(1);
}

/** UI 입력 → 전송 word (30 / 30.0 → 300, 100 → 1000) */
export function parseSpeedInputToWord(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) {
    return 0;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.round(value * 10));
}

function parseOriginReference(value: number): OriginReference {
  return value === 1 ? 'Home B' : 'Home A';
}

function parseOffsetBatchOption(value: number): OffsetBatchOption {
  return value === 1 ? '제외' : '포함';
}

function encodeOriginReference(value: OriginReference): number {
  return value === 'Home B' ? 1 : 0;
}

function encodeOffsetBatchOption(value: OffsetBatchOption): number {
  return value === '제외' ? 1 : 0;
}

function parseOffsetByte(input: string): number {
  const digits = input.replace(/mm\s*$/i, '').trim();
  const value = Number.parseInt(digits, 10);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(255, value));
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

/** 승강 장치설정 읽기 — Cmd2=0xA5, Reserved 20바이트(0x00) */
export function buildEmsDeviceSettingsReadLiftPacket(
  dstIndex: number,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: EMS_DEVICE_SETTINGS_CMD2.READ_LIFT,
    data: new Array<number>(EMS_DEVICE_SETTINGS_RESERVED_BYTES).fill(0),
    sequence: options?.sequence,
  });
}

export function extractLiftSettingsBlock(raw: number[]): number[] | null {
  if (raw.length < R.DATA_START + R.DATA_SIZE) {
    return null;
  }
  return raw.slice(R.DATA_START, R.DATA_START + R.DATA_SIZE);
}

export function isValidLiftSettingsBlock(block: number[] | undefined): block is number[] {
  return block != null && block.length === W.SETTINGS_BLOCK_SIZE;
}

export function buildLiftSettingsWritePayload(
  settingsBlock: number[],
  lift: AxisDeviceSettings,
): number[] {
  if (!isValidLiftSettingsBlock(settingsBlock)) {
    throw new Error('lift settings block must be loaded via read (320 bytes)');
  }

  const block = [...settingsBlock];

  const payload = [
    0x00,
    W.CONTROL_FLAG2,
    W.CONTROL_FLAG3,
    W.CONTROL_FLAG4,
    ...new Array<number>(W.PREFIX_RESERVED_BYTES).fill(0),
    ...block,
  ];

  writeUInt16At(payload, payloadOffset(W.MANUAL_MED_SPEED), parseSpeedInputToWord(lift.manualMedSpeed));
  writeUInt16At(payload, payloadOffset(W.MANUAL_LOW_SPEED), parseSpeedInputToWord(lift.manualLowSpeed));
  writeUInt16At(payload, payloadOffset(W.FORCE_MODE_SPEED), parseSpeedInputToWord(lift.forceModeSpeed));
  payload[payloadOffset(W.HOME_A_OFFSET)] = parseOffsetByte(lift.homeAOffsetMm);
  payload[payloadOffset(W.HOME_B_OFFSET)] = parseOffsetByte(lift.homeBOffsetMm);
  payload[payloadOffset(W.ORIGIN_SENSOR)] = encodeOriginReference(lift.originReference);
  payload[payloadOffset(W.OFFSET_BATCH)] = encodeOffsetBatchOption(lift.offsetBatchOption);

  return payload;
}

/** 승강 장치설정 쓰기 — Cmd2=0xA6 */
export function buildEmsDeviceSettingsWriteLiftPacket(
  dstIndex: number,
  settingsBlock: number[],
  lift: AxisDeviceSettings,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  const data = buildLiftSettingsWritePayload(settingsBlock, lift);
  return buildSettingsRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: EMS_DEVICE_SETTINGS_CMD2.WRITE_LIFT,
    data,
    sequence: options?.sequence,
  });
}

export function isEmsDeviceSettingsWriteLiftResponse(raw: number[]): boolean {
  if (raw.length < EMS_LIFT_SETTINGS_WRITE_RESPONSE.MIN_LENGTH) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === EMS_DEVICE_SETTINGS_CMD2.WRITE_LIFT;
}

export function describeLiftSettingsWriteError(errorCode: number): string {
  switch (errorCode) {
    case EMS_LIFT_SETTINGS_WRITE_ERROR.NONE:
      return 'Error None';
    case EMS_LIFT_SETTINGS_WRITE_ERROR.NOT_SETUP_MODE:
      return '셋업모드 아님';
    default:
      return `Error ${errorCode}`;
  }
}

/** 승강 설정 쓰기 응답(0x80A6) — ACK/NACK + Error */
export function parseEmsDeviceSettingsWriteLiftResponse(raw: number[]): LiftSettingsWriteResult | null {
  if (!isEmsDeviceSettingsWriteLiftResponse(raw)) {
    return null;
  }

  const ackByte = readByte(raw, EMS_LIFT_SETTINGS_WRITE_RESPONSE.ACK);
  const errorCode = readByte(raw, EMS_LIFT_SETTINGS_WRITE_RESPONSE.ERROR);
  const ack = ackByte === 0;
  const success = ack && errorCode === EMS_LIFT_SETTINGS_WRITE_ERROR.NONE;

  let message: string;
  if (success) {
    message = '승강 데이터 쓰기 성공';
  } else if (errorCode === EMS_LIFT_SETTINGS_WRITE_ERROR.NOT_SETUP_MODE) {
    message = '승강 데이터 쓰기 실패 — 셋업모드에서만 쓸 수 있습니다';
  } else if (!ack) {
    message = `승강 데이터 쓰기 거부(NACK) — ${describeLiftSettingsWriteError(errorCode)}`;
  } else {
    message = `승강 데이터 쓰기 실패 — ${describeLiftSettingsWriteError(errorCode)}`;
  }

  return { ack, errorCode, success, message };
}

export function isEmsDeviceSettingsReadLiftResponse(raw: number[]): boolean {
  if (raw.length < 18) {
    return false;
  }
  const command1 = raw[11] ?? 0;
  const command2 = raw[14] ?? 0;
  return (command1 & PACKET_TYPE_MASK) !== 0 && command2 === EMS_DEVICE_SETTINGS_CMD2.READ_LIFT;
}

/** 승강 설정 조회 응답(0x80A5) → UI 필드 */
export function parseEmsDeviceSettingsReadLiftResponse(
  raw: number[],
): Partial<AxisDeviceSettings> | null {
  if (!isEmsDeviceSettingsReadLiftResponse(raw) || raw.length < MIN_RESPONSE_LENGTH) {
    return null;
  }

  return {
    manualMedSpeed: formatDriveSpeedWord(readUInt16LE(raw, R.MANUAL_MED_SPEED)),
    manualLowSpeed: formatDriveSpeedWord(readUInt16LE(raw, R.MANUAL_LOW_SPEED)),
    forceModeSpeed: formatDriveSpeedWord(readUInt16LE(raw, R.FORCE_MODE_SPEED)),
    homeAOffsetMm: String(readByte(raw, R.HOME_A_OFFSET)),
    homeBOffsetMm: String(readByte(raw, R.HOME_B_OFFSET)),
    originReference: parseOriginReference(readByte(raw, R.ORIGIN_SENSOR)),
    offsetBatchOption: parseOffsetBatchOption(readByte(raw, R.OFFSET_BATCH)),
  };
}
