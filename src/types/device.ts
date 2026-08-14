import type { EmsCargoJobStatus, EmsMoveJobStatus } from '../protocol/emsJob';

export type DeviceType = 'EMS' | 'RTV' | 'SRM';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type ConnectionMode = 'device' | 'simulator' | 'relay';

export interface DeviceConfig {
  id: string;
  type: DeviceType;
  deviceId: number;
  ip: string;
  port: number;
  ssid?: string;
  firmware?: string;
  mode?: ConnectionMode;
  /** 서버 경유 모드 — relaySites.ts 프로필 ID */
  relaySiteId?: string;
  /** 서버 경유 — NAT 포트를 결정하는 라인 슬롯 (1-based, 100(A)=1) */
  relayLineSlot?: number;
}

export interface EquipmentStatus {
  version: string;
  equipmentTime: string;
  operationMode: string;
  equipmentState: string;
  /** 절대 63 장비모드 원본 바이트 (Bit0=Auto Bit1=Manual Bit2=Force Bit3=Setup) */
  equipmentModeByte: number;
  /** @deprecated equipmentModeByte Bit2 — UI는 hasEquipmentModeBit 사용 */
  forceModeActive: boolean;
  /** @deprecated equipmentModeByte Bit3 — UI는 hasEquipmentModeBit 사용 */
  setupModeActive: boolean;
  workRequest: string;
  startStatus: string;
  inverterConnected: boolean;
  emergencySwitch: string;
  abnormality: 'normal' | 'warning' | 'error';
  travelPositionMm: number;
  liftPositionMm: number;
  travelOrigin: 'confirmed' | 'unconfirmed';
  liftOrigin: 'confirmed' | 'unconfirmed';
  chuckOrigin: 'confirmed' | 'unconfirmed';
  equipmentId: string;
  mainAlarmCode: number;
  subAlarmCode: number;
  detailAlarmCode: number;
  errorCodeDisplay: string;
  travelInverterError: number;
  liftInverterError: number;
  currentStation: number;
  /** EMS 상태조회 절대 77 — Current Station Position (P) */
  currentStationP: number;
  /** EMS 상태조회 절대 85 — Dest Station Position (P) */
  destStationP: number;
  gripperAction: number;
  recvType: number;
  jobRequest: boolean;
  emsBusy: boolean;
  emsAlarm: boolean;
  targetTravelPosition: string;
  stoStatus: string;
  currentTorque: string;
  currentSpeed: string;
  targetPositionMm: string;
  targetSpeed: string;
  liftCurrentSpeed: string;
  liftTargetSpeed: string;
  liftTargetPositionMm: string;
  cargoDerailLeft: string;
  cargoDerailRight: string;
  loadedCargoDetect: string;
  locationMoveNumber: string;
  cageOperationState: string;
  cageOperationDetail: string;
  cageAlarm: string;
  cageHome: string;
  cageEnd: string;
  cargoDetect1: string;
  cargoDetect2: string;
  cargoDetect3: string;
  beadDetect1: string;
  beadDetect2: string;
  beadDetect3: string;
  emsCargoJob?: EmsCargoJobStatus;
  emsMoveJob?: EmsMoveJobStatus;
  /** 절대 207~216 — DI 10바이트 (실사용 ~9바이트) */
  diBytes: number[];
  /** 절대 227~236 — DO 10바이트 (실사용 ~9바이트) */
  doBytes: number[];
  /** RTV Feeding1 Position (바디+47) */
  rtvFeeding1Position?: number;
  rtvFeeding2Station?: number;
  rtvFeeding2Position?: number;
  rtvDestFeeding1Station?: number;
  rtvDestFeeding1Position?: number;
  rtvSectionNumber?: number;
  rtvDetectStatus?: number;
  rtvStartPositionMm?: number;
  rtvEndPositionMm?: number;
  rtvRailType?: number;
  rtvSafetyPlug?: string;
  /** RTV 절대 65 장비상태2 Bit6 — 0:자동설정 1:수동설정 */
  rtvControlPanelSwitch?: string;
  /** 절대 137 피딩1상태정보1 — Bit3/Bit0 기반 표시 문자열 */
  rtvFeedingOperationState?: string;
  rtvFeedingOperationActive?: boolean;
}

export const defaultEquipmentStatus = (): EquipmentStatus => ({
  version: 'EMS V2.06',
  equipmentTime: '-',
  operationMode: '-',
  equipmentState: '-',
  equipmentModeByte: 0,
  forceModeActive: false,
  setupModeActive: false,
  workRequest: '-',
  startStatus: '-',
  inverterConnected: false,
  emergencySwitch: '-',
  abnormality: 'normal',
  travelPositionMm: 0,
  liftPositionMm: 0,
  travelOrigin: 'unconfirmed',
  liftOrigin: 'unconfirmed',
  chuckOrigin: 'unconfirmed',
  equipmentId: '-',
  mainAlarmCode: 0,
  subAlarmCode: 0,
  detailAlarmCode: 0,
  errorCodeDisplay: '-',
  travelInverterError: 0,
  liftInverterError: 0,
  currentStation: 0,
  currentStationP: 0,
  destStationP: 0,
  gripperAction: 0,
  recvType: 0,
  jobRequest: false,
  emsBusy: false,
  emsAlarm: false,
  targetTravelPosition: '-',
  stoStatus: '-',
  currentTorque: '-',
  currentSpeed: '-',
  targetPositionMm: '-',
  targetSpeed: '-',
  liftCurrentSpeed: '-',
  liftTargetSpeed: '-',
  liftTargetPositionMm: '-',
  cargoDerailLeft: 'OFF',
  cargoDerailRight: 'OFF',
  loadedCargoDetect: '미감지',
  locationMoveNumber: '0',
  cageOperationState: '정지',
  cageOperationDetail: '정지',
  cageAlarm: 'OFF',
  cageHome: 'OFF',
  cageEnd: 'OFF',
  cargoDetect1: 'OFF',
  cargoDetect2: 'OFF',
  cargoDetect3: 'OFF',
  beadDetect1: 'OFF',
  beadDetect2: 'OFF',
  beadDetect3: 'OFF',
  emsCargoJob: {
    jobId: 0,
    jobLabel: '0 / 작업없음',
    chuckingWidth: '0',
    loadingHeightCm: '0',
    unloadingHeightCm: '0',
    from: 'S0-P0',
    to: 'S0-P0',
    processStatus: '지령없음',
    processStep: '지령없음',
  },
  emsMoveJob: {
    jobId: 0,
    jobLabel: '0 / 작업없음',
    from: 'S0-P0',
    to: 'S0-P0',
    processStatus: '지령없음',
    processStep: '지령없음',
  },
  diBytes: Array(10).fill(0),
  doBytes: Array(10).fill(0),
});

/** Zustand selector fallback — 매 렌더 새 객체 생성 방지 */
export const EMPTY_EQUIPMENT_STATUS: EquipmentStatus = defaultEquipmentStatus();
