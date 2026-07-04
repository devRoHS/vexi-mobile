import assert from 'node:assert/strict';

const READ_TX_EXAMPLE =
  '16 16 16 16 02 00 50 07 63 00 00 00 15 00 A5 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 20 28 F5';

const READ_RX_SAMPLE =
  '16 16 16 16 50 07 02 00 63 00 00 80 41 01 A5 F4 01 E8 03 E8 03 F4 01 F4 01 00 00 00 00 F4 01 E8 03 E8 03 F4 01 F4 01 00 00 00 00 50 00 E8 03 E8 03 F4 01 F4 01 00 00 00 00 C8 00 F4 01 F4 01 64 00 64 00 08 B5 07 20 32 00 F4 01 F4 01 64 00 64 00 04 20 B0 41 1E 00 F4 01 F4 01 64 00 64 00 06';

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

function buildReadLiftPacket(dstIndex, sequence) {
  const data = new Array(20).fill(0);
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(data.length + 1),
    0xa5,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function readUInt16LE(raw, index) {
  return (raw[index] ?? 0) | ((raw[index + 1] ?? 0) << 8);
}

function readByte(raw, index) {
  return raw[index] ?? 0;
}

function formatDriveSpeedWord(value) {
  return (value / 10).toFixed(1);
}

function parseSpeedInputToWord(input) {
  const trimmed = input.trim();
  if (!trimmed) return 0;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 10));
}

function buildLiftSettingsWritePayload(settingsBlock, lift) {
  const block = settingsBlock.length === 320 ? [...settingsBlock] : new Array(320).fill(0);
  const payload = [0x00, 0x7f, 0x1f, 0x1f, ...new Array(30).fill(0), ...block];
  const off = (abs) => abs - 15;
  const writeU16 = (abs, value) => {
    payload[off(abs)] = value & 0xff;
    payload[off(abs) + 1] = (value >> 8) & 0xff;
  };
  writeU16(91, parseSpeedInputToWord(lift.manualMedSpeed));
  writeU16(105, parseSpeedInputToWord(lift.manualLowSpeed));
  writeU16(119, parseSpeedInputToWord(lift.forceModeSpeed));
  return payload;
}

function buildWriteLiftPacket(dstIndex, settingsBlock, lift, sequence) {
  const data = buildLiftSettingsWritePayload(settingsBlock, lift);
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    ...writeUInt16LE(data.length + 1),
    0xa6,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function isEmsDeviceSettingsReadLiftResponse(raw) {
  if (raw.length < 18) return false;
  return (raw[11] & 0x80) !== 0 && raw[14] === 0xa5;
}

function parseEmsDeviceSettingsReadLiftResponse(raw) {
  if (!isEmsDeviceSettingsReadLiftResponse(raw) || raw.length < 265) {
    return null;
  }
  return {
    manualMedSpeed: formatDriveSpeedWord(readUInt16LE(raw, 57)),
    manualLowSpeed: formatDriveSpeedWord(readUInt16LE(raw, 71)),
    forceModeSpeed: formatDriveSpeedWord(readUInt16LE(raw, 85)),
    homeAOffsetMm: String(readByte(raw, 261)),
    homeBOffsetMm: String(readByte(raw, 262)),
    originReference: readByte(raw, 263) === 1 ? 'Home B' : 'Home A',
    offsetBatchOption: readByte(raw, 264) === 1 ? '제외' : '포함',
  };
}

assert.equal(parseSpeedInputToWord('30'), 300);
assert.equal(parseSpeedInputToWord('30.0'), 300);
assert.equal(parseSpeedInputToWord('100'), 1000);
assert.equal(parseSpeedInputToWord('100.0'), 1000);
assert.deepEqual(writeUInt16LE(300), [0x2c, 0x01]);
assert.deepEqual(writeUInt16LE(1000), [0xe8, 0x03]);

const built = buildReadLiftPacket(7, 0x63);
const expected = READ_TX_EXAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
assert.deepEqual(built, expected);

const rx = READ_RX_SAMPLE.split(/\s+/).map((token) => parseInt(token, 16));
while (rx.length < 265) {
  rx.push(0);
}
rx[261] = 12;
rx[262] = 34;
rx[263] = 1;
rx[264] = 0;

const parsed = parseEmsDeviceSettingsReadLiftResponse(rx);
assert.equal(parsed.manualMedSpeed, '20.0');
assert.equal(parsed.manualLowSpeed, '5.0');
assert.equal(parsed.forceModeSpeed, '3.0');

const settingsBlock = rx.slice(15, 15 + 320);
while (settingsBlock.length < 320) settingsBlock.push(0);

const writePayload = buildLiftSettingsWritePayload(settingsBlock, {
  manualMedSpeed: '10.0',
  manualLowSpeed: '5.0',
  forceModeSpeed: '3.0',
});
assert.equal(readUInt16LE(writePayload, 91 - 15), 100);
assert.equal(readUInt16LE(writePayload, 105 - 15), 50);
assert.equal(readUInt16LE(writePayload, 119 - 15), 30);
assert.equal(writePayload[1], 0x7f);
assert.equal(writePayload[2], 0x1f);
assert.equal(writePayload[3], 0x1f);
assert.equal(writePayload.length, 354);

const writePacket = buildWriteLiftPacket(2, settingsBlock, {
  manualMedSpeed: '10.0',
  manualLowSpeed: '5.0',
  forceModeSpeed: '3.0',
}, 0x89);
assert.equal(writePacket[14], 0xa6);
assert.equal(writePacket[15], 0x00);
assert.equal(writePacket[16], 0x7f);
assert.equal(writePacket[49], 0xf4);
assert.equal(readUInt16LE(writePacket, 91), 100);
assert.equal(readUInt16LE(writePacket, 105), 50);
assert.equal(readUInt16LE(writePacket, 119), 30);
assert.equal(writePacket[12] | (writePacket[13] << 8), 355);
assert.equal(writePacket.length, 15 + 354 + 3);

const WRITE_RX_ACK =
  '16 16 16 16 50 02 02 00 89 00 00 80 03 00 A6 00 00 A2 9D F5';

function isEmsDeviceSettingsWriteLiftResponse(raw) {
  if (raw.length < 20) return false;
  return (raw[11] & 0x80) !== 0 && raw[14] === 0xa6;
}

function parseEmsDeviceSettingsWriteLiftResponse(raw) {
  if (!isEmsDeviceSettingsWriteLiftResponse(raw)) return null;
  const ack = (raw[15] ?? 1) === 0;
  const errorCode = raw[16] ?? 0;
  const success = ack && errorCode === 0;
  return { ack, errorCode, success };
}

const writeRx = WRITE_RX_ACK.split(/\s+/).map((token) => parseInt(token, 16));
assert.equal(isEmsDeviceSettingsWriteLiftResponse(writeRx), true);
const writeResult = parseEmsDeviceSettingsWriteLiftResponse(writeRx);
assert.equal(writeResult.success, true);
assert.equal(writeResult.ack, true);
assert.equal(writeResult.errorCode, 0);

const writeRxSetupError = [...writeRx];
writeRxSetupError[15] = 1;
writeRxSetupError[16] = 10;
const setupErrorResult = parseEmsDeviceSettingsWriteLiftResponse(writeRxSetupError);
assert.equal(setupErrorResult.success, false);
assert.equal(setupErrorResult.errorCode, 10);

console.log('EMS device settings tests passed.');
