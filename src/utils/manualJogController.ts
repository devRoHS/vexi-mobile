import { AppState } from 'react-native';

/** 수동조그(0x80) — 누르는 동안 반복 송신 간격 (setInterval 대신 드리프트 보정 setTimeout) */
export const MANUAL_JOG_REPEAT_MS = 400;

type StopFn = () => void;

export type ManualJogRepeatSession = {
  stop: (sendRelease: boolean) => void;
};

/** 누르는 동안 조그 TX — 한 번에 하나만 예약, 손 뗄 때 대기 tick 없음 */
export function createManualJogRepeatSession(
  onTick: () => void,
  onRelease: () => void,
): ManualJogRepeatSession {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let nextDue = 0;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const scheduleNext = () => {
    if (cancelled) {
      return;
    }
    const delay = Math.max(0, nextDue - Date.now());
    timer = setTimeout(() => {
      timer = null;
      if (cancelled) {
        return;
      }
      onTick();
      nextDue += MANUAL_JOG_REPEAT_MS;
      scheduleNext();
    }, delay);
  };

  const stop = (sendRelease: boolean) => {
    if (cancelled) {
      return;
    }
    cancelled = true;
    clearTimer();
    if (sendRelease) {
      onRelease();
    }
  };

  onTick();
  nextDue = Date.now() + MANUAL_JOG_REPEAT_MS;
  scheduleNext();

  return { stop };
}

/** 전문가 D-Pad — 버튼별 repeat 세션 */
let activeStop: StopFn | null = null;

/** 리모콘 — 전역 repeat 세션 */
type ManualJogSession = {
  ownerId: symbol;
  repeat: ManualJogRepeatSession;
};

let session: ManualJogSession | null = null;
let appStateHooked = false;
const activeListeners = new Set<() => void>();

function notifyActiveListeners(): void {
  activeListeners.forEach((listener) => listener());
}

export function subscribeManualJogActive(listener: () => void): () => void {
  activeListeners.add(listener);
  return () => {
    activeListeners.delete(listener);
  };
}

function ensureAppStateHook(): void {
  if (appStateHooked) {
    return;
  }
  appStateHooked = true;
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') {
      stopActiveManualJog();
    }
  });
}

export function isManualJogActive(): boolean {
  return activeStop !== null || session !== null;
}

export function claimManualJog(stop: StopFn): void {
  activeStop?.();
  activeStop = stop;
}

export function releaseManualJog(stop: StopFn): void {
  if (activeStop === stop) {
    activeStop = null;
  }
}

function stopSession(sendRelease: boolean, ownerId?: symbol): void {
  if (!session) {
    return;
  }
  if (ownerId !== undefined && session.ownerId !== ownerId) {
    return;
  }

  const current = session;
  session = null;
  notifyActiveListeners();
  current.repeat.stop(sendRelease);
}

/** 손 뗌 / 화면 이탈 — 모든 조그 즉시 중단 */
export function stopActiveManualJog(): void {
  activeStop?.();
  activeStop = null;
  stopSession(true);
  notifyActiveListeners();
}

export function endManualJogSession(sendRelease: boolean, ownerId?: symbol): void {
  stopSession(sendRelease, ownerId);
}

export function beginManualJogSession(
  ownerId: symbol,
  onTick: () => void,
  onRelease: () => void,
): void {
  ensureAppStateHook();
  activeStop?.();
  activeStop = null;
  stopSession(true);

  session = {
    ownerId,
    repeat: createManualJogRepeatSession(onTick, onRelease),
  };
  setTimeout(() => notifyActiveListeners(), MANUAL_JOG_REPEAT_MS);
}
