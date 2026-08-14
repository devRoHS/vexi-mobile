import { Buffer } from 'buffer';

import { EMS_DEVICE_TYPE, EMS_RESPONSE_HEADER_SIZE, PREAMBLE_SIZE } from './constants';
import { decodeVexiTimeWord } from './time';
import { defaultEquipmentStatus, type EquipmentStatus } from '../types/device';
import type { EmsCargoJobStatus, EmsMoveJobStatus } from './emsJob';
import {
  EMS_EQUIPMENT_STATUS1_ERROR_BIT,
  parseEmsErrorCodeBytes,
} from './emsErrorCode';
import {
  describeBeadDetect,
  describeCageOperation,
  resolveCageMotionSummary,
} from './emsCageStatus';
import { readEmsDiBytes, readEmsDoBytes } from './emsIoStatus';
import {
  EMS_STATUS_LOADER1_OFFSET,
  EMS_STATUS_LOADER2_OFFSET,
  describeEmsJobCode,
  describeEmsProcessStatus,
  describeEmsProcessStep,
  formatEmsJobNumber,
  formatEmsStationLabel,
  isLoaderSlotActive,
  parseEmsStatusCargoJobBlock,
  parseEmsStatusJobBlock,
  parseEmsLoaderCoreFields,
  withLoaderCoreFields,
  type EmsStatusCargoJobBlock,
  type EmsStatusJobBlock,
} from './emsStatusJob';

export const EMS_RESPONSE_BODY_OFFSET = PREAMBLE_SIZE + EMS_RESPONSE_HEADER_SIZE;

/**
 * Rev.92 0x0030 EMS 상태조회 응답 바디 오프셋 (6호기 실측 패킷 기준, 바디 시작=절대 26)
 */
const B = {
  PROJECT: 0,
  GROUP: 6,
  UNIT: 7,
  SAFETY_PLUG: 9,
  EQUIPMENT_MODE: 37, // 바디+37 = 절대 63
  EQUIPMENT_STATUS1: 38,
  EQUIPMENT_STATUS2: 39,
  OPERATION_CODE: 40,
  CURRENT_STATION: 49,
  CURRENT_POSITION: 51,
  ALIGN_STATUS: 53,
  STATION_INFO: 54,
  DEST_STATION: 57,
  DEST_POSITION: 59,
  WORKABLE_STATION: 61,
  WORKABLE_POSITION: 63,
  SECTION_INFO: 65,
  TRAVEL_STATUS1: 96,
  TRAVEL_STATUS2: 97,
  TRAVEL_CURRENT_POS: 98,
  TRAVEL_CURRENT_SPEED: 102,
  TRAVEL_DEST_POS: 104,
  TRAVEL_TARGET_SPEED: 108,
  TRAVEL_INVERTER_ERROR: 110,
  LIFT_STATUS1: 112,
  LIFT_STATUS2: 113,
  LIFT_CURRENT_POS: 114,
  LIFT_CURRENT_SPEED: 118,
  LIFT_DEST_POS: 120,
  LIFT_TARGET_SPEED: 124,
  LIFT_INVERTER_ERROR: 126,
  CAGE_STATUS1: 128,
  /** 절대 155 — Cage 상태2, Bit7=Chuck 원점확인 */
  CAGE_STATUS2: 129,
  CAGE_OPERATION: 130,
  CAGE_LOCATION_MOVE: 131,
  CAGE_STATUS3: 132,
} as const;

export interface EmsResponseHeader {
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
  protocolVersion: number;
  firmwareVersion: string;
  systemTime: string;
}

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

function hasBit(value: number, bit: number): boolean {
  return (value & (1 << bit)) !== 0;
}

