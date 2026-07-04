import {
  EMS_DEVICE_TYPE,
  lengthFieldFromDataBytes,
  PREAMBLE,
  SRC_DEVICE_INDEX,
  SRC_DEVICE_TYPE,
} from './constants';
import { appendCrcToVexiFrame, verifyCrc } from './crc';
import {
  isRtvDstType,
  RTV_MANUAL_JOG_ACTION_OFFSET,
  rtvFeeding1ActionForChuckCommand,
  type RtvFeeding1ChuckCommand,
} from './rtvControl';

/** Rev.92 EMS Command2 (요청 Command1=0x00) */
export const EMS_CMD2 = {
  ORIGIN_SET: 0x44,
  START: 0x50,
  ALARM_RESET: 0x52,
  EMERGENCY_STOP: 0x55,
  MODE_CHANGE: 0x58,
  MANUAL_JOG: 0x80,
} as const;

export const EMS_MODE_VALUE = {
  MANUAL: 0,
  SETUP: 1,
  AUTO: 2,
} as const;

export const MANUAL_FLAG1 = {
  /** 주행(Travel) */
  TRAVEL: 1 << 0,
  /** 승강(Lift) */
  LIFT: 1 << 1,
  /** Chuck / Fork1 */
  FORK1: 1 << 2,
  FORK2: 1 << 3,
  /** Cage 위치이동 */
  POSITION_MOVE: 1 << 4,
} as const;

/** Chuck(FORK1) — 0:Stop, 1:Catch저속, 2:Catch중속, 3:Uncatch저속, 4:Uncatch중속 */
export const CHUCK_MANUAL_ACTION = {
  STOP: 0,
  CATCH_LOW: 1,
  CATCH_MED: 2,
  UNCATCH_LOW: 3,
  UNCATCH_MED: 4,
} as const;

/** 위치이동(POSITION_MOVE) — 1:Home, 2:Position1 … 7:Position6 */
export const POSITION_MOVE_ACTION = {
  HOME: 1,
  POSITION_1: 2,
  POSITION_2: 3,
  POSITION_3: 4,
  POSITION_4: 5,
  POSITION_5: 6,
  POSITION_6: 7,
} as const;

/** 주행/승강 저속 0x01/0x02 · 중속 0x0B/0x0C */
export const MANUAL_ACTION = {
  LOW_FWD: 0x01,
  LOW_BACK: 0x02,
  MED_FWD: 0x0b,
  MED_BACK: 0x0c,
} as const;

export const ORIGIN_BITS = {
  TRAVEL: 1 << 0,
  LIFT: 1 << 1,
  CHUCK: 1 << 2,
} as const;

const MANUAL_DATA_SIZE = 18;

/** 0x80 수동조그 data[] — [0]flag1 [1]flag2 [2]주행 [3]승강 [4]Chuck [5]Reserved [6]위치이동 */
export const MANUAL_JOG_ACTION_OFFSET = {
  TRAVEL: 2,
  LIFT: 3,
  CHUCK: 4,
  POSITION_MOVE: 6,
} as const;

function writeUInt16LE(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff];
}

let sequenceCounter = 0;

function nextSequenceByte(): number {
  sequenceCounter = (sequenceCounter + 1) & 0xff;
  return sequenceCounter === 0 ? 1 : sequenceCounter;
}

function buildRequestBody(options: {
  dstIndex: number;
  dstType?: number;
  command2: number;
  data: number[];
  sequence?: number;
  bypassHigh?: number;
  bypassLow?: number;
}): Uint8Array {
  const data = options.data ?? [];
  const header = [
    SRC_DEVICE_TYPE,
    SRC_DEVICE_INDEX,
    options.dstType ?? EMS_DEVICE_TYPE,
    options.dstIndex & 0xff,
    (options.sequence ?? nextSequenceByte()) & 0xff,
    (options.bypassHigh ?? 0) & 0xff,
    (options.bypassLow ?? 0) & 0xff,
    0x00,
    ...writeUInt16LE(lengthFieldFromDataBytes(data.length)),
    options.command2 & 0xff,
    ...data,
  ];
  return Uint8Array.from(appendCrcToVexiFrame([...PREAMBLE, ...header]));
}

