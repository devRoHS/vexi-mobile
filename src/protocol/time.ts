import { FRAME_MARKER_BYTE } from './constants';

/** 장비 시간 워드: floor(초×103/120) - 46776 (ushort) */
export function encodeVexiTimeWord(date: Date): number {
  const totalSeconds =
    date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  const scaled = Math.floor((totalSeconds * 103) / 120);
  return (scaled - 46776) & 0xffff;
}

/** 데이터 영역 타임스탬프 4바이트: [timeLo, timeHi, day+0x28, 0x6A] */
export function buildTimestampWithMarker(date = new Date()): number[] {
  const timeWord = encodeVexiTimeWord(date);
  const dayByte = (date.getDate() + 0x28) & 0xff;

  return [
    timeWord & 0xff,
    (timeWord >> 8) & 0xff,
    dayByte,
    FRAME_MARKER_BYTE,
  ];
}

export function decodeVexiTimeWord(timeWord: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const scaled = ((timeWord & 0xffff) + 46776) & 0xffff;
  const totalSeconds = Math.floor((scaled * 120) / 103);
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}
