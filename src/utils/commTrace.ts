import type { UdpLogEntry } from '../services/udpService';

let commLogSeq = 0;

/** FlatList key 충돌 방지 — 동일 ms에 여러 TX/RX가 와도 고유 id */
export function allocateCommLogId(tag: string): string {
  commLogSeq += 1;
  return `${Date.now()}-${commLogSeq}-${tag}`;
}

function nowLabel(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${now.getMilliseconds().toString().padStart(3, '0')}`;
}

/** 상태조회 폴링(0x30) — 제어 TX 추적에서 제외 */
export function isStatusPollHex(hex: string): boolean {
  const parts = hex.trim().split(/\s+/);
  return parts.length >= 15 && parts[11] === '00' && parts[14] === '30';
}

export function createCommLogEntry(options: {
  direction: UdpLogEntry['direction'];
  hex: string;
  deviceId: string;
  label?: string;
  delivered?: boolean;
}): UdpLogEntry {
  return {
    id: allocateCommLogId(options.direction.toLowerCase()),
    direction: options.direction,
    timestamp: nowLabel(),
    hex: options.hex,
    deviceId: options.deviceId,
    label: options.label,
    delivered: options.delivered,
  };
}

export function shouldPinAsLastTx(entry: UdpLogEntry): boolean {
  return entry.direction === 'TX' && (Boolean(entry.label) || !isStatusPollHex(entry.hex));
}
