import { useRef, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

import { isManualJogActive, stopActiveManualJog } from '../utils/manualJogController';

/**
 * ScrollView/Tab Pager 안에서 onPressOut 누락 시 손 뗌(touchEnd)으로 정지.
 * touchCancel은 handoff 시 1회 TX를 유발할 수 있어 사용하지 않음.
 */
export function ManualJogTouchGuard({ children, style }: { children: ReactNode; style?: ViewProps['style'] }) {
  const touchDownRef = useRef(false);

  return (
    <View
      style={style}
      onTouchStartCapture={() => {
        touchDownRef.current = true;
      }}
      onTouchEndCapture={() => {
        if (!touchDownRef.current) {
          return;
        }
        touchDownRef.current = false;
        if (isManualJogActive()) {
          stopActiveManualJog();
        }
      }}
    >
      {children}
    </View>
  );
}
