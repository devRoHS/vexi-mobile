/** 케이지 상태 — ON / 감지(미감지 제외) 활성 표시 */
export function isCageSensorActive(value: string): boolean {
  const trimmed = value.trim();
  return trimmed === 'ON' || trimmed === '감지';
}

export function isCageWarningSensor(label: string): boolean {
  return /이탈|Alarm/i.test(label);
}
