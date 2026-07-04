import assert from 'node:assert/strict';

const BODY_OFFSET = 26;
const LOADER1 = 161 - BODY_OFFSET; // 절대 161
const LOADER2 = LOADER1 + 15; // 절대 176
const BLOCK_SIZE = 15;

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

function buildJobBlock({ jobNumber, fromStation, fromPosition, toStation, toPosition, jobCode, processStatus, processStep }) {
  const block = new Array(BLOCK_SIZE).fill(0);
  writeUInt32LE(block, 0, jobNumber);
  writeUInt16LE(block, 4, fromStation);
  writeUInt16LE(block, 6, fromPosition);
  writeUInt16LE(block, 8, toStation);
  writeUInt16LE(block, 10, toPosition);
  block[12] = jobCode;
  block[13] = processStatus;
  block[14] = processStep;
  return block;
}

function parseJobBlock(body, base) {
  const rd = (o) => body[base + o] ?? 0;
  const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
  const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);
  return {
    jobNumber: ru32(0),
    fromStation: ru16(4),
    fromPosition: ru16(6),
    toStation: ru16(8),
    toPosition: ru16(10),
    jobCode: rd(12),
    processStatus: rd(13),
    processStep: rd(14),
  };
}

function formatJobNumber(jobNumber) {
  const low = jobNumber & 0xffff;
  return low > 0 ? low : jobNumber;
}

const body = new Array(200).fill(0);

buildJobBlock({
  jobNumber: 0x00000abf,
  fromStation: 3,
  fromPosition: 3,
  toStation: 18,
  toPosition: 18,
  jobCode: 0x15,
  processStatus: 2,
  processStep: 0x13,
}).forEach((byte, index) => {
  body[LOADER1 + index] = byte;
});

buildJobBlock({
  jobNumber: 0x00000b35,
  fromStation: 0,
  fromPosition: 0,
  toStation: 5,
  toPosition: 5,
  jobCode: 0x01,
  processStatus: 2,
  processStep: 0x11,
}).forEach((byte, index) => {
  body[LOADER2 + index] = byte;
});

const task1 = parseJobBlock(body, LOADER1);
assert.equal(formatJobNumber(task1.jobNumber), 2751);
assert.equal(task1.jobCode, 0x15);
assert.equal(task1.processStatus, 2);
assert.equal(task1.processStep, 0x13);
assert.equal(task1.fromStation, 3);
assert.equal(task1.toStation, 18);

const task2 = parseJobBlock(body, LOADER2);
assert.equal(formatJobNumber(task2.jobNumber), 2869);
assert.equal(task2.jobCode, 0x01);
assert.equal(task2.toStation, 5);

console.log('EMS status job layout tests passed.');
