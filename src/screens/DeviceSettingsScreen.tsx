import { EmsDeviceSettingsScreen } from './ems/EmsDeviceSettingsScreen';
import { RtvDeviceSettingsScreen } from './rtv/RtvDeviceSettingsScreen';
import { useDeviceStore } from '../stores/deviceStore';
import { resolveActiveDeviceType } from '../utils/resolveActiveDeviceType';

export function DeviceSettingsScreen() {
  const activeType = useDeviceStore((s) =>
    resolveActiveDeviceType(s.activeDeviceId, s.devices, s.draftType),
  );

  if (activeType === 'RTV') {
    return <RtvDeviceSettingsScreen />;
  }

  return <EmsDeviceSettingsScreen />;
}
