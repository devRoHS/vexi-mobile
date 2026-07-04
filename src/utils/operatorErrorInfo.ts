import type { DeviceType } from '../types/device';
import { resolveErrorCodeEntry } from './errorCodeResolver';

export interface OperatorErrorInfo {
  title: string;
  action: string;
}

const DEFAULT_ERROR: OperatorErrorInfo = {
  title: '설비 이상이 감지되었습니다',
  action: 'RESET 버튼으로 알람을 해제한 뒤, 증상이 지속되면 전문가 모드에서 확인하세요.',
};

const UNKNOWN_ERROR: OperatorErrorInfo = {
  title: '에러 코드가 수신되었습니다',
  action: 'RESET으로 알람 해제 후, 전문가 모드에서 상세 내역을 확인하세요.',
};

export function resolveOperatorErrorInfo(
  errorCodeDisplay: string,
  deviceType: DeviceType,
  abnormality: 'normal' | 'warning' | 'error' = 'error',
): OperatorErrorInfo {
  if (!errorCodeDisplay || errorCodeDisplay === '-') {
    return DEFAULT_ERROR;
  }

  const entry = resolveErrorCodeEntry(deviceType, errorCodeDisplay, abnormality);
  if (!entry) {
    return UNKNOWN_ERROR;
  }

  return {
    title: entry.title,
    action: entry.action ?? entry.cause ?? UNKNOWN_ERROR.action,
  };
}