export function buildModeChangePacket(
  dstIndex: number,
  mode: (typeof EMS_MODE_VALUE)[keyof typeof EMS_MODE_VALUE],
  forceMode = false,
  sequence?: number,
  dstType?: number,
): Uint8Array {
  return buildRequestBody({
    dstIndex,
    dstType,
    command2: EMS_CMD2.MODE_CHANGE,
    data: [mode & 0xff, forceMode ? 0x01 : 0x00],
    sequence,
  });
}

export function buildStartPacket(
  dstIndex: number,
  startOn: boolean,
  sequence?: number,
  dstType?: number,
): Uint8Array {
  return buildRequestBody({
    dstIndex,
    dstType,
    command2: EMS_CMD2.START,
    data: [startOn ? 0x01 : 0x00],
    sequence,
  });
}

export function buildAlarmResetPacket(dstIndex: number, sequence?: number, dstType?: number): Uint8Array {
  return buildRequestBody({
    dstIndex,
    dstType,
    command2: EMS_CMD2.ALARM_RESET,
    data: [],
    sequence,
  });
}

export function buildEmergencyStopPacket(dstIndex: number, sequence?: number, dstType?: number): Uint8Array {
  return buildRequestBody({
    dstIndex,
    dstType,
    command2: EMS_CMD2.EMERGENCY_STOP,
    data: [],
    sequence,
  });
}

export function buildOriginSetPacket(
  dstIndex: number,
  originBits: number,
  sequence?: number,
  dstType?: number,
): Uint8Array {
  return buildRequestBody({
    dstIndex,
    dstType,
    command2: EMS_CMD2.ORIGIN_SET,
    data: [originBits & 0xff],
    sequence,
  });
}

export function buildManualJogPacket(
  dstIndex: number,
  flag1: number,
  action: number,
  flag2 = 0,
  options?: { actionOffset?: number; sequence?: number; dstType?: number },
): Uint8Array {
  const data = new Array<number>(MANUAL_DATA_SIZE).fill(0);
  const actionOffset = options?.actionOffset ?? MANUAL_JOG_ACTION_OFFSET.TRAVEL;
  data[0] = flag1 & 0xff;
  data[1] = flag2 & 0xff;
  data[actionOffset] = action & 0xff;
  return buildRequestBody({
    dstIndex,
    dstType: options?.dstType,
    command2: EMS_CMD2.MANUAL_JOG,
    data,
    sequence: options?.sequence,
  });
}

function buildChuckJogPacket(dstIndex: number, action: number, sequence?: number, dstType?: number): Uint8Array {
  return buildManualJogPacket(dstIndex, MANUAL_FLAG1.FORK1, action, 0, {
    actionOffset: MANUAL_JOG_ACTION_OFFSET.CHUCK,
    sequence,
    dstType,
  });
}

function buildRtvFeeding1JogPacket(
  dstIndex: number,
  action: number,
  sequence?: number,
  dstType?: number,
): Uint8Array {
  return buildManualJogPacket(dstIndex, MANUAL_FLAG1.FORK1, action, 0, {
    actionOffset: RTV_MANUAL_JOG_ACTION_OFFSET.FEEDING1,
    sequence,
    dstType,
  });
}

function buildRtvFeeding1JogFromChuckCommand(
  dstIndex: number,
  command: RtvFeeding1ChuckCommand,
  sequence?: number,
  dstType?: number,
): Uint8Array {
  return buildRtvFeeding1JogPacket(
    dstIndex,
    rtvFeeding1ActionForChuckCommand(command),
    sequence,
    dstType,
  );
}

function buildPositionMovePacket(dstIndex: number, action: number, dstType?: number): Uint8Array {
  return buildManualJogPacket(dstIndex, MANUAL_FLAG1.POSITION_MOVE, action, 0, {
    actionOffset: MANUAL_JOG_ACTION_OFFSET.POSITION_MOVE,
    dstType,
  });
}

