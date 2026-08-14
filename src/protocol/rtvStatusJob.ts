import type { EmsCargoJobStatus, EmsMoveJobStatus } from './emsJob';
import { parseEmsJobsFromStatusBody } from './emsStatusResponse';

/** Rev.92 RTV 0x0030 — EMS와 동일 작업 블록 (절대 161 Loader1, 186 Loader2) */
export { EMS_STATUS_JOB_ABSOLUTE, EMS_STATUS_LOADER1_OFFSET, EMS_STATUS_LOADER2_OFFSET } from './emsStatusJob';

export function parseRtvJobsFromStatusBody(bytes: number[]): {
  transfer: EmsCargoJobStatus;
  move: EmsMoveJobStatus;
} {
  const jobs = parseEmsJobsFromStatusBody(bytes);
  return {
    transfer: jobs.cargo,
    move: jobs.move,
  };
}
