import type { EmsJobCommand } from './emsJob';

/** Rev.92 작업삭제 — Command2=0x53 */
export const EMS_JOB_DELETE_CODE = 0x01;

/** Rev.92 Loader 강제완료 — Command2=0x63 */
export const EMS_LOADER_INDEX = {
  LOADER1: 0,
  LOADER2: 1,
} as const;

export function isEmsMaintenanceJobCommand(command: EmsJobCommand): boolean {
  return (
    command.type === 'deleteAll' ||
    command.type === 'forceCompleteLoader1' ||
    command.type === 'forceCompleteLoader2'
  );
}

export function buildEmsMaintenanceJobData(command: EmsJobCommand): number[] {
  switch (command.type) {
    case 'deleteAll':
      return [EMS_JOB_DELETE_CODE];
    case 'forceCompleteLoader1':
      return [EMS_LOADER_INDEX.LOADER1];
    case 'forceCompleteLoader2':
      return [EMS_LOADER_INDEX.LOADER2];
    default:
      throw new Error(`Unsupported maintenance job command: ${(command as EmsJobCommand).type}`);
  }
}

export function maintenanceCommandIndex(command: EmsJobCommand): number {
  switch (command.type) {
    case 'deleteAll':
      return 0x0053;
    case 'forceCompleteLoader1':
    case 'forceCompleteLoader2':
      return 0x0063;
    default:
      throw new Error(`Unsupported maintenance job command: ${(command as EmsJobCommand).type}`);
  }
}

export function describeEmsMaintenanceCommand(command: EmsJobCommand): string {
  switch (command.type) {
    case 'deleteAll':
      return 'jobDelete';
    case 'forceCompleteLoader1':
      return 'forceComplete Loader1';
    case 'forceCompleteLoader2':
      return 'forceComplete Loader2';
    default:
      return 'maintenance';
  }
}
