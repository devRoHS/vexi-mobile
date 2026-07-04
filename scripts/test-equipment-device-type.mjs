import assert from 'node:assert/strict';

const PREAMBLE = [0x16, 0x16, 0x16, 0x16];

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

function buildStatusRequest(dstType, dstIndex) {
  const data = new Array(31).fill(0);
  data[0] = 0x00;
  const header = [
    0x02, 0x00, dstType, dstIndex,
    0x01,
    0x00, 0x00,
    0x00,
    0x21, 0x00,
    0x30,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

const EMS = buildStatusRequest(0x50, 2);
const RTV = buildStatusRequest(0x40, 3);
const SRM = buildStatusRequest(0x60, 1);

assert.equal(EMS[6], 0x50, 'EMS dst type');
assert.equal(EMS[7], 0x02, 'EMS dst index');
assert.equal(RTV[6], 0x40, 'RTV dst type');
assert.equal(RTV[7], 0x03, 'RTV dst index');
assert.equal(SRM[6], 0x60, 'SRM dst type');
assert.equal(SRM[7], 0x01, 'SRM dst index');

console.log('Equipment device type tests passed.');
