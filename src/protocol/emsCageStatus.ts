/** Rev.92 0x0030 — 케이지 동작상태 (바디 오프셋 130) */
export function describeCageOperation(code: number): string {
  const labels: Record<number, string> = {
    0: '정지',
    1: 'Jog+ Low',
    2: 'Jog+ High',
    3: 'Jog- Low',
    4: 'Jog- High',
    5: 'Preset',
    6: 'Move Home',
    7: 'Move Position1',
    8: 'Move Position2',
    9: 'Move Position3',
    10: 'Move Position4',
  };
  return labels[code] ?? String(code);
}

export function resolveCageMotionSummary(operationCode: number): string {
  return operationCode === 0 ? '정지' : '동작중';
}

export function describeBeadDetect(detected: boolean): string {
  return detected ? 'ON' : 'OFF';
}
