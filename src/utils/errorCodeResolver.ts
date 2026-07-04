import {
  ERROR_CODE_CATALOGS,
  type ErrorCatalogKey,
  type ErrorCodeCatalogEntry,
} from '../data/errorCodeCatalog.generated';
import type { DeviceType } from '../types/device';

export interface ParsedErrorCode {
  major: number;
  minor: number;
  detail: number;
  /** 대분류-중분류 — 카탈로그 조회 키 */
  lookupKey: string;
  /** 화면 표시용 전체 코드 (예: 11-18-1) */
  display: string;
}

export function parseErrorCodeDisplay(display: string): ParsedErrorCode | null {
  if (!display || display === '-') {
    return null;
  }

  const parts = display.split('-').map((part) => Number(part.trim()));
  if (parts.length < 2 || parts.some((value) => !Number.isFinite(value))) {
    return null;
  }

  const [major, minor, detail = 0] = parts;
  return {
    major,
    minor,
    detail,
    lookupKey: `${major}-${minor}`,
    display,
  };
}

export function resolveErrorCatalogKey(
  deviceType: DeviceType,
  abnormality: 'normal' | 'warning' | 'error' = 'error',
): ErrorCatalogKey {
  if (deviceType === 'SRM' && abnormality === 'warning') {
    return 'SRM_WARNING';
  }
  return deviceType;
}

/** 대분류-중분류로 알람 내용 조회. 소분류는 display에만 사용 */
export function resolveErrorCodeEntry(
  deviceType: DeviceType,
  errorCodeDisplay: string,
  abnormality: 'normal' | 'warning' | 'error' = 'error',
): ErrorCodeCatalogEntry | null {
  const parsed = parseErrorCodeDisplay(errorCodeDisplay);
  if (!parsed) {
    return null;
  }

  const catalog = ERROR_CODE_CATALOGS[resolveErrorCatalogKey(deviceType, abnormality)];
  return catalog[parsed.lookupKey] ?? null;
}
