import assert from 'node:assert/strict';

const PREAMBLE = [0x16, 0x16, 0x16, 0x16];
const RTV_DEVICE_TYPE = 0x40;

function calcCrc16Ccitt(bytes) {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

function buildRtvManualJogPacket(dstIndex, flag1, action, actionOffset) {
  const data = new Array(18).fill(0);
  data[0] = flag1;
  data[actionOffset] = action;
  const header = [
    0x02, 0x00, RTV_DEVICE_TYPE, dstIndex,
    0x2a,
    0x00, 0x00,
    0x00,
    0x13, 0x00,
    0x80,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function dataOffset(built) {
  return built.indexOf(0x80) + 1;
}

const FEEDING1 = 4;
const FLAG1_FEEDING1 = 0x04;

const cases = [
  { name: 'feeding1 left low', action: 0x02, chuck: 'catch low' },
  { name: 'feeding1 left high', action: 0x0c, chuck: 'catch med' },
  { name: 'feeding1 right low', action: 0x03, chuck: 'uncatch low' },
  { name: 'feeding1 right high', action: 0x0d, chuck: 'uncatch med' },
  { name: 'feeding1 stop', action: 0x00, chuck: 'release' },
];

for (const sample of cases) {
  const built = buildRtvManualJogPacket(3, FLAG1_FEEDING1, sample.action, FEEDING1);
  const off = dataOffset(built);
  assert.equal(built[6], RTV_DEVICE_TYPE, `${sample.name} dst type`);
  assert.equal(built[off], FLAG1_FEEDING1, `${sample.name} flag1`);
  assert.equal(built[off + 1], 0x00, `${sample.name} flag2`);
  assert.equal(built[off + 2], 0x00, `${sample.name} travel`);
  assert.equal(built[off + 3], 0x00, `${sample.name} lift`);
  assert.equal(built[off + 4], sample.action, `${sample.name} feeding1`);
  assert.equal(built[off + 5], 0x00, `${sample.name} feeding2`);
}

console.log('RTV manual control (feeding1) tests passed.');
