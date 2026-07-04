/** EMS 위치설정 — Position ID 1~100 */
export const EMS_POSITION_COUNT = 100;

export type EmsPositionSettings = readonly string[];

export function defaultEmsPositionSettings(): string[] {
  return Array.from({ length: EMS_POSITION_COUNT }, () => '0');
}

export const EMPTY_EMS_POSITION_SETTINGS: EmsPositionSettings = defaultEmsPositionSettings();
