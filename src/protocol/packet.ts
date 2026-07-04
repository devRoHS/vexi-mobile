import { Buffer } from 'buffer';

import { appendCrcToVexiFrame, verifyCrc } from './crc';
import {
  COMMAND_INDEX,
  dataBytesFromLengthField,
  EMS_DEVICE_TYPE,
  EMS_RESPONSE_HEADER_SIZE,
  FRAME_HEADER_SIZE,
  lengthFieldFromDataBytes,
  PACKET_TYPE_MASK,
  PREAMBLE,
  PREAMBLE_SIZE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
  STATUS_REQUEST_DATA_PREFIX_SIZE,
  STATUS_REQUEST_LENGTH_FIELD,
} from './constants';
import { buildEmsControlPacket, type EmsControlBuildOptions, type EmsControlCommand } from './emsControl';
import { EMS_RESPONSE_BODY_OFFSET, isEmsStatusResponse, parseEmsJobsFromStatusBody, parseEmsStatusResponse } from './emsStatusResponse';
import { isRev92StatusQueryResponse, isRtvStatusResponse, parseRtvStatusResponse } from './rtvStatusResponse';
import type { EmsJobCommand } from './emsJob';
import { buildEmsJobWritePayload, resolveEmsJobCommandIndex } from './emsJob';
import { EMS_STATUS_JOB_BLOCK_SIZE, EMS_STATUS_LOADER2_OFFSET } from './emsStatusJob';
import { SAMPLE_RX_HEX, SAMPLE_TX_HEX } from './fixtures';
import { RECV_TYPE, REQ_TYPE, mapReadMapToStatus } from './memoryMap';
import { buildTimestampWithMarker } from './time';

export function toHexString(bytes: number[] | Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

export function parseHexString(hex: string): number[] {
  return hex
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => parseInt(part, 16));
}

function readUInt16LE(bytes: number[], offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function writeUInt16LE(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff];
}

let sequenceCounter = 0;

function nextSequenceByte(): number {
  sequenceCounter = (sequenceCounter + 1) & 0xff;
  return sequenceCounter === 0 ? 1 : sequenceCounter;
}

export interface VexiFrameHeader {
  srcType: number;
  srcIndex: number;
  dstType: number;
  dstIndex: number;
  sequence: number;
  bypassHigh: number;
  bypassLow: number;
  command1: number;
  lengthField: number;
  command2: number;
  commandIndex: number;
  mapOffset: number;
}

export interface VexiFrame {
  raw: number[];
  header: VexiFrameHeader;
  eqId: number;
  requestFlag: number;
  recvType: number;
  mapOffset: number;
  equipmentId: string;
  mapData: number[];
  isValid: boolean;
  crcValid: boolean;
}

function splitCommandIndex(commandIndex: number): { command1: number; command2: number } {
  return {
    command1: (commandIndex >> 8) & 0xff,
    command2: commandIndex & 0xff,
  };
}

function combineCommandIndex(command1: number, command2: number): number {
  return ((command1 & 0xff) << 8) | (command2 & 0xff);
}

function buildFrameHeader(options: {
  dstIndex: number;
  dstType?: number;
  commandIndex: number;
  lengthField: number;
  sequence?: number;
  bypassHigh?: number;
  bypassLow?: number;
}): number[] {
  const { command1, command2 } = splitCommandIndex(options.commandIndex);

  return [
    SRC_DEVICE_TYPE,
    SRC_DEVICE_INDEX,
    options.dstType ?? EMS_DEVICE_TYPE,
    options.dstIndex & 0xff,
    (options.sequence ?? nextSequenceByte()) & 0xff,
    (options.bypassHigh ?? 0) & 0xff,
    (options.bypassLow ?? 0) & 0xff,
    command1 & 0xff,
    ...writeUInt16LE(options.lengthField),
    command2 & 0xff,
  ];
}