/** D-Pad/Chuck 조그 해제 — flag1·flag2 유지, 해당 축 action만 0 */
function manualJogMetaForCommand(
  command: EmsControlCommand,
): { flag1: number; flag2: number; actionOffset: number } | null {
  switch (command) {
    case 'travelFwdLow':
    case 'travelBackLow':
    case 'travelFwdMed':
    case 'travelBackMed':
      return {
        flag1: MANUAL_FLAG1.TRAVEL,
        flag2: 0,
        actionOffset: MANUAL_JOG_ACTION_OFFSET.TRAVEL,
      };
    case 'liftUpLow':
    case 'liftDnLow':
    case 'liftUpMed':
    case 'liftDnMed':
      return {
        flag1: MANUAL_FLAG1.LIFT,
        flag2: 0,
        actionOffset: MANUAL_JOG_ACTION_OFFSET.LIFT,
      };
    case 'chuckCatchLow':
    case 'chuckUncatchLow':
    case 'chuckCatchMed':
    case 'chuckUncatchMed':
      return {
        flag1: MANUAL_FLAG1.FORK1,
        flag2: 0,
        actionOffset: MANUAL_JOG_ACTION_OFFSET.CHUCK,
      };
    default:
      return null;
  }
}

export function buildManualJogReleasePacket(
  command: EmsControlCommand,
  dstIndex = 1,
  dstType?: number,
): Uint8Array | null {
  const meta = manualJogMetaForCommand(command);
  if (!meta) {
    return null;
  }
  return buildManualJogPacket(dstIndex, meta.flag1, 0, meta.flag2, {
    actionOffset: meta.actionOffset,
    dstType,
  });
}

export type EmsControlCommand =
  | 'alarmReset'
  | 'manualMode'
  | 'forceMode'
  | 'forceModeOff'
  | 'autoMode'
  | 'setupMode'
  | 'emergencyStop'
  | 'cycleStop'
  | 'startOn'
  | 'startOff'
  | 'manualJogStop'
  | 'cageHome'
  | 'travelFwdLow'
  | 'travelBackLow'
  | 'travelFwdMed'
  | 'travelBackMed'
  | 'liftUpLow'
  | 'liftDnLow'
  | 'liftUpMed'
  | 'liftDnMed'
  | 'cagePos1'
  | 'cagePos2'
  | 'cagePos3'
  | 'cagePos4'
  | 'cagePos5'
  | 'cagePos6'
  | 'chuckCatchLow'
  | 'chuckUncatchLow'
  | 'chuckCatchMed'
  | 'chuckUncatchMed'
  | 'liftOriginSet'
  | 'chuckOriginSet'
  | 'travelOriginSet';

export type EmsControlBuildOptions = {
  /** setupMode: 강제모드 상태에서 누르면 셋업모드2 (mode=Setup, force=1) */
  preserveForceMode?: boolean;
  /** Dst Type — EMS 0x50, RTV 0x40, SRM 0x60 */
  dstType?: number;
};

