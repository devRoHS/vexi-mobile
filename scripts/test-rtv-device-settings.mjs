import assert from 'node:assert/strict';

const READ_TX_EXAMPLE =
  '16 16 16 16 02 00 40 01 55 00 00 00 15 00 A3 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 6D 3E F5';

const READ_RX_EXAMPLE =
  '16 16 16 16 40 01 02 00 55 00 00 80 16 01 A3 40 06 F4 01 F4 01 E8 03 D0 07 00 00 00 00 40 06 F4 01 F4 01 E8 03 D0 07 00 00 00 00 F4 01 F4 01 F4 01 E8 03 E8 03 00 00 00 00 F4 01 F4 01 F4 01 E8 03 E8 03 00 00 00 00 64 00 F4 01 F4 01 E8 03 E8 03 00 00 00 00 0A 00 F4 01 F4 01 E8 03 E8 03 00 00 00 00 0A 00 00 00 00 00 00 00 00 00 00 00 00 00 0A 00 F4 01 F4 01 64 00 64 00 00 00 00 00 00 00 00 00 BC 02 00 00 64 00 00 00 00 00 F4 01 05 01 F4 01 00 00 00 00 00 00 00 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 BC 02 E8 03 64 00 00 00 02 00 00 00 00 02 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 E3 06 A0 00 DB 06 01 DC 05 32 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 F4 00 00 00 00 E8 03 00 00 4B 01 00 00 03 00 00 00 00 00 00 00 00 53 63 F5';

const DATA_SIZE = 277;
const DATA_START = 15;
const WRITE_PREFIX_SIZE = 34;
const WRITE_BLOCK_START = DATA_START + WRITE_PREFIX_SIZE;
const WRITE_PAYLOAD_SIZE = WRITE_PREFIX_SIZE + DATA_SIZE;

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

function buildReadTravelDrivePacket(dstIndex, sequence, dstType = 0x40) {
  const data = new Array(20).fill(0);
  const header = [
    0x02, 0x00, dstType, dstIndex,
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

function formatDriveSpeedWord(value) {
  return (value / 10).toFixed(1);
}

function formatDriveRateWord(value) {
  return String(value);
}

function isRtvReadResponse(raw) {
  return raw.length >= 18 && (raw[11] & 0x80) !== 0 && raw[14] === 0xa3;
}

function extractBlock(raw) {
  const available = raw.length - DATA_START - 3;
  const block = raw.slice(DATA_START, DATA_START + Math.min(available, DATA_SIZE));
  while (block.length < DATA_SIZE) {
    block.push(0);
  }
  return block;
}

function parseRtvTravelDriveSettingsFromPacket(raw) {
  return {
    autoHighSpeed: formatDriveSpeedWord(readUInt16LE(raw, 15)),
    autoHighAccel: formatDriveRateWord(readUInt16LE(raw, 17)),
    autoHighDecel: formatDriveRateWord(readUInt16LE(raw, 19)),
    autoMedSpeed: formatDriveSpeedWord(readUInt16LE(raw, 29)),
    autoMedAccel: formatDriveRateWord(readUInt16LE(raw, 31)),
    autoMedDecel: formatDriveRateWord(readUInt16LE(raw, 33)),
    autoLowSpeed: formatDriveSpeedWord(readUInt16LE(raw, 43)),
    autoLowAccel: formatDriveRateWord(readUInt16LE(raw, 45)),
    autoLowDecel: formatDriveRateWord(readUInt16LE(raw, 47)),
    manualMedSpeed: formatDriveSpeedWord(readUInt16LE(raw, 57)),
    manualMedAccel: formatDriveRateWord(readUInt16LE(raw, 59)),
    manualMedDecel: formatDriveRateWord(readUInt16LE(raw, 61)),
    manualLowSpeed: formatDriveSpeedWord(readUInt16LE(raw, 71)),
    manualLowAccel: formatDriveRateWord(readUInt16LE(raw, 73)),
    manualLowDecel: formatDriveRateWord(readUInt16LE(raw, 75)),
    forceModeSpeed: formatDriveSpeedWord(readUInt16LE(raw, 85)),
    forceModeAccel: formatDriveRateWord(readUInt16LE(raw, 87)),
    forceModeDecel: formatDriveRateWord(readUInt16LE(raw, 89)),
    creepSpeed: formatDriveSpeedWord(readUInt16LE(raw, 99)),
  };
}

function buildWriteTravelDrivePacket(dstIndex, block, settings, sequence = 0x55, dstType = 0x40) {
  const payloadBlock = [...block];
  const writeSpeed = (abs, display) => {
    const value = Math.max(0, Math.round(Number(display) * 10));
    payloadBlock[abs - DATA_START] = value & 0xff;
    payloadBlock[abs - DATA_START + 1] = (value >> 8) & 0xff;
  };
  const writeRate = (abs, display) => {
    const value = Math.max(0, Number.parseInt(String(display), 10) || 0);
    payloadBlock[abs - DATA_START] = value & 0xff;
    payloadBlock[abs - DATA_START + 1] = (value >> 8) & 0xff;
  };
  writeSpeed(15, settings.autoHighSpeed);
  writeRate(17, settings.autoHighAccel);
  writeRate(19, settings.autoHighDecel);
  writeSpeed(99, settings.creepSpeed);

  const payload = [
    0x00,
    0x7f,
    0x1f,
    0x1f,
    ...new Array(30).fill(0),
    ...payloadBlock,
  ];

  const header = [
    0x02, 0x00, dstType, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(payload.length + 1),
    0xa4,
    ...payload,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

const built = buildReadTravelDrivePacket(1, 0x55, 0x40);
const expected = READ_TX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.deepEqual(built, expected);

const rx = READ_RX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(isRtvReadResponse(rx), true);
assert.equal(rx[12] | (rx[13] << 8), 278);
assert.equal(extractBlock(rx)?.length, DATA_SIZE);

const parsed = parseRtvTravelDriveSettingsFromPacket(rx);
assert.equal(parsed.autoHighSpeed, '160.0');
assert.equal(parsed.autoHighAccel, '500');
assert.equal(parsed.autoHighDecel, '500');
assert.equal(parsed.autoMedSpeed, '160.0');
assert.equal(parsed.autoLowSpeed, '50.0');
assert.equal(parsed.manualMedSpeed, '50.0');
assert.equal(parsed.manualLowSpeed, '10.0');
assert.equal(parsed.forceModeSpeed, '1.0');
assert.equal(parsed.forceModeAccel, '500');
assert.equal(parsed.creepSpeed, '1.0');

const block = extractBlock(rx);
const writePacket = buildWriteTravelDrivePacket(1, block, {
  ...parsed,
  autoHighSpeed: '120.0',
  creepSpeed: '2.0',
});
assert.equal(writePacket[14], 0xa4);
assert.equal(writePacket[15], 0x00);
assert.equal(writePacket[16], 0x7f);
assert.equal(writePacket[17], 0x1f);
assert.equal(writePacket[18], 0x1f);
assert.equal(writePacket[WRITE_BLOCK_START], 0xb0);
assert.equal(writePacket[WRITE_BLOCK_START + 1], 0x04);
assert.equal(writePacket[WRITE_BLOCK_START + (99 - DATA_START)], 0x14);
assert.equal(writePacket[12] | (writePacket[13] << 8), WRITE_PAYLOAD_SIZE + 1);

console.log('RTV device settings tests passed.');
