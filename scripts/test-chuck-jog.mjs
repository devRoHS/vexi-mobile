import assert from 'node:assert/strict';

function buildChuckJogData(action) {
  const data = new Array(18).fill(0);
  data[0] = 0x04;
  data[4] = action;
  return data;
}

const catchMed = buildChuckJogData(0x02);
assert.equal(catchMed[0], 0x04, 'flag1 fork1');
assert.equal(catchMed[1], 0x00, 'flag2');
assert.equal(catchMed[2], 0x00, 'travel');
assert.equal(catchMed[3], 0x00, 'lift');
assert.equal(catchMed[4], 0x02, 'chuck catch med');

const stop = buildChuckJogData(0x00);
assert.equal(stop[4], 0x00, 'chuck stop');

console.log('Chuck manual jog layout tests passed.');
