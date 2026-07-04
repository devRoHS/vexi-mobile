import type { UdpLogEntry } from '../services/udpService';

/** 앱 로그 / adb logcat 에서 TX·RX 확인 (Metro 터미널 없이도 warn 으로 보임) */
export function logCommToConsole(entry: UdpLogEntry): void {
  const tag = entry.label ? `[VEXI ${entry.direction} ${entry.label}]` : `[VEXI ${entry.direction}]`;
  const meta = `${entry.timestamp} ${entry.deviceId}${entry.delivered === false ? ' (미송신)' : ''}`;
  console.warn(`${tag} ${meta}`);
  console.warn(entry.hex);
}

export function logControlAttempt(command: string, deviceId: string, mode: string): void {
  console.warn(`[VEXI CTRL] ${command} → ${deviceId} (${mode})`);
}

export function warnControlSkipped(command: string, reason: string): void {
  console.warn(`[VEXI CTRL] ${command} skipped — ${reason}`);
}