/** 장비모드(바디+37, 절대 63): Bit0=자동, Bit1=수동, Bit2=강제, Bit3=셋업. Bit2+3=셋업모드2, Bit3=셋업모드1, Bit2=강제모드 */
export function resolveEquipmentModeFromByte(modeByte: number): {
  operationMode: string;
  equipmentState: string;
  forceMode: boolean;
} {
  const isAuto = hasBit(modeByte, 0);
  const isManual = hasBit(modeByte, 1);
  const isForce = hasBit(modeByte, 2);
  const isSetup = hasBit(modeByte, 3);

  if (isForce && isSetup) {
    return { operationMode: 'Setup', equipmentState: '셋업모드2', forceMode: true };
  }
  if (isSetup) {
    return { operationMode: 'Setup', equipmentState: '셋업모드1', forceMode: false };
  }
  if (isForce) {
    return { operationMode: 'Force', equipmentState: '강제모드', forceMode: true };
  }

  const operationMode = isManual ? 'Manual' : isAuto ? 'Auto' : '-';
  const equipmentState = isManual ? '수동' : isAuto ? '자동' : '-';

  return { operationMode, equipmentState, forceMode: false };
}

function onOff(value: boolean): string {
  return value ? 'ON' : 'OFF';
}

function formatSpeedMmPerMin(raw: number): string {
  return raw === 0 ? '0.0' : (raw / 10).toFixed(1);
}

function formatBcdByte(value: number): string {
  const hi = (value >> 4) & 0x0f;
  const lo = value & 0x0f;
  return `${hi}${lo}`;
}

/** Firmware 4B: [버전] [YY BCD] [MM BCD] [DD BCD] → "26.06.03" */
function formatFirmware(bytes: number[], offset: number): string {
  const yy = formatBcdByte(readByte(bytes, offset + 1));
  const mm = formatBcdByte(readByte(bytes, offset + 2));
  const dd = formatBcdByte(readByte(bytes, offset + 3));
  return `${yy}.${mm}.${dd}`;
}