export function buildEmsControlPacket(
  command: EmsControlCommand,
  dstIndex = 1,
  options?: EmsControlBuildOptions,
): Uint8Array {
  const dstType = options?.dstType;
  switch (command) {
    case 'manualMode':
      return buildModeChangePacket(dstIndex, EMS_MODE_VALUE.MANUAL, false, undefined, dstType);
    case 'forceMode':
      return buildModeChangePacket(dstIndex, EMS_MODE_VALUE.MANUAL, true, undefined, dstType);
    case 'forceModeOff':
      return buildModeChangePacket(dstIndex, EMS_MODE_VALUE.MANUAL, false, undefined, dstType);
    case 'setupMode':
      return buildModeChangePacket(
        dstIndex,
        EMS_MODE_VALUE.SETUP,
        options?.preserveForceMode ?? false,
        undefined,
        dstType,
      );
    case 'autoMode':
      return buildModeChangePacket(dstIndex, EMS_MODE_VALUE.AUTO, false, undefined, dstType);
    case 'startOn':
      return buildStartPacket(dstIndex, true, undefined, dstType);
    case 'startOff':
      return buildStartPacket(dstIndex, false, undefined, dstType);
    case 'alarmReset':
      return buildAlarmResetPacket(dstIndex, undefined, dstType);
    case 'emergencyStop':
    case 'cycleStop':
      return buildEmergencyStopPacket(dstIndex, undefined, dstType);
    case 'liftOriginSet':
      return buildOriginSetPacket(dstIndex, ORIGIN_BITS.LIFT, undefined, dstType);
    case 'chuckOriginSet':
      return buildOriginSetPacket(dstIndex, ORIGIN_BITS.CHUCK, undefined, dstType);
    case 'travelOriginSet':
      return buildOriginSetPacket(dstIndex, ORIGIN_BITS.TRAVEL, undefined, dstType);
    case 'travelFwdLow':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.TRAVEL, MANUAL_ACTION.LOW_FWD, 0, { dstType });
    case 'travelBackLow':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.TRAVEL, MANUAL_ACTION.LOW_BACK, 0, { dstType });
    case 'travelFwdMed':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.TRAVEL, MANUAL_ACTION.MED_FWD, 0, { dstType });
    case 'travelBackMed':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.TRAVEL, MANUAL_ACTION.MED_BACK, 0, { dstType });
    case 'liftUpLow':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.LIFT, MANUAL_ACTION.LOW_FWD, 0, {
        actionOffset: MANUAL_JOG_ACTION_OFFSET.LIFT,
        dstType,
      });
    case 'liftDnLow':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.LIFT, MANUAL_ACTION.LOW_BACK, 0, {
        actionOffset: MANUAL_JOG_ACTION_OFFSET.LIFT,
        dstType,
      });
    case 'liftUpMed':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.LIFT, MANUAL_ACTION.MED_FWD, 0, {
        actionOffset: MANUAL_JOG_ACTION_OFFSET.LIFT,
        dstType,
      });
    case 'liftDnMed':
      return buildManualJogPacket(dstIndex, MANUAL_FLAG1.LIFT, MANUAL_ACTION.MED_BACK, 0, {
        actionOffset: MANUAL_JOG_ACTION_OFFSET.LIFT,
        dstType,
      });
    case 'manualJogStop':
      return buildManualJogPacket(dstIndex, 0, 0, 0, { dstType });
    case 'cageHome':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.HOME, dstType);
    case 'cagePos1':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_1, dstType);
    case 'cagePos2':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_2, dstType);
    case 'cagePos3':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_3, dstType);
    case 'cagePos4':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_4, dstType);
    case 'cagePos5':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_5, dstType);
    case 'cagePos6':
      return buildPositionMovePacket(dstIndex, POSITION_MOVE_ACTION.POSITION_6, dstType);
    case 'chuckCatchLow':
      return isRtvDstType(dstType)
        ? buildRtvFeeding1JogFromChuckCommand(dstIndex, 'chuckCatchLow', undefined, dstType)
        : buildChuckJogPacket(dstIndex, CHUCK_MANUAL_ACTION.CATCH_LOW, undefined, dstType);
    case 'chuckUncatchLow':
      return isRtvDstType(dstType)
        ? buildRtvFeeding1JogFromChuckCommand(dstIndex, 'chuckUncatchLow', undefined, dstType)
        : buildChuckJogPacket(dstIndex, CHUCK_MANUAL_ACTION.UNCATCH_LOW, undefined, dstType);
    case 'chuckCatchMed':
      return isRtvDstType(dstType)
        ? buildRtvFeeding1JogFromChuckCommand(dstIndex, 'chuckCatchMed', undefined, dstType)
        : buildChuckJogPacket(dstIndex, CHUCK_MANUAL_ACTION.CATCH_MED, undefined, dstType);
    case 'chuckUncatchMed':
      return isRtvDstType(dstType)
        ? buildRtvFeeding1JogFromChuckCommand(dstIndex, 'chuckUncatchMed', undefined, dstType)
        : buildChuckJogPacket(dstIndex, CHUCK_MANUAL_ACTION.UNCATCH_MED, undefined, dstType);
    default:
      return buildManualJogPacket(dstIndex, 0, 0, 0, { dstType });
  }
}

export function toControlHex(packet: Uint8Array): string {
  return Array.from(packet)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

/** 예제 전문과 CRC·필드 일치 검증용 */
export function assertMatchesExample(
  built: Uint8Array,
  exampleHex: string,
  sequenceIndex = 8,
): boolean {
  const example = exampleHex
    .trim()
    .split(/\s+/)
    .map((x) => parseInt(x, 16));
  if (!verifyCrc(example)) return false;
  if (built.length !== example.length) return false;
  for (let i = 0; i < built.length; i += 1) {
    if (i === sequenceIndex) continue;
    if (built[i] !== example[i]) return false;
  }
  return true;
}
