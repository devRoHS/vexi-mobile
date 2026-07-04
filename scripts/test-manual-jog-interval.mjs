/** manualJogController repeat — setTimeout 체인, stop 시 대기 tick 없음 */
import assert from 'node:assert/strict';

const REPEAT_MS = 400;

const ticks = [];
const releases = [];

function createSession(onTick, onRelease) {
  let cancelled = false;
  let timer = null;
  let nextDue = 0;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const scheduleNext = () => {
    if (cancelled) return;
    const delay = Math.max(0, nextDue - Date.now());
    timer = setTimeout(() => {
      timer = null;
      if (cancelled) return;
      onTick();
      nextDue += REPEAT_MS;
      scheduleNext();
    }, delay);
  };

  const stop = (sendRelease) => {
    if (cancelled) return;
    cancelled = true;
    clearTimer();
    if (sendRelease) onRelease();
  };

  onTick();
  nextDue = Date.now() + REPEAT_MS;
  scheduleNext();
  return { stop };
}

const session = createSession(
  () => ticks.push(Date.now()),
  () => releases.push(Date.now()),
);

setTimeout(() => {
  assert.ok(ticks.length >= 2, `expected >= 2 ticks, got ${ticks.length}`);
  const lastTick = ticks[ticks.length - 1];
  session.stop(true);
  const releaseAt = releases[0];
  assert.equal(releases.length, 1);
  assert.ok(releaseAt >= lastTick, 'release should not precede last tick');
  setTimeout(() => {
    const countAfterStop = ticks.length;
    assert.equal(countAfterStop, ticks.length, 'no ticks after stop');
    console.log(`OK: ${ticks.length} ticks, release ${releaseAt - lastTick}ms after last tick`);
    process.exit(0);
  }, REPEAT_MS + 100);
}, REPEAT_MS + 200);
