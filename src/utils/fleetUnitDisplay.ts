import type { ConnectionStatus, EquipmentStatus } from '../types/device';
import { formatMainErrorCode, resolveEquipmentState } from './equipmentStatusDisplay';

export const FLEET_UNIT_POLL_MS = 400;
/** @deprecated Prefer resolveFleetStaleThresholdMs(unitCount) for 1:N round-robin */
export const FLEET_STALE_THRESHOLD_MS = 2500;

/** 1:N 순환 조회 1주기 + 여유 1슬롯 — 그보다 짧으면 정상 호기도 응답 지연으로 표시됨 */
export function resolveFleetStaleThresholdMs(
  unitCount: number,
  pollMs = FLEET_UNIT_POLL_MS,
): number {
  return Math.max(FLEET_STALE_THRESHOLD_MS, unitCount * pollMs + pollMs);
}

export type FleetLinkTone = 'active' | 'live' | 'stale' | 'connecting' | 'offline' | 'error';

export interface FleetUnitSummary {
  unitNumber: number;
  equipmentState: string;
  errorCode: string;
  /** EMS 상태조회 절대 인덱스 75 — Current Station */
  station: string;
  /** 장비모드 Bit1 — 수동 */
  isManualMode: boolean;
  linkTone: FleetLinkTone;
  linkLabel: string;
}

export function resolveFleetLinkTone(options: {
  deviceId: string;
  activeDeviceId: string | null;
  connectionStatus: ConnectionStatus | undefined;
  fleetMonitoring: boolean;
  lastRxAt: number | undefined;
  status: EquipmentStatus | undefined;
  unitCount: number;
  now?: number;
}): { tone: FleetLinkTone; label: string } {
  const now = options.now ?? Date.now();
  const {
    deviceId,
    activeDeviceId,
    connectionStatus,
    fleetMonitoring,
    lastRxAt,
    status,
    unitCount,
  } = options;
  const staleThresholdMs = resolveFleetStaleThresholdMs(unitCount);

  if (status?.abnormality === 'error') {
    return { tone: 'error', label: '에러' };
  }

  const fleetLive =
    fleetMonitoring &&
    lastRxAt != null &&
    now - lastRxAt <= staleThresholdMs;

  if (activeDeviceId === deviceId) {
    if (connectionStatus === 'connected' || fleetLive) {
      return { tone: 'active', label: '조작 연결' };
    }
    if (connectionStatus === 'connecting') {
      return { tone: 'connecting', label: '조작 연결 중' };
    }
    if (connectionStatus === 'error') {
      return { tone: 'stale', label: '조작 오류' };
    }
  }

  if (fleetLive) {
    return { tone: 'live', label: '모니터링' };
  }

  if (fleetMonitoring && lastRxAt != null) {
    return { tone: 'stale', label: '응답 지연' };
  }

  return { tone: 'offline', label: '미응답' };
}

export function buildFleetUnitSummary(options: {
  unitNumber: number;
  deviceId: string;
  status: EquipmentStatus | undefined;
  activeDeviceId: string | null;
  connectionStatus: ConnectionStatus | undefined;
  fleetMonitoring: boolean;
  lastRxAt: number | undefined;
  unitCount: number;
  now?: number;
}): FleetUnitSummary {
  const link = resolveFleetLinkTone({
    deviceId: options.deviceId,
    activeDeviceId: options.activeDeviceId,
    connectionStatus: options.connectionStatus,
    fleetMonitoring: options.fleetMonitoring,
    lastRxAt: options.lastRxAt,
    status: options.status,
    unitCount: options.unitCount,
    now: options.now,
  });

  const equipmentState = resolveEquipmentState(options.status);

  return {
    unitNumber: options.unitNumber,
    equipmentState,
    errorCode: formatMainErrorCode(options.status),
    station:
      options.status != null ? String(options.status.currentStation) : '-',
    isManualMode: equipmentState === '수동',
    linkTone: link.tone,
    linkLabel: link.label,
  };
}

export function estimateFleetCycleSeconds(unitCount: number, pollMs = FLEET_UNIT_POLL_MS): number {
  return Math.max(1, Math.round((unitCount * pollMs) / 100) / 10);
}
