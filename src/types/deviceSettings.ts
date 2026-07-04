export type OriginReference = 'Home A' | 'Home B';
export type OffsetBatchOption = '포함' | '제외';

/** 승강 / 주행 공통 장치설정 필드 */
export interface AxisDeviceSettings {
  manualMedSpeed: string;
  manualLowSpeed: string;
  forceModeSpeed: string;
  homeAOffsetMm: string;
  homeBOffsetMm: string;
  originReference: OriginReference;
  offsetBatchOption: OffsetBatchOption;
}

export interface DeviceSettingsData {
  lift: AxisDeviceSettings;
  travel: AxisDeviceSettings;
}

export function defaultAxisDeviceSettings(): AxisDeviceSettings {
  return {
    manualMedSpeed: '0.0',
    manualLowSpeed: '0.0',
    forceModeSpeed: '0.0',
    homeAOffsetMm: '0',
    homeBOffsetMm: '0',
    originReference: 'Home A',
    offsetBatchOption: '포함',
  };
}

export function defaultDeviceSettings(): DeviceSettingsData {
  return {
    lift: defaultAxisDeviceSettings(),
    travel: defaultAxisDeviceSettings(),
  };
}

/** Zustand selector fallback — 매 렌더 새 객체 생성 방지 */
export const EMPTY_DEVICE_SETTINGS: DeviceSettingsData = defaultDeviceSettings();
