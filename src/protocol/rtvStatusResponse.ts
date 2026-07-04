import { Buffer } from 'buffer';

import { RTV_DEVICE_TYPE } from './constants';
import { formatEmsErrorCode } from './emsErrorCode';
import {
  EMS_RESPONSE_BODY_OFFSET,
  parseEmsResponseHeader,
  resolveEquipmentModeFromByte,
  type EmsResponseHeader,
} from './emsStatusResponse';
import { parseEmsJobsFromStatusBody } from './emsStatusResponse';
import { defaultEquipmentStatus, type EquipmentStatus } from '../types/device';

/** Rev.92 0x0030 RTV 상태조회 응답 — 바디 오프셋 (바디 시작=절대 26) */
const B = {
  PROJECT: 0,
  GROUP: 6,
  UNIT: 7,
  RAIL_TYPE: 9,
  SAFETY_PLUG: 12,
  EQUIPMENT_MODE: 37,
  EQUIPMENT_STATUS1: 38,
  EQUIPMENT_STATUS2: 39,
  OPERATION_CODE: 40,
  ERROR_CODE: 41,
  FEEDING1_STATION: 45,
  FEEDING1_POSITION: 47,
  FEEDING1_ALIGN: 49,
  FEEDING1_STATION_INFO: 50,
  FEEDING2_STATION: 53,
  FEEDING2_POSITION: 55,
  FEEDING2_ALIGN: 57,
  FEEDING2_STATION_INFO: 58,
  DEST_FEEDING1_STATION: 61,
  DEST_FEEDING1_POSITION: 63,
  DEST_FEEDING2_STATION: 65,
  DEST_FEEDING2_POSITION: 67,
  WORKABLE_STATION: 69,
  WORKABLE_POSITION: 71,
  SECTION_NUMBER: 73,
  DETECT_STATUS: 74,
  SENSOR_TYPE: 75,
  START_POSITION: 76,
  END_POSITION: 80,
  TRAVEL_SPEED: 84,
  TRAVEL_STATUS1: 95,
  TRAVEL_STATUS2: 96,
  TRAVEL_CURRENT_POS: 99,
  TRAVEL_CURRENT_SPEED: 103,
  TRAVEL_DEST_POS: 105,
  TRAVEL_TARGET_SPEED: 109,
  FEEDING1_STATUS1: 111,
  FEEDING1_STATUS2: 112,
  FEEDING1_CURRENT_SPEED: 145,
  FEEDING2_STATUS1: 153,
  FEEDING2_STATUS2: 154,
} as const;

const RTV_STATUS1_ALARM_BIT = 3;
const RTV_STATUS1_WARNING_BIT = 2;
const RTV_STATUS1_WORK_REQUEST_BIT = 0;
const RTV_STATUS1_EMERGENCY_BIT = 1;
const RTV_STATUS1_INVERTER_BIT = 4;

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

function onOff(value: boolean): string {
  return value ? 'ON' : 'OFF';
}

function formatSpeed(raw: number): string {
  return raw === 0 ? '0.0' : (raw / 10).toFixed(1);
}

export function isRev92StatusQueryResponse(bytes: number[]): boolean {
  return (
    bytes.length >= EMS_RESPONSE_BODY_OFFSET + 20 &&
    bytes[0] === 0x16 &&
    bytes[3] === 0x16 &&
    bytes[bytes.length - 1] === 0xf5 &&
    (readByte(bytes, 11) & 0x80) !== 0 &&
    readByte(bytes, 14) === 0x30
  );
}

export function isRtvStatusResponse(bytes: number[]): boolean {
  return isRev92StatusQueryResponse(bytes) && readByte(bytes, 4) === RTV_DEVICE_TYPE;
}

/** 절대 65 = 바디+39 장비상태2 — Bit6: 0=자동설정 1=수동설정 */
export function resolveRtvControlPanelSwitch(status2: number): string {
  return hasBit(status2, 6) ? '수동설정' : '자동설정';
}

export function resolveRtvFeedingOperationState(statusByte: number): {
  display: string;
  active: boolean;
} {
  if (!hasBit(statusByte, 0)) {
    return { display: '정지', active: false };
  }
  return {
    display: hasBit(statusByte, 3) ? '우측 동작' : '좌측 동작',
    active: true,
  };
}

function parseRtvErrorCode(bytes: number[], body: number, hasAlarm: boolean) {
  if (!hasAlarm) {
    return { major: 0, minor: 0, detail: 0, display: '-' };
  }
  const major = readByte(bytes, body + B.ERROR_CODE);
  const minor = readByte(bytes, body + B.ERROR_CODE + 1);
  const detail = readByte(bytes, body + B.ERROR_CODE + 2);
  return {
    major,
    minor,
    detail,
    display: formatEmsErrorCode(major, minor, detail),
  };
}

