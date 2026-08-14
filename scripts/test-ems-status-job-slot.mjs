import assert from 'node:assert/strict';

const BODY_OFFSET = 26;
const LOADER1 = 161 - BODY_OFFSET;
const LOADER2 = LOADER1 + 20 + 5;
const BLOCK_SIZE = 15;
const PROCESS_STATUS = 174 - BODY_OFFSET;
const PROCESS_STEP = 175 - BODY_OFFSET;

function writeSharedStatus(body, processStatus, processStep) {
  body[PROCESS_STATUS] = processStatus;
  body[PROCESS_STEP] = processStep;
}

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

function buildJobBlock({ jobNumber, fromStation, fromPosition, jobCode, processStatus, processStep }) {
  const block = new Array(BLOCK_SIZE).fill(0);
  writeUInt32LE(block, 0, jobNumber);
  writeUInt16LE(block, 4, fromStation);
  writeUInt16LE(block, 6, fromPosition);
  block[8] = jobCode;
  block[13] = processStatus;
  block[14] = processStep;
  return block;
}

function isActiveLoaderTask(task) {
  return task.jobNumber !== 0 || task.jobCode !== 0 || task.processStatus !== 0 || task.processStep !== 0;
}

function isCargoJobCode(code) {
  return code === 0x02 || code === 0x03 || code === 0x15 || code === 0x17;
}

function isMoveJobCode(code) {
  return code === 0x01 || code === 0x04;
}

function isLoaderSlotActive(task, kind) {
  if (!isActiveLoaderTask(task)) return false;
  if (task.jobCode === 0) return true;
  if (kind === 'cargo') return isCargoJobCode(task.jobCode) || !isMoveJobCode(task.jobCode);
  return isMoveJobCode(task.jobCode) || !isCargoJobCode(task.jobCode);
}

function parseJobBlock(body, base) {
  const rd = (o) => body[base + o] ?? 0;
  const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
  const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);
  return {
    jobNumber: ru32(0),
    jobCode: rd(8),
    processStatus: body[PROCESS_STATUS] ?? 0,
    processStep: body[PROCESS_STEP] ?? 0,
  };
}

const body = new Array(200).fill(0);

buildJobBlock({
  jobNumber: 0,
  fromStation: 0,
  fromPosition: 0,
  jobCode: 0,
  processStatus: 2,
  processStep: 0x13,
}).forEach((byte, index) => {
  body[LOADER1 + index] = byte;
});
writeSharedStatus(body, 2, 0x13);

const task = parseJobBlock(body, LOADER1);
assert.equal(isLoaderSlotActive(task, 'cargo'), true, 'processStatus-only cargo slot should stay active');

buildJobBlock({
  jobNumber: 0x00000b35,
  fromStation: 0,
  fromPosition: 0,
  jobCode: 0x01,
  processStatus: 2,
  processStep: 0x11,
}).forEach((byte, index) => {
  body[LOADER2 + index] = byte;
});
writeSharedStatus(body, 2, 0x11);

const moveTask = parseJobBlock(body, LOADER2);
assert.equal(isLoaderSlotActive(moveTask, 'move'), true);

console.log('EMS status job slot activity tests passed.');
