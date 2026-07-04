import { useDeviceStore } from '../stores/deviceStore';
import { EMPTY_EQUIPMENT_STATUS, type EquipmentStatus } from '../types/device';

export function useActiveEquipmentStatus(): EquipmentStatus {
  return useDeviceStore((state) => {
    const deviceId = state.activeDeviceId;
    if (!deviceId) {
      return EMPTY_EQUIPMENT_STATUS;
    }
    return state.equipmentStatus[deviceId] ?? EMPTY_EQUIPMENT_STATUS;
  });
}
