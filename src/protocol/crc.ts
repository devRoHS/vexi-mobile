import { FRAME_TAIL, PREAMBLE_SIZE } from './constants';

/** CRC-16 CCITT (poly 0x1021, init 0x0000) */
export function calcCrc16Ccitt(bytes: number[]): number {
  let crc = 0x0000;

  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc & 0xffff;
}

/** SYN(16×4) 제외, 마지막 CRC(2)+ETX(1) 제외한 구간 */
export function getCrcPayload(fullFrame: number[]): number[] {
  return fullFrame.slice(PREAMBLE_SIZE, fullFrame.length - 3);
}

export function appendCrcToVexiFrame(preambleAndBody: number[]): number[] {
  const payload = preambleAndBody.slice(PREAMBLE_SIZE);
  const crc = calcCrc16Ccitt(payload);
  return [...preambleAndBody, (crc >> 8) & 0xff, crc & 0xff, FRAME_TAIL];
}

export function verifyCrc(bytes: number[]): boolean {
  if (bytes.length < PREAMBLE_SIZE + 4) {
    return false;
  }

  const expected = calcCrc16Ccitt(getCrcPayload(bytes));
  const crcIndex = bytes.length - 3;
  const actual = (bytes[crcIndex] << 8) | bytes[crcIndex + 1];
  return expected === actual;
}

export function calcCrc16CcittParts(bytes: number[]): { high: number; low: number; value: number } {
  const value = calcCrc16Ccitt(bytes);
  return {
    high: (value >> 8) & 0xff,
    low: value & 0xff,
    value,
  };
}
