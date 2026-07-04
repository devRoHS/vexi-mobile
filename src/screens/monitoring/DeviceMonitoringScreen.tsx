import { useDeviceStore } from '../../stores/deviceStore';
import { resolveActiveDeviceType } from '../../utils/resolveActiveDeviceType';
import { EmsMonitoringScreen } from './EmsMonitoringScreen';
import { RtvMonitoringScreen } from './RtvMonitoringScreen';
import { SrmMonitoringScreen } from './SrmMonitoringScreen';

export function DeviceMonitoringScreen() {
  const activeType = useDeviceStore((s) =>
    resolveActiveDeviceType(s.activeDeviceId, s.devices, s.draftType),
  );

  if (activeType === 'EMS') {
    return <EmsMonitoringScreen />;
  }
  if (activeType === 'RTV') {
    return <RtvMonitoringScreen />;
  }
  return <SrmMonitoringScreen />;
}
