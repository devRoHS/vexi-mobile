import { colors } from '../theme/colors';

/** 장치 모니터링 — ON / 감지 / 확인 등 활성 값 */
export function isMonitorValueActive(value: string): boolean {
  const trimmed = value.trim();
  return trimmed === 'ON' || trimmed === '감지' || trimmed === '확인';
}

export const monitorValueActiveCellStyle = {
  backgroundColor: '#E6F5E6',
};

export const monitorValueActiveTextStyle = {
  color: colors.greenDark,
  fontWeight: '800' as const,
};
