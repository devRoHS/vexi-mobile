import {
  EMS_DEVICE_TYPE,
  RTV_DEVICE_TYPE,
  SRM_DEVICE_TYPE,
} from './constants';
import type { DeviceType } from '../types/device';

export { EMS_DEVICE_TYPE, RTV_DEVICE_TYPE, SRM_DEVICE_TYPE };

/** VEXI → 설비 패킷 Dst Type (Rev.92) */
export function equipmentDeviceTypeFor(type: DeviceType): number {
  switch (type) {
    case 'RTV':
      return RTV_DEVICE_TYPE;
    case 'SRM':
      return SRM_DEVICE_TYPE;
    case 'EMS':
    default:
      return EMS_DEVICE_TYPE;
  }
}

export interface EquipmentPacketRoute {
  dstIndex: number;
  dstType: number;
}

export function equipmentPacketRoute(type: DeviceType, dstIndex: number): EquipmentPacketRoute {
  return {
    dstIndex,
    dstType: equipmentDeviceTypeFor(type),
  };
}
