import type { DeviceType } from '../types/device';

/** EMS / RTV 설비 Wi-Fi 대역 */
export const EQUIPMENT_SUBNET = '192.168.100';
/** SRM 고정 IP (호기 1대) */
export const SRM_EQUIPMENT_IP = '192.168.10.11';

export const PHONE_IP_MIN = 160;
export const PHONE_IP_MAX = 250;

/** 수동 호기 선택 UI 상한 (SSID·AP별 실제 대수와는 별개) */
export const MAX_UNITS: Record<DeviceType, number> = {
  EMS: 11,
  RTV: 2,
  SRM: 1,
};

/** Rev.92 — AP(SSID)별 설비대수. G0X는 AP 이름이며 호기 번호가 아님. */
export const AP_PROFILESHEET = [
  { type: 'EMS' as const, ssid: 'SR50H-G01-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G02-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G03-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G04-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G05-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G06-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G07-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G08-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G09-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G10-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G11-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR50H-G12-AP01', unitCount: 3 },
  { type: 'EMS' as const, ssid: 'SR150H-S10-AP01', unitCount: 11 },
  { type: 'EMS' as const, ssid: 'SR150H-S20-AP01', unitCount: 11 },
  { type: 'EMS' as const, ssid: 'SR150H-G12-AP01', unitCount: 2 },
  { type: 'EMS' as const, ssid: 'SR150H-G34-AP01', unitCount: 2 },
  { type: 'EMS' as const, ssid: 'SR150H-G56-AP01', unitCount: 2 },
  { type: 'EMS' as const, ssid: 'SR150H-G78-AP01', unitCount: 2 },
  { type: 'EMS' as const, ssid: 'SR150H-NG-AP01', unitCount: 1 },
  { type: 'RTV' as const, ssid: 'RTV-LI-BELT1-AP01', unitCount: 1 },
  { type: 'RTV' as const, ssid: 'RTV1500-LI-TD1-AP01', unitCount: 1 },
  { type: 'RTV' as const, ssid: 'RTV-LI-CC1-AP01', unitCount: 1 },
  { type: 'RTV' as const, ssid: 'RTV-SY-BF12-AP01', unitCount: 2 },
  { type: 'RTV' as const, ssid: 'RTV-SY-BF34-AP01', unitCount: 2 },
  { type: 'RTV' as const, ssid: 'RTV-LI-SW1-AP01', unitCount: 1 },
] as const;

export const EMS_SSIDS = AP_PROFILESHEET.filter((row) => row.type === 'EMS').map((row) => row.ssid);
export const RTV_SSIDS = AP_PROFILESHEET.filter((row) => row.type === 'RTV').map((row) => row.ssid);
export const SRM_SSIDS = [] as const;

const SSIDS_BY_TYPE: Record<DeviceType, readonly string[]> = {
  EMS: EMS_SSIDS,
  RTV: RTV_SSIDS,
  SRM: SRM_SSIDS,
};

export function getSsidsForType(type: DeviceType): string[] {
  return [...SSIDS_BY_TYPE[type]];
}

export function lookupApProfile(ssid: string) {
  return AP_PROFILESHEET.find((row) => row.ssid === ssid);
}

/** 연결 Wi-Fi SSID 프로필이 있으면 해당 AP 설비대수, 없으면 MAX_UNITS */
export function getUnitCountLimit(type: DeviceType, connectedSsid: string | null | undefined): number {
  if (!connectedSsid) {
    return MAX_UNITS[type];
  }
  const profile = lookupApProfile(connectedSsid);
  if (!profile || profile.type !== type) {
    return MAX_UNITS[type];
  }
  return Math.min(profile.unitCount, MAX_UNITS[type]);
}

/** EMS/RTV: 192.168.100.{100+호기}. SRM: 192.168.10.11 고정 */
export function getEquipmentIp(type: DeviceType, deviceId: number): string {
  if (type === 'SRM') {
    return SRM_EQUIPMENT_IP;
  }
  const unit = Math.max(1, Math.min(deviceId, MAX_UNITS[type]));
  return `${EQUIPMENT_SUBNET}.${100 + unit}`;
}

export const UDP_PORT_EMS = 9000;
export const UDP_PORT_RTV = 9000;
export const UDP_PORT_SRM = 11000;

/** EMS·RTV 9000, SRM 11000 */
export function getUdpPort(type: DeviceType): number {
  if (type === 'SRM') {
    return UDP_PORT_SRM;
  }
  return UDP_PORT_EMS;
}

export function formatConnectionTarget(type: DeviceType, deviceId: number): string {
  const port = getUdpPort(type);
  if (type === 'SRM') {
    return `${SRM_EQUIPMENT_IP}:${port}`;
  }
  return `${getEquipmentIp(type, deviceId)}:${port} (${deviceId}호기)`;
}

export function getDefaultSsid(type: DeviceType): string {
  return getSsidsForType(type)[0] ?? '';
}

export function resolveSsidForType(type: DeviceType, currentSsid: string): string {
  const options = getSsidsForType(type);
  if (options.includes(currentSsid)) {
    return currentSsid;
  }
  return getDefaultSsid(type);
}

export function getPhoneIpHint(): string {
  return `${EQUIPMENT_SUBNET}.${PHONE_IP_MIN} ~ ${EQUIPMENT_SUBNET}.${PHONE_IP_MAX}`;
}

export function getPhoneIpDescription(): string {
  return 'EMS/RTV는 192.168.100.x Wi-Fi, SRM은 192.168.10.x 대역입니다. 핸드폰 IP는 DHCP로 할당되며 설비 IP(101~ 등)와 겹치지 않으면 됩니다.';
}