export function parseRtvStatusResponse(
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

  const mode = b(B.EQUIPMENT_MODE);
  const status1 = b(B.EQUIPMENT_STATUS1);
  const status2 = b(B.EQUIPMENT_STATUS2);
  const travel1 = b(B.TRAVEL_STATUS1);
  const travel2 = b(B.TRAVEL_STATUS2);
  const feeding1Status1 = b(B.FEEDING1_STATUS1);
  const feeding1Status2 = b(B.FEEDING1_STATUS2);
  const feeding2Status1 = b(B.FEEDING2_STATUS1);

  const hasAlarm = hasBit(status1, RTV_STATUS1_ALARM_BIT);
  const hasWarning = hasBit(status1, RTV_STATUS1_WARNING_BIT);
  const errorCode = parseRtvErrorCode(bytes, body, hasAlarm);
  const modeDisplay = resolveEquipmentModeFromByte(mode);
  const responseHeader: EmsResponseHeader = parseEmsResponseHeader(bytes);
  const hasWorkRequest = hasBit(status1, RTV_STATUS1_WORK_REQUEST_BIT);

  const travelPos = u32(B.TRAVEL_CURRENT_POS);
  const travelDest = u32(B.TRAVEL_DEST_POS);
  const feeding1Station = u16(B.FEEDING1_STATION);
  const feeding1Position = u16(B.FEEDING1_POSITION);
  const feeding2Station = u16(B.FEEDING2_STATION);
  const feeding2Position = u16(B.FEEDING2_POSITION);
  const feedingOperation = resolveRtvFeedingOperationState(feeding1Status1);
  const jobs = parseEmsJobsFromStatusBody(bytes);

  return {
    ...base,
    emsCargoJob: jobs.cargo,
    emsMoveJob: jobs.move,
    version: responseHeader.firmwareVersion,
    equipmentTime: responseHeader.systemTime,
    equipmentId: projectNumber || base.equipmentId,
    operationMode: hasAlarm ? 'Error' : modeDisplay.operationMode,
    equipmentState: hasAlarm ? '에러' : modeDisplay.equipmentState,
    equipmentModeByte: hasAlarm ? 0 : mode,
    forceModeActive: hasAlarm ? false : modeDisplay.forceMode,
    setupModeActive: hasAlarm ? false : hasBit(mode, 3),
    workRequest: hasWorkRequest ? '요구중' : '없음',
    startStatus: hasWorkRequest ? '시작' : '정지',
    inverterConnected:
      hasBit(status1, RTV_STATUS1_INVERTER_BIT) ||
      hasBit(travel2, 0) ||
      hasBit(feeding1Status2, 0),
    emergencySwitch: onOff(hasBit(status2, 7) || hasBit(status1, RTV_STATUS1_EMERGENCY_BIT)),
    abnormality: hasAlarm ? 'error' : hasWarning ? 'warning' : 'normal',
    travelPositionMm: travelPos,
    liftPositionMm: 0,
    travelOrigin: hasBit(travel2, 2) ? 'confirmed' : 'unconfirmed',
    liftOrigin: 'unconfirmed',
    chuckOrigin: 'unconfirmed',
    mainAlarmCode: errorCode.major,
    subAlarmCode: errorCode.minor,
    detailAlarmCode: errorCode.detail,
    errorCodeDisplay: errorCode.display,
    travelInverterError: 0,
    liftInverterError: 0,
    currentStation: feeding1Station,
    targetTravelPosition: String(u16(B.DEST_FEEDING1_STATION)),
    targetPositionMm: String(travelDest),
    currentSpeed: formatSpeed(u16(B.TRAVEL_CURRENT_SPEED)),
    targetSpeed: formatSpeed(u16(B.TRAVEL_TARGET_SPEED)),
    liftCurrentSpeed: formatSpeed(u16(B.FEEDING1_CURRENT_SPEED)),
    liftTargetSpeed: '-',
    liftTargetPositionMm: '-',
    cargoDerailLeft: onOff(hasBit(feeding1Status1, 6) || hasBit(feeding2Status1, 6)),
    cargoDerailRight: onOff(hasBit(feeding1Status1, 5) || hasBit(feeding2Status1, 5)),
    loadedCargoDetect:
      hasBit(feeding1Status1, 4) || hasBit(feeding2Status1, 4) ? '감지' : '미감지',
    cageHome: onOff(hasBit(status2, 0)),
    cageEnd: onOff(hasBit(status2, 1)),
    stoStatus: onOff(hasBit(travel1, 4)),
    cageOperationState: hasBit(travel1, 0) ? '동작' : '정지',
    cageOperationDetail: hasBit(travel1, 3)
      ? '후진'
      : hasBit(travel1, 0)
        ? '전진'
        : '정지',
    jobRequest: hasWorkRequest,
    emsBusy: hasWorkRequest,
    emsAlarm: hasAlarm,
    recvType: 0x80,
    diBytes: base.diBytes,
    doBytes: base.doBytes,
    rtvFeeding1Position: feeding1Position,
    rtvFeeding2Station: feeding2Station,
    rtvFeeding2Position: feeding2Position,
    rtvDestFeeding1Station: u16(B.DEST_FEEDING1_STATION),
    rtvDestFeeding1Position: u16(B.DEST_FEEDING1_POSITION),
    rtvSectionNumber: b(B.SECTION_NUMBER),
    rtvDetectStatus: b(B.DETECT_STATUS),
    rtvStartPositionMm: u32(B.START_POSITION),
    rtvEndPositionMm: u32(B.END_POSITION),
    rtvRailType: b(B.RAIL_TYPE),
    rtvSafetyPlug: b(B.SAFETY_PLUG) === 0 ? '연결' : '해제',
    rtvControlPanelSwitch: resolveRtvControlPanelSwitch(status2),
    rtvFeedingOperationState: feedingOperation.display,
    rtvFeedingOperationActive: feedingOperation.active,
  };
}

export { EMS_RESPONSE_BODY_OFFSET as RTV_RESPONSE_BODY_OFFSET };