function finalizeFrame(bodyAfterPreamble: number[]): Uint8Array {
  const frame = appendCrcToVexiFrame([...PREAMBLE, ...bodyAfterPreamble]);
  if (__DEV__ && frame.length !== bodyAfterPreamble.length + PREAMBLE_SIZE + 3) {
    console.warn(`[VEXI] unexpected frame length ${frame.length}`);
  }
  return Uint8Array.from(frame);
}

function buildStatusRequestData(options?: {
  dataSize?: number;
  timestamp?: number[];
}): number[] {
  const dataSize = options?.dataSize ?? dataBytesFromLengthField(STATUS_REQUEST_LENGTH_FIELD);
  const prefix = [
    0x00,
    ...(options?.timestamp ?? buildTimestampWithMarker()),
  ];

  if (prefix.length > dataSize) {
    throw new Error(`status data prefix needs ${prefix.length} bytes, but dataSize is ${dataSize}`);
  }

  return [...prefix, ...new Array<number>(dataSize - prefix.length).fill(0)];
}

export function buildVexiPacket(options: {
  dstIndex: number;
  dstType?: number;
  commandIndex: number;
  data?: number[];
  lengthField?: number;
  sequence?: number;
  bypassHigh?: number;
  bypassLow?: number;
}): Uint8Array {
  const data = options.data ?? [];
  const lengthField = options.lengthField ?? lengthFieldFromDataBytes(data.length);
  const header = buildFrameHeader({
    dstIndex: options.dstIndex,
    dstType: options.dstType,
    commandIndex: options.commandIndex,
    lengthField,
    sequence: options.sequence,
    bypassHigh: options.bypassHigh,
    bypassLow: options.bypassLow,
  });
  return finalizeFrame([...header, ...data]);
}

export function parseVexiFrame(data: number[] | Uint8Array): VexiFrame {
  const bytes = Array.from(data);
  const minLength = PREAMBLE_SIZE + FRAME_HEADER_SIZE + 3;

  const hasPreamble =
    bytes.length >= minLength &&
    bytes[0] === 0x16 &&
    bytes[1] === 0x16 &&
    bytes[2] === 0x16 &&
    bytes[3] === 0x16 &&
    bytes[bytes.length - 1] === 0xf5;

  const command1 = bytes[11] ?? 0;
  const command2 = bytes[14] ?? 0;
  const commandIndex = combineCommandIndex(command1, command2);
  const header: VexiFrameHeader = {
    srcType: bytes[4] ?? 0,
    srcIndex: bytes[5] ?? 0,
    dstType: bytes[6] ?? 0,
    dstIndex: bytes[7] ?? 0,
    sequence: bytes[8] ?? 0,
    bypassHigh: bytes[9] ?? 0,
    bypassLow: bytes[10] ?? 0,
    command1,
    lengthField: readUInt16LE(bytes, 12),
    command2,
    commandIndex,
    mapOffset: commandIndex & 0x7fff,
  };

  const isResponse = (command1 & PACKET_TYPE_MASK) !== 0;
  const headerSize = isResponse ? EMS_RESPONSE_HEADER_SIZE : FRAME_HEADER_SIZE;
  const dataStart = PREAMBLE_SIZE + headerSize;
  const dataEnd = bytes.length - 3;
  const mapData = bytes.slice(dataStart, Math.max(dataStart, dataEnd));
  const crcValid = verifyCrc(bytes);

  const recvType = isResponse ? command1 : 0;
  const eqId = isResponse ? header.srcIndex : header.dstIndex;

  const equipmentId =
    Buffer.from(mapData.slice(0, 6))
      .toString('ascii')
      .replace(/\0/g, '')
      .trim() || '-';

  return {
    raw: bytes,
    header,
    eqId,
    requestFlag: header.commandIndex & 0xff,
    recvType,
    mapOffset: header.mapOffset,
    equipmentId,
    mapData,
    isValid: hasPreamble,
    crcValid,
  };
}

