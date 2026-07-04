import assert from 'node:assert/strict';

const PREAMBLE = [0x16, 0x16, 0x16, 0x16];

function writeUInt16LE(value) {
  return [value & 0xff, (value >> 8) & 0xff];
}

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

function buildReadPacket(dstIndex, sequence) {
  const data = new Array(20).fill(0);
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(data.length + 1),
    0xa3,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function readUInt16LE(raw, index) {
  return (raw[index] ?? 0) | ((raw[index + 1] ?? 0) << 8);
}

const DATA_SIZE = 328;
const DATA_START = 15;

function extractBlock(raw) {
  const block = raw.slice(DATA_START, DATA_START + DATA_SIZE);
  while (block.length < DATA_SIZE) block.push(0);
  return block;
}

function parseFields(raw) {
  return {
    autoHighSpeed: (readUInt16LE(raw, 15) / 10).toFixed(1),
    manualMedSpeed: (readUInt16LE(raw, 57) / 10).toFixed(1),
    creepSpeed: (readUInt16LE(raw, 99) / 10).toFixed(1),
  };
}

function buildWritePayload(block, settings) {
  const payload = [0x00, 0x7f, 0x1f, 0x1f, ...new Array(30).fill(0), ...block];
  const writeU16 = (abs, value) => {
    const rel = abs - DATA_START;
    payload[rel] = value & 0xff;
    payload[rel + 1] = (value >> 8) & 0xff;
  };
  writeU16(57, Math.round(Number(settings.manualMedSpeed) * 10));
  return payload;
}

const built = buildReadPacket(7, 0x63);
assert.equal(built[4], 0x02);
assert.equal(built[6], 0x50);
assert.equal(built[14], 0xa3);
assert.equal(built.length, 38);

const rx = new Array(DATA_START + DATA_SIZE + 3).fill(0);
rx[11] = 0x80;
rx[14] = 0xa3;
rx[15] = 0x40;
rx[16] = 0x06;
writeUInt16LE(500).forEach((b, i) => { rx[15 + i] = b; });
writeUInt16LE(200).forEach((b, i) => { rx[57 + i] = b; });
writeUInt16LE(30).forEach((b, i) => { rx[99 + i] = b; });

const parsed = parseFields(rx);
assert.equal(parsed.autoHighSpeed, '50.0');
assert.equal(parsed.manualMedSpeed, '20.0');
assert.equal(parsed.creepSpeed, '3.0');

const block = extractBlock(rx);
assert.equal(block.length, DATA_SIZE);

const writePayload = buildWritePayload(block, { manualMedSpeed: '10.0' });
assert.equal(writePayload.length, 34 + DATA_SIZE);
assert.equal(readUInt16LE(writePayload, 57 - DATA_START), 100);

console.log('EMS travel drive settings tests passed.');
