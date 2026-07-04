import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function encodeVexiTimeWord(date) {
  const totalSeconds =
    date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
  const scaled = Math.floor((totalSeconds * 103) / 120);
  return (scaled - 46776) & 0xffff;
}

function buildTimestampWithMarker(date) {
  const timeWord = encodeVexiTimeWord(date);
  const dayByte = (date.getDate() + 0x28) & 0xff;
  return [timeWord & 0xff, (timeWord >> 8) & 0xff, dayByte, 0x6a];
}

const timeSamples = [
  { date: new Date(2026, 5, 11, 15, 42, 0), bytes: [0xc9, 0x06, 0x33, 0x6a] },
  { date: new Date(2026, 5, 11, 15, 44, 0), bytes: [0x30, 0x07, 0x33, 0x6a] },
  { date: new Date(2026, 5, 11, 15, 45, 12), bytes: [0x6d, 0x07, 0x33, 0x6a] },
  { date: new Date(2026, 5, 11, 15, 57, 21), bytes: [0xdf, 0x09, 0x33, 0x6a] },
];

timeSamples.forEach(({ date, bytes }, index) => {
  assert.deepEqual(buildTimestampWithMarker(date), bytes, `timestamp sample ${index + 1}`);
});

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const parseHex = (blockName) => {
  const match = fixtures.match(new RegExp(`${blockName}[\\s\\S]*?` + '`([^`]+)`'));
  return match[1].trim().split(/\s+/).map((x) => parseInt(x, 16));
};

const USER_EXAMPLE_PACKETS = [
  '16 16 16 16 02 00 50 06 39 00 00 00 20 00 30 00 C3 F0 32 6A 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 DB F4 F5',
  '16 16 16 16 02 00 50 06 3A 00 00 00 20 00 30 00 C3 F0 32 6A 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 E6 78 F5',
  '16 16 16 16 02 00 50 06 3B 00 00 01 15 00 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 D0 3C F5',
  '16 16 16 16 02 00 50 06 3C 00 00 00 20 00 30 00 C4 F0 32 6A 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 A2 3D F5',
].map((hex) => hex.split(/\s+/).map((x) => parseInt(x, 16)));

function calcCrc16Ccitt(bytes) {
  let crc = 0x0000;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc & 0xffff;
}

function verifyCrc(bytes) {
  const payload = bytes.slice(4, bytes.length - 3);
  const expected = calcCrc16Ccitt(payload);
  const actual = (bytes[bytes.length - 3] << 8) | bytes[bytes.length - 2];
  return expected === actual;
}

function dataBytesFromLengthField(lengthField) {
  return lengthField - 1;
}

function buildStatusRequestBody(dstIndex, sequence, timestamp, lengthField = 0x0020) {
  const dataSize = dataBytesFromLengthField(lengthField);
  const data = [0x00, ...timestamp, ...new Array(dataSize - 5).fill(0)];
  return [
    0x02, 0x00, 0x50, dstIndex & 0xff,
    sequence & 0xff,
    0x00, 0x00,
    0x00,
    lengthField & 0xff,
    (lengthField >> 8) & 0xff,
    0x30,
    ...data,
  ];
}

function finalizeFrame(body) {
  const crc = calcCrc16Ccitt(body);
  return [...body, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

USER_EXAMPLE_PACKETS.forEach((packet, index) => {
  assert.equal(verifyCrc(packet), true, `user example packet ${index + 1} CRC`);
});

const built = finalizeFrame(
  buildStatusRequestBody(6, 0x39, buildTimestampWithMarker(new Date(2026, 5, 10, 15, 42, 0))),
);
assert.equal(verifyCrc([0x16, 0x16, 0x16, 0x16, ...built]), true, 'built packet CRC');

const rx = parseHex('SAMPLE_RX_HEX');
const tx = parseHex('SAMPLE_TX_HEX');

assert.equal(rx.length, 334, 'RX packet length');
assert.equal(verifyCrc(rx), true, 'RX CRC valid');
assert.equal(verifyCrc(tx), true, 'fixture TX CRC valid');

const word = (bytes, idx) => bytes[16 + idx * 2] | (bytes[16 + idx * 2 + 1] << 8);
assert.equal(word(rx, 0), 0x0105, 'D7500 status word');

const ems6Hex = readFileSync('scripts/ems6-rx.hex', 'utf8')
  .trim()
  .split(/\s+/)
  .map((x) => parseInt(x, 16));
assert.equal(ems6Hex[26], 0x45, 'EMS6 body starts with E');
assert.equal(ems6Hex[26 + 37], 0x01, 'EMS6 equipment mode');
assert.equal(ems6Hex[26 + 38], 0x31, 'EMS6 equipment status1');
assert.equal(
  ems6Hex[26 + 98] |
    (ems6Hex[26 + 99] << 8) |
    (ems6Hex[26 + 100] << 16) |
    (ems6Hex[26 + 101] << 24),
  200312,
  'EMS6 travel position',
);
assert.equal(ems6Hex[26 + 128], 0x80, 'EMS6 cage status1');
assert.equal(ems6Hex[26 + 129], 0x81, 'EMS6 cage status2');

function formatBcdByte(value) {
  const hi = (value >> 4) & 0x0f;
  const lo = value & 0x0f;
  return `${hi}${lo}`;
}
function formatFirmware(bytes, offset) {
  return [
    formatBcdByte(bytes[offset + 1]),
    formatBcdByte(bytes[offset + 2]),
    formatBcdByte(bytes[offset + 3]),
  ].join('.');
}
assert.equal(formatFirmware(ems6Hex, 18), '26.06.12', 'EMS6 firmware BCD display');
assert.equal(formatBcdByte(0x26), '26', '0x26 stays 26 not 38');

function resolveMode(byte) {
  const isAuto = (byte & 1) !== 0;
  const isManual = (byte & 2) !== 0;
  const isForce = (byte & 4) !== 0;
  const isSetup = isForce && !isManual && !isAuto;
  if (isManual) return 'Manual';
  if (isAuto) return 'Auto';
  if (isSetup) return 'Setup';
  return '-';
}

assert.equal(resolveMode(0x01), 'Auto', 'mode 0x01 auto');
assert.equal(resolveMode(0x02), 'Manual', 'mode 0x02 manual');
assert.equal(resolveMode(0x06), 'Manual', 'mode 0x06 manual+force not setup');
assert.equal(resolveMode(0x04), 'Setup', 'mode 0x04 setup only');

console.log('Protocol fixture tests passed.');
