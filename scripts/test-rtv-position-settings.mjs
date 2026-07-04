import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const READ_TX_EXAMPLE =
  '16 16 16 16 02 00 40 01 64 00 00 00 0B 00 94 00 00 00 00 00 00 00 00 00 00 C4 29 F5';

const WRITE_TX_EXAMPLE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'rtv-position-write-tx.hex'),
  'utf8',
)
  .replace(/\s+/g, ' ')
  .trim();

const WRITE_RX_EXAMPLE =
  '16 16 16 16 40 01 02 00 72 00 00 80 08 00 95 0B 00 00 00 00 00 00 2D 14 F5';

const READ_RX_EXAMPLE = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'rtv-position-read-rx.hex'),
  'utf8',
)
  .replace(/\s+/g, ' ')
  .trim();

const UI_POSITION_COUNT = 25;
const DATA_SIZE = 855;
const DATA_START = 15;
const POSITION_TOTAL_INDEX = 69;
const POSITIONS_START = 70;
const POSITION_STRIDE = 4;
const WRITE_ACK_INDEX = 20;
const WRITE_ERROR_INDEX = 21;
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

function buildReadPositionPacket(dstIndex, sequence, dstType = 0x40) {
  const data = new Array(10).fill(0);
  const header = [
    0x02, 0x00, dstType, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(data.length + 1),
    0x94,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function readUInt32LE(raw, index) {
  return (
    (raw[index] ?? 0) |
    ((raw[index + 1] ?? 0) << 8) |
    ((raw[index + 2] ?? 0) << 16) |
    ((raw[index + 3] ?? 0) << 24)
  );
}

function isRtvPositionReadResponse(raw) {
  return raw.length >= 18 && (raw[11] & 0x80) !== 0 && raw[14] === 0x94;
}

function isRtvPositionWriteResponse(raw) {
  return raw.length >= 22 && (raw[11] & 0x80) !== 0 && raw[14] === 0x95;
}

function extractBlock(raw) {
  const available = raw.length - DATA_START - 3;
  const block = raw.slice(DATA_START, DATA_START + Math.min(available, DATA_SIZE));
  while (block.length < DATA_SIZE) {
    block.push(0);
  }
  return block;
}

function parsePositions(raw) {
  const positionTotal = raw[POSITION_TOTAL_INDEX] ?? 0;
  const parseCount = Math.min(positionTotal, UI_POSITION_COUNT);
  const positions = Array.from({ length: UI_POSITION_COUNT }, () => '0');
  for (let id = 1; id <= parseCount; id += 1) {
    const offset = POSITIONS_START + (id - 1) * POSITION_STRIDE;
    positions[id - 1] = String(readUInt32LE(raw, offset));
  }
  return positions;
}

function buildWritePositionPacket(dstIndex, block, positions, sequence = 0x72, dstType = 0x40) {
  const payloadBlock = [...block];
  const positionTotal = Math.min(payloadBlock[POSITION_TOTAL_INDEX - DATA_START] ?? 0, UI_POSITION_COUNT);
  for (let id = 1; id <= positionTotal; id += 1) {
    const value = Math.max(0, Number.parseInt(String(positions[id - 1] ?? '0'), 10) || 0);
    const relative = POSITIONS_START - DATA_START + (id - 1) * POSITION_STRIDE;
    payloadBlock[relative] = value & 0xff;
    payloadBlock[relative + 1] = (value >> 8) & 0xff;
    payloadBlock[relative + 2] = (value >> 16) & 0xff;
    payloadBlock[relative + 3] = (value >> 24) & 0xff;
  }

  const header = [
    0x02, 0x00, dstType, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(payloadBlock.length + 1),
    0x95,
    ...payloadBlock,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function parseWriteResponse(raw) {
  return {
    positionTotal: raw[15] ?? 0,
    ack: (raw[WRITE_ACK_INDEX] ?? 1) === 0,
    errorCode: raw[WRITE_ERROR_INDEX] ?? 0,
  };
}

const builtRead = buildReadPositionPacket(1, 0x64, 0x40);
assert.deepEqual(
  builtRead,
  READ_TX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16)),
);

const writeTxExpected = WRITE_TX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(writeTxExpected[14], 0x95);
assert.equal(writeTxExpected[15], 0x00);
assert.notEqual(writeTxExpected[16], 0x7f);
assert.equal(writeTxExpected[12] | (writeTxExpected[13] << 8), DATA_SIZE + 1);
assert.equal(writeTxExpected[POSITION_TOTAL_INDEX], 0x0b);
assert.equal(readUInt32LE(writeTxExpected, POSITIONS_START), 5498);

const rx = READ_RX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(isRtvPositionReadResponse(rx), true);
assert.equal(rx[POSITION_TOTAL_INDEX], 0x16);
assert.equal(parsePositions(rx)[0], '1043');

const block = extractBlock(rx);
const writePacket = buildWritePositionPacket(1, block, parsePositions(rx), 0x72);
assert.equal(writePacket[14], 0x95);
assert.equal(writePacket[15], rx[15]);
assert.equal(writePacket[16], rx[16]);
assert.equal(writePacket[12] | (writePacket[13] << 8), DATA_SIZE + 1);

const writeRx = WRITE_RX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(isRtvPositionWriteResponse(writeRx), true);
const writeResult = parseWriteResponse(writeRx);
assert.equal(writeResult.positionTotal, 0x0b);
assert.equal(writeResult.ack, true);
assert.equal(writeResult.errorCode, 0);

console.log('RTV position settings tests passed.');
