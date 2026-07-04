export const PREAMBLE = [0x16, 0x16, 0x16, 0x16] as const;
export const PREAMBLE_SIZE = PREAMBLE.length;
/** Src(2)+Dst(2)+Seq(1)+Bypass(2)+Command1(1)+Length(2)+Command2(1) */
export const FRAME_HEADER_SIZE = 11;
/** 응답: 기본헤더11 + Reserved2 + Protocol1 + Firmware4 + SystemTime4 */
export const EMS_RESPONSE_HEADER_SIZE = 22;
export const FRAME_TAIL = 0xf5;
export const FRAME_MARKER_BYTE = 0x6a;

export const SRC_DEVICE_TYPE = 0x02;
export const SRC_DEVICE_INDEX = 0x00;
/** Dst Type — 설비 종류 */
export const RTV_DEVICE_TYPE = 0x40;
export const EMS_DEVICE_TYPE = 0x50;
export const SRM_DEVICE_TYPE = 0x60;

export const STATUS_PAYLOAD_SIZE = 32;

export const COMMAND_INDEX = {
  STATUS_QUERY: 0x0030,
  /** Rev.92 반송지령 — Command1=0x00, Command2=0x41 */
  JOB_WRITE: 0x0041,
  /** Rev.92 작업삭제 — Command2=0x53 */
  JOB_DELETE: 0x0053,
  /** Rev.92 Loader 강제완료 — Command2=0x63 */
  FORCE_COMPLETE: 0x0063,
  ORIGIN_SET: 0x0044,
  START: 0x0050,
  ALARM_RESET: 0x0052,
  EMERGENCY_STOP: 0x0055,
  MODE_CHANGE: 0x0058,
  MANUAL_CONTROL: 0x0080,
} as const;

export const PACKET_TYPE_MASK = 0x80;

/** 상태 조회 기본 Length 필드 — 실제 데이터는 lengthField - 1 바이트 */
export const STATUS_REQUEST_LENGTH_FIELD = 0x0020;
export const STATUS_REQUEST_DATA_PREFIX_SIZE = 5;

export const DEFAULT_UDP_PORT = 9000;
export const UDP_PORT_EMS = 9000;
export const UDP_PORT_RTV = 9000;
export const UDP_PORT_SRM = 11000;
export const POLL_INTERVAL_MS = 500;
export const SOCKET_TIMEOUT_MS = 3000;
export const SIMULATOR_HOST = '127.0.0.1';

/** Metro 로그에서 현재 프로토콜 번들 확인용 */
export const PROTOCOL_BUILD_TAG = 'vexi-equipment-dst-v1';

/** 헤더 Length(2) = 데이터 바이트 수 + 1 */
export function dataBytesFromLengthField(lengthField: number): number {
  return Math.max(0, lengthField - 1);
}

export function lengthFieldFromDataBytes(dataLength: number): number {
  return dataLength + 1;
}

export function frameSizeFromDataBytes(dataLength: number): number {
  return PREAMBLE_SIZE + FRAME_HEADER_SIZE + dataLength + 3;
}