function formatSystemTime(bytes: number[], offset: number): string {
  const timeWord = readUInt16LE(bytes, offset);
  const { hours, minutes, seconds } = decodeVexiTimeWord(timeWord);
  const day = (readByte(bytes, offset + 2) - 0x28) & 0xff;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return day > 0
    ? `${pad(day)}일 ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function isEmsStatusResponse(bytes: number[]): boolean {
  return (
    bytes.length >= EMS_RESPONSE_BODY_OFFSET + 20 &&
    bytes[0] === 0x16 &&
    bytes[3] === 0x16 &&
    bytes[bytes.length - 1] === 0xf5 &&
    (readByte(bytes, 11) & 0x80) !== 0 &&
    readByte(bytes, 14) === 0x30 &&
    readByte(bytes, 4) === EMS_DEVICE_TYPE
  );
}

export function parseEmsResponseHeader(bytes: number[]): EmsResponseHeader {
  const firmwareOffset = PREAMBLE_SIZE + 14;
  const systemTimeOffset = PREAMBLE_SIZE + 18;

  return {
    srcType: readByte(bytes, 4),
    srcIndex: readByte(bytes, 5),
    dstType: readByte(bytes, 6),
    dstIndex: readByte(bytes, 7),
    sequence: readByte(bytes, 8),
    bypassHigh: readByte(bytes, 9),
    bypassLow: readByte(bytes, 10),
    command1: readByte(bytes, 11),
    lengthField: readUInt16LE(bytes, 12),
    command2: readByte(bytes, 14),
    protocolVersion: readByte(bytes, 17),
    firmwareVersion: formatFirmware(bytes, firmwareOffset),
    systemTime: formatSystemTime(bytes, systemTimeOffset),
  };
}

function buildCargoJobStatus(task: EmsStatusCargoJobBlock): EmsCargoJobStatus {
  const active = isLoaderSlotActive(task, 'cargo');
  const jobId = formatEmsJobNumber(task.jobNumber);
  const orderLabel =
    task.jobCode > 0 ? describeEmsJobCode(task.jobCode) : '화물반송';
  const statusLabel = describeEmsProcessStatus(task.processStatus, active);
  const stepLabel = describeEmsProcessStep(task.processStep);

  return {
    jobId: active ? jobId : 0,
    jobLabel: active ? `${jobId} / ${orderLabel}` : '0 / 작업없음',
    chuckingWidth: active ? String(task.chuckingWidth) : '0',
    loadingHeightCm: active ? String(task.loadingHeightCm) : '0',
    unloadingHeightCm: active ? String(task.unloadingHeightCm) : '0',
    from: active
      ? formatEmsStationLabel(task.fromStation, task.fromPosition)
      : 'S0-P0',
    to: active ? formatEmsStationLabel(task.toStation, task.toPosition) : 'S0-P0',
    processStatus: active ? statusLabel : '지령없음',
    processStep: active ? stepLabel : '지령없음',
  };
}

function buildMoveJobStatus(task: EmsStatusJobBlock): EmsMoveJobStatus {
  const active = isLoaderSlotActive(task, 'move');
  const jobId = formatEmsJobNumber(task.jobNumber);
  const orderLabel =
    task.jobCode > 0 ? describeEmsJobCode(task.jobCode) : '이동';
  const statusLabel = describeEmsProcessStatus(task.processStatus, active);
  const stepLabel = describeEmsProcessStep(task.processStep);

  return {
    jobId: active ? jobId : 0,
    jobLabel: active ? `${jobId} / ${orderLabel}` : '0 / 작업없음',
    from: active
      ? formatEmsStationLabel(task.fromStation, task.fromPosition)
      : 'S0-P0',
    to: active
      ? formatEmsStationLabel(task.toStation, task.toPosition)
      : 'S0-P0',
    processStatus: active ? statusLabel : '지령없음',
    processStep: active ? stepLabel : '지령없음',
  };
}

function parseEmsJobsFromStatusBody(bytes: number[]): {
  cargo: EmsCargoJobStatus;
  move: EmsMoveJobStatus;
} {
  const bodyStart = EMS_RESPONSE_BODY_OFFSET;
  const body = bytes.slice(bodyStart);
  const core = parseEmsLoaderCoreFields(body);
  const loader1 = withLoaderCoreFields(
    parseEmsStatusCargoJobBlock(body, EMS_STATUS_LOADER1_OFFSET),
    core,
  );
  const loader2 = withLoaderCoreFields(
    parseEmsStatusJobBlock(body, EMS_STATUS_LOADER2_OFFSET),
    core,
  );

  return {
    cargo: buildCargoJobStatus(loader1),
    move: buildMoveJobStatus(loader2),
  };
}

export { parseEmsJobsFromStatusBody };

export function parseEmsStatusResponse(
  bytes: number[],
  previous?: EquipmentStatus,
): EquipmentStatus {
  const base = previous ?? defaultEquipmentStatus();
  const body = EMS_RESPONSE_BODY_OFFSET;
  const b = (offset: number) => readByte(bytes, body + offset);
  const u16 = (offset: number) => readUInt16LE(bytes, body + offset);
  const u32 = (offset: number) => readUInt32LE(bytes, body + offset);

  const projectNumber = Buffer.from(bytes.slice(body + B.PROJECT, body + B.PROJECT + 6))
    .toString('ascii')
    .replace(/\0/g, '')
    .trim();
  const equipmentId = projectNumber || base.equipmentId;

  const mode = b(B.EQUIPMENT_MODE);
  const status1 = b(B.EQUIPMENT_STATUS1);
  const status2 = b(B.EQUIPMENT_STATUS2);
  const travel1 = b(B.TRAVEL_STATUS1);
  const travel2 = b(B.TRAVEL_STATUS2);
  const lift2 = b(B.LIFT_STATUS2);
  const cage1 = b(B.CAGE_STATUS1);
  const cage2 = b(B.CAGE_STATUS2);
  const cage3 = b(B.CAGE_STATUS3);
  const align = b(B.ALIGN_STATUS);
  const cageOperationByte = b(B.CAGE_OPERATION);
  const cageOperationDetail = describeCageOperation(cageOperationByte);
  const cageMotionSummary = resolveCageMotionSummary(cageOperationByte);

  const hasEquipmentError = hasBit(status1, EMS_EQUIPMENT_STATUS1_ERROR_BIT);
  const errorCode = parseEmsErrorCodeBytes(bytes, body, hasEquipmentError);
  const travelInverterError = u16(B.TRAVEL_INVERTER_ERROR);
  const liftInverterError = u16(B.LIFT_INVERTER_ERROR);
  const travelPos = u32(B.TRAVEL_CURRENT_POS);
  const travelDest = u32(B.TRAVEL_DEST_POS);
  const travelSpeed = u16(B.TRAVEL_CURRENT_SPEED);
  const travelTargetSpeed = u16(B.TRAVEL_TARGET_SPEED);
  const liftPos = u32(B.LIFT_CURRENT_POS);
  const liftDest = u32(B.LIFT_DEST_POS);
  const liftSpeed = u16(B.LIFT_CURRENT_SPEED);
  const liftTargetSpeed = u16(B.LIFT_TARGET_SPEED);

  const responseHeader = parseEmsResponseHeader(bytes);
  const hasError = hasEquipmentError;
  const modeDisplay = resolveEquipmentModeFromByte(mode);
  const operationMode = hasError ? 'Error' : modeDisplay.operationMode;
  const equipmentState = hasError ? '에러' : modeDisplay.equipmentState;
  const jobs = parseEmsJobsFromStatusBody(bytes);

  return {
    ...base,
    emsCargoJob: jobs.cargo,
    emsMoveJob: jobs.move,
    version: responseHeader.firmwareVersion,
    equipmentTime: responseHeader.systemTime,
    equipmentId,
    operationMode,
    equipmentState,
    equipmentModeByte: hasError ? 0 : mode,
    forceModeActive: hasError ? false : hasBit(mode, 2),
    setupModeActive: hasError ? false : hasBit(mode, 3),
    workRequest: hasBit(status1, 5) ? '요구중' : '없음',
    startStatus: hasBit(status1, 0) ? '시작' : '정지',
    inverterConnected: hasBit(status1, 4) || hasBit(travel2, 0) || hasBit(lift2, 0),
    jobRequest: hasBit(status1, 5),
    emsBusy: hasBit(status1, 0),
    mainAlarmCode: errorCode.major,
    subAlarmCode: errorCode.minor,
    detailAlarmCode: errorCode.detail,
    errorCodeDisplay: errorCode.display,
    travelInverterError,
    liftInverterError,
    currentStation: u16(B.CURRENT_STATION),
    currentStationP: u16(B.CURRENT_POSITION),
    destStationP: u16(B.DEST_POSITION),
    travelPositionMm: travelPos,
    liftPositionMm: liftPos,
    targetTravelPosition: String(u16(B.DEST_STATION)),
    targetPositionMm: String(travelDest),
    currentSpeed: formatSpeedMmPerMin(travelSpeed),
    targetSpeed: formatSpeedMmPerMin(travelTargetSpeed),
    liftCurrentSpeed: formatSpeedMmPerMin(liftSpeed),
    liftTargetSpeed: formatSpeedMmPerMin(liftTargetSpeed),
    liftTargetPositionMm: String(liftDest),
    travelOrigin:
      hasBit(travel1, 4) || hasBit(align, 0) || hasBit(align, 1) ? 'confirmed' : 'unconfirmed',
    liftOrigin: hasBit(lift2, 2) || hasBit(status2, 2) ? 'confirmed' : 'unconfirmed',
    chuckOrigin: hasBit(cage2, 7) ? 'confirmed' : 'unconfirmed',
    stoStatus: onOff(hasBit(lift2, 3)),
    abnormality: hasEquipmentError ? 'error' : 'normal',
    cargoDerailLeft: onOff(hasBit(cage1, 4)),
    cargoDerailRight: onOff(hasBit(cage1, 3)),
    loadedCargoDetect: hasBit(cage1, 2) ? '감지' : '미감지',
    locationMoveNumber: String(b(B.CAGE_LOCATION_MOVE)),
    cageOperationState: cageMotionSummary,
    cageOperationDetail,
    cageAlarm: onOff(hasBit(lift2, 1)),
    cageHome: onOff(hasBit(cage2, 0)),
    cageEnd: onOff(hasBit(cage2, 1)),
    cargoDetect1: onOff(hasBit(cage2, 3)),
    cargoDetect2: onOff(hasBit(cage2, 4)),
    cargoDetect3: onOff(hasBit(cage2, 5)),
    beadDetect1: describeBeadDetect(hasBit(cage3, 0)),
    beadDetect2: describeBeadDetect(hasBit(cage3, 1)),
    beadDetect3: describeBeadDetect(hasBit(cage3, 2)),
    diBytes: readEmsDiBytes(bytes),
    doBytes: readEmsDoBytes(bytes),
    recvType: 0x80,
  };
}
