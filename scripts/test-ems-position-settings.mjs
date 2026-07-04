import assert from 'node:assert/strict';

const READ_TX_EXAMPLE =
  '16 16 16 16 02 00 50 08 39 00 00 00 0B 00 94 00 00 00 00 00 00 00 00 00 00 47 55 F5';

const WRITE_TX_PREFIX =
  '16 16 16 16 02 00 50 08 D2 00 00 00 DC 01 95 01 01 58 80 04 00 00 00 00 00 00 00 00 00 00 00 00';

const WRITE_ACK_RX_EXAMPLE =
  '16 16 16 16 50 08 02 00 D2 00 00 80 08 00 95 52 00 00 00 00 00 00 43 F3 F5';

const UI_POSITION_COUNT = 100;
const DATA_SIZE = 475;
const DATA_START = 15;
const POSITION_TOTAL_INDEX = 89;
const POSITIONS_START = 90;
const POSITION_STRIDE = 4;
const TRAVEL_RANGE_END = 35;
const BARCODE_REFERENCE = 17;
const WRITE_POSITION_TOTAL_INDEX = 15;
const WRITE_ACK_INDEX = 20;
const WRITE_ERROR_INDEX = 21;
const EMS_DEVICE_TYPE = 0x50;
const PREAMBLE = [0x16, 0x16, 0x16, 0x16];

function writeUInt16LE(value) {
  return [value & 0xff, (value >> 8) & 0xff];
}

