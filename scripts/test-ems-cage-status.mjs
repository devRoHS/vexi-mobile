import assert from 'node:assert/strict';

function describeCageOperation(code) {
  const labels = {
    0: '정지',
    1: 'Jog+ Low',
    2: 'Jog+ High',
    3: 'Jog- Low',
    4: 'Jog- High',
    5: 'Preset',
    6: 'Move Home',
    7: 'Move Position1',
    8: 'Move Position2',
    9: 'Move Position3',
    10: 'Move Position4',
  };
  return labels[code] ?? String(code);
}

function resolveCageMotionSummary(operationCode) {
  return operationCode === 0 ? '정지' : '동작중';
}

assert.equal(describeCageOperation(0), '정지');
assert.equal(describeCageOperation(1), 'Jog+ Low');
assert.equal(describeCageOperation(6), 'Move Home');
assert.equal(describeCageOperation(10), 'Move Position4');
assert.equal(resolveCageMotionSummary(0), '정지');
assert.equal(resolveCageMotionSummary(3), '동작중');

console.log('EMS cage status tests passed.');
