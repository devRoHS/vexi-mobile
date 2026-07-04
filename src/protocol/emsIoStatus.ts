/** Rev.92 0x0030 — DI/DO 절대 인덱스 (패킷 전체 기준, preamble 포함) */
export const EMS_DI_ABSOLUTE_INDEX = 207;
export const EMS_DO_ABSOLUTE_INDEX = 227;
/** 바디 오프셋 (EMS_RESPONSE_BODY_OFFSET=26 기준) */
export const EMS_DI_BODY_OFFSET = EMS_DI_ABSOLUTE_INDEX - 26;
export const EMS_DO_BODY_OFFSET = EMS_DO_ABSOLUTE_INDEX - 26;
export const EMS_IO_BYTE_COUNT = 10;
export const EMS_IO_ACTIVE_BYTE_COUNT = 9;

export function readIoBytes(raw: number[], absoluteIndex: number, count = EMS_IO_BYTE_COUNT): number[] {
  return Array.from({ length: count }, (_, index) => raw[absoluteIndex + index] ?? 0);
}

export function readEmsDiBytes(raw: number[]): number[] {
  return readIoBytes(raw, EMS_DI_ABSOLUTE_INDEX);
}

export function readEmsDoBytes(raw: number[]): number[] {
  return readIoBytes(raw, EMS_DO_ABSOLUTE_INDEX);
}

/** 신호 ID는 1부터 시작 — 바이트1=1~8, 바이트2=9~16 … */
export function isIoSignalOn(bytes: number[], signalId: number): boolean {
  if (signalId < 1) return false;
  const byteIndex = Math.floor((signalId - 1) / 8);
  const bitIndex = (signalId - 1) % 8;
  return ((bytes[byteIndex] ?? 0) & (1 << bitIndex)) !== 0;
}

export function ioSignalLabel(on: boolean): string {
  return on ? 'ON' : 'OFF';
}
