import assert from 'node:assert/strict';

function resolveRemoteJogCommand(axis, slowSpeed) {
  if (slowSpeed) {
    const low = {
      fwd: 'travelFwdLow',
      rev: 'travelBackLow',
      up: 'liftUpLow',
      down: 'liftDnLow',
      catch: 'chuckCatchLow',
      uncatch: 'chuckUncatchLow',
    };
    return low[axis];
  }
  const med = {
    fwd: 'travelFwdMed',
    rev: 'travelBackMed',
    up: 'liftUpMed',
    down: 'liftDnMed',
    catch: 'chuckCatchMed',
    uncatch: 'chuckUncatchMed',
  };
  return med[axis];
}

function resolveRemoteAutoManAction(status) {
  return status?.startStatus === '시작' ? 'manualMode' : 'startOn';
}

assert.equal(resolveRemoteJogCommand('fwd', false), 'travelFwdMed');
assert.equal(resolveRemoteJogCommand('fwd', true), 'travelFwdLow');
assert.equal(resolveRemoteJogCommand('catch', false), 'chuckCatchMed');
assert.equal(resolveRemoteJogCommand('uncatch', true), 'chuckUncatchLow');
assert.equal(resolveRemoteAutoManAction({ startStatus: '시작' }), 'manualMode');
assert.equal(resolveRemoteAutoManAction({ startStatus: '정지' }), 'startOn');

function resolveRemoteSetupAction(status) {
  const setup =
    status?.equipmentState === '셋업모드1' ||
    status?.equipmentState === '셋업모드2' ||
    status?.operationMode === 'Setup';
  const force =
    status?.equipmentState === '강제모드' ||
    status?.equipmentState === '셋업모드2' ||
    status?.operationMode === 'Force';
  if (!setup) return 'setupMode';
  if (setup && force) return 'forceMode';
  return 'manualMode';
}

assert.equal(resolveRemoteSetupAction({ equipmentState: '셋업모드2' }), 'forceMode');
assert.equal(resolveRemoteSetupAction({ equipmentState: '셋업모드1' }), 'manualMode');
assert.equal(resolveRemoteSetupAction({ equipmentState: '강제모드' }), 'setupMode');

console.log('Remote control command tests passed.');
