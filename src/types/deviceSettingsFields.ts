import type { AxisDeviceSettings } from '../types/deviceSettings';

export type AxisSettingsFieldKey = keyof AxisDeviceSettings;

export type AxisSettingsInputKind = 'decimal' | 'offset' | 'origin' | 'batch';

export type SettingsAxis = 'lift' | 'travel';

export interface AxisSettingsFieldDef {
  key: AxisSettingsFieldKey;
  label: string;
  kind: AxisSettingsInputKind;
  axes: SettingsAxis[];
}

export const AXIS_SETTINGS_FIELD_DEFS: AxisSettingsFieldDef[] = [
  { key: 'manualMedSpeed', label: '수동중속속도', kind: 'decimal', axes: ['lift', 'travel'] },
  { key: 'manualLowSpeed', label: '수동저속속도', kind: 'decimal', axes: ['lift', 'travel'] },
  { key: 'forceModeSpeed', label: '강제모드속도', kind: 'decimal', axes: ['lift', 'travel'] },
  { key: 'homeAOffsetMm', label: '원점HomeA 오프셋', kind: 'offset', axes: ['lift'] },
  { key: 'homeBOffsetMm', label: '원점HomeB 오프셋', kind: 'offset', axes: ['lift'] },
  { key: 'originReference', label: '원점설정기준', kind: 'origin', axes: ['lift'] },
  { key: 'offsetBatchOption', label: '오프셋 일괄설정 옵션', kind: 'batch', axes: ['lift'] },
];

export function settingsFieldsForAxis(axis: SettingsAxis): AxisSettingsFieldDef[] {
  return AXIS_SETTINGS_FIELD_DEFS.filter((field) => field.axes.includes(axis));
}

export const ORIGIN_REFERENCE_OPTIONS = ['Home A', 'Home B'] as const;
export const OFFSET_BATCH_OPTIONS = ['포함', '제외'] as const;

/** 저장값/장치값에서 mm 접미사 제거 — 입력란에는 숫자만 */
export function offsetValueForInput(raw: string): string {
  return raw.replace(/mm\s*$/i, '').trim();
}

/** 오프셋 입력 — 숫자와 부호만 허용 */
export function sanitizeOffsetInput(text: string): string {
  const cleaned = text.replace(/[^0-9-]/g, '');
  if (cleaned === '' || cleaned === '-') {
    return cleaned;
  }
  const negative = cleaned.startsWith('-');
  const digits = cleaned.replace(/-/g, '');
  return negative ? `-${digits}` : digits;
}
