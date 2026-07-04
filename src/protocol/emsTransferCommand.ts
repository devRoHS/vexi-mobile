import type { EmsJobCommand, EmsTransferOptions } from './emsJob';

/** Rev.92 EMS 반송지령(0x0040) — Command2=0x41, 데이터 23바이트 */
export const EMS_TRANSFER_JOB_DATA_SIZE = 23;

export const EMS_JOB_CODE = {
  MOVE: 0x01,
  LOADING: 0x02,
  UNLOADING: 0x03,
  HOME: 0x04,
  STATION_TRANSFER: 0x15,
  DEST_CHANGE: 0x17,
} as const;

/** 반송운전옵션 Bit0=공입고/공출고, Bit1=인터록 I/F, Bit2=홈이동 */
export const TRANSFER_OPTION_BITS = {
  ALLOW_EMPTY: 1 << 0,
  IGNORE_INTERLOCK: 1 << 1,
  RETURN_HOME: 1 << 2,
} as const;

const JOB_NUMBER_BASE = 0x0001_0000;
let jobNumberCounter = 0x1f;

export function resetEmsJobNumberCounter(next = 0x1f): void {
  jobNumberCounter = next;
}

export function nextEmsJobNumber(): number {
  jobNumberCounter = (jobNumberCounter + 1) & 0xff;
  if (jobNumberCounter === 0) {
    jobNumberCounter = 1;
  }
  return JOB_NUMBER_BASE | jobNumberCounter;
}

function writeUInt16LE(buffer: number[], offset: number, value: number): void {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >> 8) & 0xff;
}

function writeUInt32LE(buffer: number[], offset: number, value: number): void {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >> 8) & 0xff;
  buffer[offset + 2] = (value >> 16) & 0xff;
  buffer[offset + 3] = (value >> 24) & 0xff;
}

export function encodeTransferOptions(options?: EmsTransferOptions): number {
  if (!options) {
    return 0;
  }
  let value = 0;
  if (options.allowEmptyInOut) {
    value |= TRANSFER_OPTION_BITS.ALLOW_EMPTY;
  }
  if (options.ignorePlcInterface) {
    value |= TRANSFER_OPTION_BITS.IGNORE_INTERLOCK;
  }
  if (options.returnHomeStation && options.returnHomeStation > 0) {
    value |= TRANSFER_OPTION_BITS.RETURN_HOME;
  }
  return value & 0xff;
}

function resolveJobNumber(explicit?: number): number {
  return explicit ?? nextEmsJobNumber();
}

export function buildEmsTransferJobData(command: EmsJobCommand): number[] {
  const data = new Array<number>(EMS_TRANSFER_JOB_DATA_SIZE).fill(0);

  switch (command.type) {
    case 'move': {
      const params = command.params;
      data[0] = EMS_JOB_CODE.MOVE;
      data[1] = encodeTransferOptions(params);
      writeUInt32LE(data, 6, resolveJobNumber(params?.jobNumber));
      writeUInt32LE(data, 10, 0);
      writeUInt32LE(data, 14, command.destination);
      data[18] = params?.chuckingWidthCode ?? 0;
      writeUInt16LE(data, 19, params?.loadingHeightCm ?? 0);
      writeUInt16LE(data, 21, params?.unloadingHeightCm ?? 0);
      break;
    }
    case 'loading': {
      const params = command.params;
      data[0] = EMS_JOB_CODE.LOADING;
      data[1] = encodeTransferOptions(params);
      writeUInt32LE(data, 6, resolveJobNumber(params?.jobNumber));
      writeUInt32LE(data, 10, 0);
      writeUInt32LE(data, 14, command.station);
      data[18] = command.chuckingWidthCode ?? params?.chuckingWidthCode ?? 0;
      writeUInt16LE(data, 19, command.loadingHeightCm);
      writeUInt16LE(data, 21, params?.unloadingHeightCm ?? 0);
      break;
    }
    case 'unloading': {
      const params = command.params;
      data[0] = EMS_JOB_CODE.UNLOADING;
      data[1] = encodeTransferOptions(params);
      writeUInt32LE(data, 6, resolveJobNumber(params?.jobNumber));
      writeUInt32LE(data, 10, 0);
      writeUInt32LE(data, 14, command.station);
      data[18] = params?.chuckingWidthCode ?? 0;
      writeUInt16LE(data, 19, params?.loadingHeightCm ?? 0);
      writeUInt16LE(data, 21, command.unloadingHeightCm);
      break;
    }
    case 'transfer': {
      const params = command.params;
      data[0] = EMS_JOB_CODE.STATION_TRANSFER;
      data[1] = encodeTransferOptions(params);
      writeUInt32LE(data, 6, resolveJobNumber(params?.jobNumber));
      writeUInt32LE(data, 10, command.loadStation);
      writeUInt32LE(data, 14, command.unloadStation);
      data[18] = command.chuckingWidthCode ?? 0;
      writeUInt16LE(data, 19, command.loadingHeightCm);
      writeUInt16LE(data, 21, command.unloadingHeightCm);
      break;
    }
    case 'destChange': {
      const params = command.params;
      data[0] = EMS_JOB_CODE.DEST_CHANGE;
      data[1] = encodeTransferOptions(params);
      writeUInt32LE(data, 6, resolveJobNumber(params?.jobNumber));
      writeUInt32LE(data, 10, command.loadStation);
      writeUInt32LE(data, 14, command.unloadStation);
      data[18] = command.chuckingWidthCode ?? 0;
      writeUInt16LE(data, 19, command.loadingHeightCm);
      writeUInt16LE(data, 21, command.unloadingHeightCm);
      break;
    }
    default:
      throw new Error(`Unsupported transfer job command: ${(command as EmsJobCommand).type}`);
  }

  return data;
}

export function describeEmsJobCommand(command: EmsJobCommand): string {
  switch (command.type) {
    case 'move':
      return `move→ST${command.destination}`;
    case 'loading':
      return `loading@ST${command.station}`;
    case 'unloading':
      return `unloading@ST${command.station}`;
    case 'transfer':
      return `transfer ST${command.loadStation}→ST${command.unloadStation}`;
    case 'destChange':
      return `destChange ST${command.loadStation}→ST${command.unloadStation}`;
    case 'deleteAll':
      return 'jobDelete';
    case 'forceCompleteLoader1':
      return 'forceComplete Loader1';
    case 'forceCompleteLoader2':
      return 'forceComplete Loader2';
    default:
      return 'job';
  }
}
