/** RTV 주행드라이브 설정 — Cmd2 0xA3 조회 블록 */
export interface RtvTravelDriveSettings {
  autoHighSpeed: string;
  autoHighAccel: string;
  autoHighDecel: string;
  autoMedSpeed: string;
  autoMedAccel: string;
  autoMedDecel: string;
  autoLowSpeed: string;
  autoLowAccel: string;
  autoLowDecel: string;
  manualMedSpeed: string;
  manualMedAccel: string;
  manualMedDecel: string;
  manualLowSpeed: string;
  manualLowAccel: string;
  manualLowDecel: string;
  forceModeSpeed: string;
  forceModeAccel: string;
  forceModeDecel: string;
  creepSpeed: string;
}

export type RtvTravelDriveFieldKey = keyof RtvTravelDriveSettings;

export type RtvTravelDriveFieldKind = 'speed' | 'rate';

export interface RtvTravelDriveFieldDef {
  key: RtvTravelDriveFieldKey;
  label: string;
  kind: RtvTravelDriveFieldKind;
}

export const RTV_TRAVEL_DRIVE_FIELD_GROUPS: ReadonlyArray<{
  fields: readonly RtvTravelDriveFieldDef[];
}> = [
  {
    fields: [
      { key: 'autoHighSpeed', label: '자동고속 속도', kind: 'speed' },
      { key: 'autoHighAccel', label: '자동고속 가속도', kind: 'rate' },
      { key: 'autoHighDecel', label: '자동고속 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [
      { key: 'autoMedSpeed', label: '자동중속 속도', kind: 'speed' },
      { key: 'autoMedAccel', label: '자동중속 가속도', kind: 'rate' },
      { key: 'autoMedDecel', label: '자동중속 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [
      { key: 'autoLowSpeed', label: '자동저속 속도', kind: 'speed' },
      { key: 'autoLowAccel', label: '자동저속 가속도', kind: 'rate' },
      { key: 'autoLowDecel', label: '자동저속 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [
      { key: 'manualMedSpeed', label: '수동중속 속도', kind: 'speed' },
      { key: 'manualMedAccel', label: '수동중속 가속도', kind: 'rate' },
      { key: 'manualMedDecel', label: '수동중속 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [
      { key: 'manualLowSpeed', label: '수동저속 속도', kind: 'speed' },
      { key: 'manualLowAccel', label: '수동저속 가속도', kind: 'rate' },
      { key: 'manualLowDecel', label: '수동저속 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [
      { key: 'forceModeSpeed', label: '강제모드 속도', kind: 'speed' },
      { key: 'forceModeAccel', label: '강제모드 가속도', kind: 'rate' },
      { key: 'forceModeDecel', label: '강제모드 감속도', kind: 'rate' },
    ],
  },
  {
    fields: [{ key: 'creepSpeed', label: '크립속도', kind: 'speed' }],
  },
];

export const RTV_TRAVEL_DRIVE_FIELD_DEFS: RtvTravelDriveFieldDef[] =
  RTV_TRAVEL_DRIVE_FIELD_GROUPS.flatMap((group) => [...group.fields]);

export function defaultRtvTravelDriveSettings(): RtvTravelDriveSettings {
  return {
    autoHighSpeed: '0.0',
    autoHighAccel: '0',
    autoHighDecel: '0',
    autoMedSpeed: '0.0',
    autoMedAccel: '0',
    autoMedDecel: '0',
    autoLowSpeed: '0.0',
    autoLowAccel: '0',
    autoLowDecel: '0',
    manualMedSpeed: '0.0',
    manualMedAccel: '0',
    manualMedDecel: '0',
    manualLowSpeed: '0.0',
    manualLowAccel: '0',
    manualLowDecel: '0',
    forceModeSpeed: '0.0',
    forceModeAccel: '0',
    forceModeDecel: '0',
    creepSpeed: '0.0',
  };
}

export const EMPTY_RTV_TRAVEL_DRIVE_SETTINGS: RtvTravelDriveSettings = defaultRtvTravelDriveSettings();
