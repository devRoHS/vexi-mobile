import assert from 'node:assert/strict';

const EMS_DI_ABSOLUTE_INDEX = 207;

function readIoBytes(raw, absoluteIndex, count = 10) {
  return Array.from({ length: count }, (_, index) => raw[absoluteIndex + index] ?? 0);
}

function isIoSignalOn(bytes, signalId) {
  const byteIndex = Math.floor((signalId - 1) / 8);
  const bitIndex = (signalId - 1) % 8;
  return ((bytes[byteIndex] ?? 0) & (1 << bitIndex)) !== 0;
}

const raw = new Array(440).fill(0);
const sample =
  '16 16 16 16 50 0A 02 00 F6 00 00 80 A7 01 30 00 00 30 10 26 06 19 5B E3 3E 6A 45 31 33 33 39 38 12 0A 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 01 11 04 00 00 00 00 00 00 00 00 00 28 00 27 00 00 00 00 00 63 00 00 00 2A 00 29 00 06 00 00 EC A3 01 00 AC B6 01 00 58 02 05 07 03 01 50 00 DC 05 00 00 00 00 00 00 00 00 00 00 01 01 DD AE 01 00 5C 02 3F 42 0F 00 56 02 00 00 08 05 2E 00 00 00 00 00 00 00 00 00 00 00 00 00 80 81 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 0F 27 00 00 63 00 00 00 01 02 11 00 00 00 00 00 00 00 00 00 00 00 03 40 07 C0 00 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 B0 09 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 11 00 0B 00 A8 06 00 00 E8 05 00 00 00 00 00 28 00 11 00 08 00 00 00 00 00 00 00 00 00 00 00 00 00 00 48 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 05 86 00 00 00 00 00 00 00 00 6F 1F F5';
sample.split(/\s+/).forEach((token, index) => {
  raw[index] = parseInt(token, 16);
});

const diBytes = readIoBytes(raw, EMS_DI_ABSOLUTE_INDEX);

assert.deepEqual(diBytes.slice(0, 4), [0x00, 0x03, 0x40, 0x07]);
assert.equal(isIoSignalOn(diBytes, 9), true);
assert.equal(isIoSignalOn(diBytes, 10), true);
assert.equal(isIoSignalOn(diBytes, 23), true);
assert.equal(isIoSignalOn(diBytes, 25), true);
assert.equal(isIoSignalOn(diBytes, 26), true);
assert.equal(isIoSignalOn(diBytes, 27), true);
assert.equal(isIoSignalOn(diBytes, 8), false);
assert.equal(isIoSignalOn(diBytes, 24), false);

console.log('EMS IO status tests passed.');