export function buildStatusRequestPacket(
  dstIndex = 1,
  options?: {
    dstType?: number;
    lengthField?: number;
    data?: number[];
    timestamp?: number[];
  },
): Uint8Array {
  const lengthField = options?.lengthField ?? STATUS_REQUEST_LENGTH_FIELD;
  const dataSize = dataBytesFromLengthField(lengthField);
  const data =
    options?.data ??
    buildStatusRequestData({
      dataSize,
      timestamp: options?.timestamp,
    });

  if (data.length !== dataSize) {
    throw new Error(
      `length field 0x${lengthField.toString(16)} requires ${dataSize} data bytes, got ${data.length}`,
    );
  }

  return buildVexiPacket({
    dstIndex,
    dstType: options?.dstType,
    commandIndex: COMMAND_INDEX.STATUS_QUERY,
    data,
    lengthField,
  });
}

export type ControlCommand = EmsControlCommand;

export function buildEmsJobPacket(
  command: EmsJobCommand,
  dstIndex = 1,
  options?: { sequence?: number; dstType?: number },
): Uint8Array {
  const payload = buildEmsJobWritePayload(command);
  return buildVexiPacket({
    dstIndex,
    dstType: options?.dstType,
    commandIndex: resolveEmsJobCommandIndex(command),
    data: payload,
    sequence: options?.sequence,
  });
}

export function buildControlPacket(
  command: ControlCommand,
  dstIndex = 1,
  options?: EmsControlBuildOptions,
): Uint8Array {
  return buildEmsControlPacket(command, dstIndex, options);
}

export function mapFrameToStatus(frame: VexiFrame, previous?: EquipmentStatus): EquipmentStatus {
  if (isRtvStatusResponse(frame.raw)) {
    return parseRtvStatusResponse(frame.raw, previous);
  }
  if (isEmsStatusResponse(frame.raw)) {
    return parseEmsStatusResponse(frame.raw, previous);
  }

  const isRev92EmsStatus =
    isRev92StatusQueryResponse(frame.raw) && frame.raw[4] === EMS_DEVICE_TYPE;
  if (isRev92EmsStatus) {
    return parseEmsStatusResponse(frame.raw, previous);
  }

  const equipmentId = frame.equipmentId !== '-' ? frame.equipmentId : previous?.equipmentId ?? '-';
  const status = mapReadMapToStatus(frame.mapData, equipmentId, previous);
  const minJobBytes =
    EMS_RESPONSE_BODY_OFFSET + EMS_STATUS_LOADER2_OFFSET + EMS_STATUS_JOB_BLOCK_SIZE;
  const hasRev92JobBlock =
    frame.raw.length >= minJobBytes &&
    (frame.raw[11] & PACKET_TYPE_MASK) !== 0 &&
    frame.raw[14] === 0x30;
  const jobs = hasRev92JobBlock ? parseEmsJobsFromStatusBody(frame.raw) : null;

  return {
    ...status,
    ...(jobs
      ? { emsCargoJob: jobs.cargo, emsMoveJob: jobs.move }
      : {}),
    recvType: frame.recvType,
    jobRequest: frame.recvType === RECV_TYPE.BASIC_RESPONSE,
  };
}

export const samplePackets = {
  rx: parseHexString(SAMPLE_RX_HEX),
  tx: parseHexString(SAMPLE_TX_HEX),
};

export function isStatusResponse(frame: VexiFrame): boolean {
  if (isRtvStatusResponse(frame.raw) || isEmsStatusResponse(frame.raw)) {
    return true;
  }
  const baseCommand = frame.header.commandIndex & 0x7fff;
  return (
    (frame.header.commandIndex & PACKET_TYPE_MASK) !== 0 &&
    (baseCommand === COMMAND_INDEX.STATUS_QUERY ||
      frame.recvType === RECV_TYPE.BASIC_RESPONSE ||
      frame.recvType === RECV_TYPE.EXTENDED_RESPONSE)
  );
}

export function getReqTypeLabel(reqType: number): string {
  return reqType === REQ_TYPE.EXTENDED_STATUS ? 'Extended (D7700)' : 'Basic (D7500)';
}

export const parseResponsePacket = parseVexiFrame;
export const mapPayloadToStatus = mapFrameToStatus;
