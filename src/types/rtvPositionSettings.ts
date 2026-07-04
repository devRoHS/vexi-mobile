/** RTV 위치설정 — Position ID 1~25 */
export const RTV_POSITION_COUNT = 25;

export type RtvPositionSettings = readonly string[];

export function defaultRtvPositionSettings(): string[] {
  return Array.from({ length: RTV_POSITION_COUNT }, () => '0');
}

export const EMPTY_RTV_POSITION_SETTINGS: RtvPositionSettings = defaultRtvPositionSettings();
