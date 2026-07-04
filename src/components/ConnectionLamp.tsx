import { StyleSheet, View } from 'react-native';

import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';

type LampTone = 'green' | 'yellow' | 'red';

export function ConnectionLamp() {
  const status = useDeviceStore((s) =>
    s.activeDeviceId ? s.connectionStatus[s.activeDeviceId] ?? 'disconnected' : 'disconnected',
  );
  const commFailure = useDeviceStore((s) => s.commFailure);

  let tone: LampTone = 'red';
  if (status === 'connecting') {
    tone = 'yellow';
  } else if (status === 'connected' && !commFailure) {
    tone = 'green';
  }

  return (
    <View
      style={[
        styles.lamp,
        tone === 'green' ? styles.green : tone === 'yellow' ? styles.yellow : styles.red,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  lamp: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  green: { backgroundColor: colors.green },
  yellow: { backgroundColor: colors.yellow },
  red: { backgroundColor: '#e53935' },
});
