import type { DeviceType } from '../types/device';

export function resolveActiveDeviceType(
  activeDeviceId: string | null,
  devices: { id: string; type: DeviceType }[],
  draftType: DeviceType,
): DeviceType {
  if (!activeDeviceId) {
    return draftType;
  }
  return devices.find((device) => device.id === activeDeviceId)?.type ?? draftType;
}
