/** Rev.92 0x0030 — 장비상태1(절대 64) Bit3 ON 시 유효 */

export const EMS_EQUIPMENT_STATUS1_ERROR_BIT = 3;



/**

 * 에러코드 3바이트 — 절대 인덱스 67·68·69 (바디 오프셋 41·42·43)

 * 대분류-중분류-소분류, 각 바이트를 10진수로 표시 (예: 0x0B 0x12 0x01 → 11-18-1)

 */

export const EMS_ERROR_CODE_OFFSETS = {

  /** 절대 67 */

  MAJOR: 41,

  /** 절대 68 */

  MINOR: 42,

  /** 절대 69 */

  DETAIL: 43,

} as const;



export function formatEmsErrorCode(major: number, minor: number, detail: number): string {

  return `${major}-${minor}-${detail}`;

}



export interface ParsedEmsErrorCode {

  major: number;

  minor: number;

  detail: number;

  display: string;

}



export function parseEmsErrorCodeBytes(

  bytes: number[],

  bodyOffset: number,

  hasError: boolean,

): ParsedEmsErrorCode {

  if (!hasError) {

    return { major: 0, minor: 0, detail: 0, display: '-' };

  }



  const read = (offset: number) => bytes[bodyOffset + offset] ?? 0;

  const major = read(EMS_ERROR_CODE_OFFSETS.MAJOR);

  const minor = read(EMS_ERROR_CODE_OFFSETS.MINOR);

  const detail = read(EMS_ERROR_CODE_OFFSETS.DETAIL);



  return {

    major,

    minor,

    detail,

    display: formatEmsErrorCode(major, minor, detail),

  };

}

