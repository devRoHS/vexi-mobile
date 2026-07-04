import { RTV_DEVICE_TYPE } from './constants';

/** RTV 0x80 data[] — [4] RTV 피딩1 */
export const RTV_FEEDING1_ACTION = {
  STOP: 0,
  LEFT_LOW: 2,
  LEFT_HIGH: 12,
  RIGHT_LOW: 3,
  RIGHT_HIGH: 13,
} as const;

/** RTV 0x80 수동조그 data[] 오프셋 — EMS와 [5] Reserved 대신 피딩2 사용 */
export const RTV_MANUAL_JOG_ACTION_OFFSET = {
  TRAVEL: 2,
  LIFT: 3,
  FEEDING1: 4,
  FEEDING2: 5,
  POSITION_MOVE: 6,
} as const;

export type RtvFeeding1ChuckCommand =
  | 'chuckCatchLow'
  | 'chuckCatchMed'
  | 'chuckUncatchLow'
  | 'chuckUncatchMed';

export function isRtvDstType(dstType?: number): boolean {
  return dstType === RTV_DEVICE_TYPE;
}

/** 리모콘 catch/uncatch 축 → RTV 피딩1 action (저속 2/3 · 고속 12/13) */
export function rtvFeeding1ActionForChuckCommand(command: RtvFeeding1ChuckCommand): number {
  switch (command) {
    case 'chuckCatchLow':
      return RTV_FEEDING1_ACTION.LEFT_LOW;
    case 'chuckCatchMed':
      return RTV_FEEDING1_ACTION.LEFT_HIGH;
    case 'chuckUncatchLow':
      return RTV_FEEDING1_ACTION.RIGHT_LOW;
    case 'chuckUncatchMed':
      return RTV_FEEDING1_ACTION.RIGHT_HIGH;
  }
}
