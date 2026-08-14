import assert from 'node:assert/strict';

const BODY_OFFSET = 26;
const LOADER1 = 161 - BODY_OFFSET;
const LOADER2 = LOADER1 + 20 + 5;
const MOVE_BLOCK_SIZE = 15;
const CARGO_BLOCK_SIZE = 20;
const TO_STATION = 169 - BODY_OFFSET;
const TO_POSITION = 171 - BODY_OFFSET;
const PROCESS_STATUS = 174 - BODY_OFFSET;
const PROCESS_STEP = 175 - BODY_OFFSET;

function writeUInt32LE(buffer, offset, value) {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >> 8) & 0xff;
  buffer[offset + 2] = (value >> 16) & 0xff;
  buffer[offset + 3] = (value >> 24) & 0xff;
}

function writeUInt16LE(buffer, offset, value) {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >> 8) & 0xff;
}

function buildMoveJobBlock({ jobNumber, fromStation, fromPosition, jobCode }) {
  const block = new Array(MOVE_BLOCK_SIZE).fill(0);
  writeUInt32LE(block, 0, jobNumber);
  writeUInt16LE(block, 4, fromStation);
  writeUInt16LE(block, 6, fromPosition);
  block[8] = jobCode;
  return block;
}

function buildCargoJobBlock({
  jobNumber,
  fromStation,
  fromPosition,
  toStation,
  toPosition,
  chuckingWidth,
  loadingHeightCm,
  unloadingHeightCm,
  jobCode,
  processStatus,
  processStep,
}) {
  const block = new Array(CARGO_BLOCK_SIZE).fill(0);
  writeUInt32LE(block, 0, jobNumber);
  writeUInt16LE(block, 4, fromStation);
  writeUInt16LE(block, 6, fromPosition);
  writeUInt16LE(block, 8, toStation);
  writeUInt16LE(block, 10, toPosition);
  block[12] = chuckingWidth;
  block[13] = processStatus;
  block[14] = processStep;
  writeUInt16LE(block, 15, loadingHeightCm);
  writeUInt16LE(block, 17, unloadingHeightCm);
  block[19] = jobCode;
  return block;
}

function readLoaderCore(body) {
  const rd = (o) => body[o] ?? 0;
  const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
  return {
    toStation: ru16(TO_STATION),
    toPosition: ru16(TO_POSITION),
    processStatus: rd(PROCESS_STATUS),
    processStep: rd(PROCESS_STEP),
  };
}

function parseMoveJobBlock(body, base, core) {
  const rd = (o) => body[base + o] ?? 0;
  const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
  const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);
  return {
    jobNumber: ru32(0),
    fromStation: ru16(4),
    fromPosition: ru16(6),
    jobCode: rd(8),
    toStation: core.toStation,
    toPosition: core.toPosition,
    processStatus: core.processStatus,
    processStep: core.processStep,
  };
}

function parseCargoJobBlock(body, base) {
  const rd = (o) => body[base + o] ?? 0;
  const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
  const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);
  return {
    jobNumber: ru32(0),
    fromStation: ru16(4),
    fromPosition: ru16(6),
    toStation: ru16(8),
    toPosition: ru16(10),
    chuckingWidth: rd(12),
    processStatus: rd(13),
    processStep: rd(14),
    loadingHeightCm: ru16(15),
    unloadingHeightCm: ru16(17),
    jobCode: rd(19),
  };
}

function formatJobNumber(jobNumber) {
  const low = jobNumber & 0xffff;
  return low > 0 ? low : jobNumber;
}

function formatStationLabel(station, position) {
  if (station <= 0 && position <= 0) return 'S0-P0';
  return `S${station}-P${position.toString().padStart(2, '0')}`;
}

const body = new Array(200).fill(0);

buildCargoJobBlock({
  jobNumber: 0x00000abf,
  fromStation: 3,
  fromPosition: 3,
  toStation: 18,
  toPosition: 18,
  chuckingWidth: 2,
  loadingHeightCm: 0x0740,
  unloadingHeightCm: 0x0010,
  jobCode: 0x15,
  processStatus: 2,
  processStep: 0x13,
}).forEach((byte, index) => {
  body[LOADER1 + index] = byte;
});

buildMoveJobBlock({
  jobNumber: 0x00000b35,
  fromStation: 0,
  fromPosition: 0,
  jobCode: 0x01,
}).forEach((byte, index) => {
  body[LOADER2 + index] = byte;
});
body[LOADER2 + 9] = 0x02;
body[LOADER2 + 10] = 0x11;

const coreAfterCargo = readLoaderCore(body);
const cargo = parseCargoJobBlock(body, LOADER1);
assert.equal(formatJobNumber(cargo.jobNumber), 2751);
assert.equal(cargo.toStation, 18);
assert.equal(cargo.toPosition, 18);
assert.equal(cargo.processStatus, 2);
assert.equal(cargo.processStep, 0x13);

writeUInt16LE(body, TO_STATION, 5);
writeUInt16LE(body, TO_POSITION, 5);
body[PROCESS_STEP] = 0x11;

const move = parseMoveJobBlock(body, LOADER2, readLoaderCore(body));
assert.equal(formatJobNumber(move.jobNumber), 2869);
assert.equal(move.jobCode, 0x01);
assert.equal(move.toStation, 5);
assert.equal(move.toPosition, 5);
assert.equal(formatStationLabel(move.toStation, move.toPosition), 'S5-P05');

writeUInt16LE(body, TO_STATION, 99);
writeUInt16LE(body, TO_POSITION, 0);
buildMoveJobBlock({
  jobNumber: 9999,
  fromStation: 99,
  fromPosition: 0,
  jobCode: 0x01,
}).forEach((byte, index) => {
  body[LOADER2 + index] = byte;
});
body[LOADER2 + 9] = 0x02;
body[LOADER2 + 10] = 0x11;
body[LOADER2 + 11] = 0x02;

const move9999 = parseMoveJobBlock(body, LOADER2, readLoaderCore(body));
assert.equal(formatJobNumber(move9999.jobNumber), 9999);
assert.equal(move9999.fromStation, 99);
assert.equal(move9999.toStation, 99);
assert.equal(move9999.toPosition, 0);
assert.equal(formatStationLabel(move9999.toStation, move9999.toPosition), 'S99-P00');

const misreadToStation = body[LOADER2 + 8] | (body[LOADER2 + 9] << 8);
const misreadToPosition = body[LOADER2 + 10] | (body[LOADER2 + 11] << 8);
assert.equal(misreadToStation, 513);
assert.equal(misreadToPosition, 529);
assert.notEqual(formatStationLabel(move9999.toStation, move9999.toPosition), 'S513-P529');

assert.equal(LOADER2, 160);

console.log('EMS status job layout tests passed.');
