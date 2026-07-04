import type { LabelValueField } from '../../components/LabelValueGrid';
import type { EquipmentStatus } from '../../types/device';
import { formatMainErrorCode } from '../../utils/equipmentStatusDisplay';
function onOff(value: boolean): string {
  return value ? 'ON' : 'OFF';
}

function originLabel(value: 'confirmed' | 'unconfirmed'): string {
  return value === 'confirmed' ? '확인' : '미확인';
}

export function buildTravelMonitorFields(status: EquipmentStatus): {
  left: LabelValueField[];
  right: LabelValueField[];
} {
  return {
    left: [
      { label: '현재 주행위치', value: String(status.currentStation) },
      { label: '목적 주행위치', value: status.targetTravelPosition },
      { label: '정위치', value: originLabel(status.travelOrigin) },
      { label: '동작상태', value: status.operationMode },
      { label: '에러코드', value: formatMainErrorCode(status) },
      { label: '인버터 알람', value: String(status.travelInverterError) },
      { label: '인버터 접속', value: onOff(status.inverterConnected) },
      { label: 'STO 상태', value: status.stoStatus },
      { label: '현재 토크 (%)', value: status.currentTorque },
    ],
    right: [
      { label: '현재위치값 (mm)', value: String(status.travelPositionMm) },
      { label: '현재속도 (m/min)', value: status.currentSpeed },
      { label: '목표위치값 (mm)', value: status.targetPositionMm },
      { label: '목표속도 (m/min)', value: status.targetSpeed },
    ],
  };
}

export function buildLiftMonitorFields(status: EquipmentStatus): {
  left: LabelValueField[];
  right: LabelValueField[];
} {
  return {
    left: [
      { label: '정위치', value: originLabel(status.liftOrigin) },
      { label: '동작상태', value: status.operationMode },
      { label: '에러코드', value: formatMainErrorCode(status) },
      { label: '인버터 알람', value: String(status.liftInverterError) },
      { label: '인버터 접속', value: onOff(status.inverterConnected) },
      { label: 'STO 상태', value: status.stoStatus },
      { label: '현재 토크 (%)', value: status.currentTorque },
    ],
    right: [
      { label: '현재위치값 (mm)', value: String(status.liftPositionMm) },
      { label: '현재속도 (m/min)', value: status.liftCurrentSpeed },
      { label: '목표위치값 (mm)', value: status.liftTargetPositionMm },
      { label: '목표속도 (m/min)', value: status.liftTargetSpeed },
    ],
  };
}

export function buildCageMonitorFields(status: EquipmentStatus): LabelValueField[] {
  return [
    { label: '이탈화물 감지(좌)', value: status.cargoDerailLeft },
    { label: '이탈화물 감지(우)', value: status.cargoDerailRight },
    { label: '적재화물 감지', value: status.loadedCargoDetect },
    { label: '동작상태', value: `${status.cageOperationState} / ${status.cageOperationDetail}`, span: 2 },
    { label: '위치 이동 번호', value: status.locationMoveNumber },
    { label: '비드감지1', value: status.beadDetect1 },
    { label: '비드감지2', value: status.beadDetect2 },
    { label: '비드감지3', value: status.beadDetect3 },
  ];
}

export function buildCageSplitRows(status: EquipmentStatus) {
  return [
    { left: { label: 'Alarm', value: status.cageAlarm }, right: { label: 'Home', value: status.cageHome } },
    { left: { label: 'End', value: status.cageEnd }, right: { label: '화물감지1', value: status.cargoDetect1 } },
    { left: { label: '화물감지2', value: status.cargoDetect2 }, right: { label: '화물감지3', value: status.cargoDetect3 } },
  ];
}