function writeUInt32LE(value) {
  const word = value >>> 0;
  return [word & 0xff, (word >> 8) & 0xff, (word >> 16) & 0xff, (word >> 24) & 0xff];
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

function appendCrc(preambleAndBody) {
  const crc = calcCrc16Ccitt(preambleAndBody.slice(4));
  return [...preambleAndBody, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function verifyCrc(bytes) {
  const expected = calcCrc16Ccitt(bytes.slice(4, bytes.length - 3));
  const crcIndex = bytes.length - 3;
  const actual = (bytes[crcIndex] << 8) | bytes[crcIndex + 1];
  return expected === actual;
}

function buildReadPositionPacket(dstIndex, sequence, dstType = EMS_DEVICE_TYPE) {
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
  return appendCrc([...PREAMBLE, ...header]);
}

function readUInt32LE(raw, index) {
  return (
    (raw[index] ?? 0) |
    ((raw[index + 1] ?? 0) << 8) |
    ((raw[index + 2] ?? 0) << 16) |
    ((raw[index + 3] ?? 0) << 24)
  ) >>> 0;
}

function isPositionReadResponse(raw) {
  return raw.length >= 18 && (raw[11] & 0x80) !== 0 && raw[14] === 0x94;
}

function isPositionWriteResponse(raw) {
  return raw.length >= 22 && (raw[11] & 0x80) !== 0 && raw[14] === 0x95;
}

function extractBlock(raw) {
  const available = raw.length - DATA_START - 3;
  const block = raw.slice(DATA_START, DATA_START + Math.min(available, DATA_SIZE));
  while (block.length < DATA_SIZE) {
    block.push(0);
  }
  return block.slice(0, DATA_SIZE);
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

function buildReadResponsePacket({
  dstIndex = 8,
  sequence = 0x39,
  positionTotal = 0x52,
  positions = [1700, 4307, 6180],
  travelRangeEnd = 235898,
  barcodeReference = 295000,
}) {
  const body = new Array(DATA_SIZE).fill(0);
  body[0] = 0x01;
  body[1] = 0x01;
  writeUInt32LE(barcodeReference).forEach((byte, index) => {
    body[(BARCODE_REFERENCE - DATA_START) + index] = byte;
  });
  writeUInt32LE(travelRangeEnd).forEach((byte, index) => {
    body[(TRAVEL_RANGE_END - DATA_START) + index] = byte;
  });
  body[POSITION_TOTAL_INDEX - DATA_START] = positionTotal;
  for (let id = 1; id <= positions.length; id += 1) {
    const relative = (POSITIONS_START - DATA_START) + (id - 1) * POSITION_STRIDE;
    writeUInt32LE(positions[id - 1]).forEach((byte, index) => {
      body[relative + index] = byte;
    });
  }

  const header = [
    EMS_DEVICE_TYPE, dstIndex,
    0x02, 0x00,
    sequence,
    0x00, 0x00,
    0x80,
    ...writeUInt16LE(body.length + 1),
    0x94,
    ...body,
  ];
  return appendCrc([...PREAMBLE, ...header]);
}

function buildWritePositionPacket(dstIndex, block, positions, sequence = 0xD2, dstType = EMS_DEVICE_TYPE) {
  const payloadBlock = [...block];
  const positionTotal = Math.min(
    payloadBlock[POSITION_TOTAL_INDEX - DATA_START] ?? 0,
    UI_POSITION_COUNT,
  );
  for (let id = 1; id <= positionTotal; id += 1) {
    const value = Math.max(0, Number.parseInt(String(positions[id - 1] ?? '0'), 10) || 0);
    const relative = (POSITIONS_START - DATA_START) + (id - 1) * POSITION_STRIDE;
    writeUInt32LE(value).forEach((byte, index) => {
      payloadBlock[relative + index] = byte;
    });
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
  return appendCrc([...PREAMBLE, ...header]);
}

function parseWriteResponse(raw) {
  const positionTotal = raw[WRITE_POSITION_TOTAL_INDEX] ?? 0;
  const ackResult = raw[WRITE_ACK_INDEX] ?? 1;
  const errorCode = raw[WRITE_ERROR_INDEX] ?? 0;
  const ack = ackResult === 0;
  const success = ack && errorCode === 0;
  let message;
  if (success) {
    message = `위치설정 데이터 쓰기 성공 (Position ${positionTotal}개)`;
  } else if (!ack) {
    message = `위치설정 데이터 쓰기 거부(NACK) — Error ${errorCode}`;
  } else {
    message = `위치설정 데이터 쓰기 실패 — Error ${errorCode}`;
  }
  return { positionTotal, ack, errorCode, success, message };
}

const builtRead = buildReadPositionPacket(8, 0x39, EMS_DEVICE_TYPE);
assert.deepEqual(
  builtRead,
  READ_TX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16)),
);

const rx = buildReadResponsePacket({});
assert.equal(isPositionReadResponse(rx), true);
assert.equal(rx[12] | (rx[13] << 8), DATA_SIZE + 1);
assert.equal(rx[16], 1);
assert.equal(readUInt32LE(rx, BARCODE_REFERENCE), 295000);
assert.equal(readUInt32LE(rx, TRAVEL_RANGE_END), 235898);
assert.equal(rx[POSITION_TOTAL_INDEX], 0x52);
assert.deepEqual(parsePositions(rx).slice(0, 3), ['1700', '4307', '6180']);

const block = extractBlock(rx);
assert.equal(block.length, DATA_SIZE);

const writePacket = buildWritePositionPacket(8, block, parsePositions(rx), 0xD2, EMS_DEVICE_TYPE);
assert.deepEqual(
  writePacket.slice(0, 32),
  WRITE_TX_PREFIX.split(/\s+/).map((token) => parseInt(token, 16)),
);
assert.equal(writePacket[8], 0xd2);
assert.equal(writePacket[14], 0x95);
assert.equal(writePacket[12] | (writePacket[13] << 8), DATA_SIZE + 1);
assert.equal(writePacket[POSITION_TOTAL_INDEX], 0x52);
assert.equal(readUInt32LE(writePacket, POSITIONS_START), 1700);
assert.equal(readUInt32LE(writePacket, POSITIONS_START + 4), 4307);
assert.equal(readUInt32LE(writePacket, POSITIONS_START + 8), 6180);
assert.equal(verifyCrc(writePacket), true);

const writeAckRx = WRITE_ACK_RX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(writeAckRx[4], EMS_DEVICE_TYPE);
assert.equal(writeAckRx[8], 0xd2);
assert.equal(isPositionWriteResponse(writeAckRx), true);
assert.equal(verifyCrc(writeAckRx), true);
const writeResult = parseWriteResponse(writeAckRx);
assert.equal(writeResult.positionTotal, 0x52);
assert.equal(writeResult.ack, true);
assert.equal(writeResult.errorCode, 0);
assert.equal(writeResult.success, true);
assert.equal(writeResult.message, '위치설정 데이터 쓰기 성공 (Position 82개)');

console.log('EMS position settings tests passed.');
