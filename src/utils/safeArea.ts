import { Dimensions, Platform } from 'react-native';

const ANDROID_NAV_BAR_FALLBACK = 48;

function getAndroidNavBarHeight(): number {
  const screen = Dimensions.get('screen').height;
  const window = Dimensions.get('window').height;
  const diff = Math.round(screen - window);
  return diff > 0 ? diff : ANDROID_NAV_BAR_FALLBACK;
}

export function resolveBottomInset(insetBottom: number): number {
  if (insetBottom > 0) {
    return insetBottom;
  }
  return Platform.OS === 'android' ? getAndroidNavBarHeight() : 0;
}
