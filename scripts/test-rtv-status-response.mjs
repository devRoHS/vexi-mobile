import assert from 'node:assert/strict';

/** RTV 1호기 상태조회 응답 샘플 (일부) */
const RTV_RX_SAMPLE = `
16 16 16 16 40 01 02 00 05 00 00 80 EB 01 30 00 00 30 27 26 05 11 F8 E4 42 6A
45 31 33 33 39 38 01 01 00 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 01 11 00 00 00 00 00 00 08 00 08 00
03 05 00 00 00 00 00 00 01 00 00 00 08 00 08 00 00 00 00 00 00 00 00 00 03 04 00
24 77 00 00 70 94 00 00 00 00 02 01 00 01 00 00 00 00 00 10 05 00 00 80 7D 00 00
00 00 81 7D 00 00 00 00 08 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 10 00 00 00 00 00 00 40 9A C0 04 00 20 00 00 00
00 00 00 80 11 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 BA C4 F5
`.replace(/\s+/g, ' ').trim();

const PREAMBLE_SIZE = 4;
const BODY = 26;

function readByte(raw, index) {
  return raw[index] ?? 0;
}

function readUInt16LE(raw, index) {
  return readByte(raw, index) | (readByte(raw, index + 1) << 8);
}

function readUInt32LE(raw, index) {
  return (
    readByte(raw, index) |
    (readByte(raw, index + 1) << 8) |
    (readByte(raw, index + 2) << 16) |
    (readByte(raw, index + 3) << 24)
  ) >>> 0;
}

function hasBit(value, bit) {
  return (value & (1 << bit)) !== 0;
}

function isRev92StatusQueryResponse(raw) {
  return (
    raw.length >= BODY + 20 &&
    raw[0] === 0x16 &&
    raw[3] === 0x16 &&
    raw[raw.length - 1] === 0xf5 &&
    (readByte(raw, 11) & 0x80) !== 0 &&
    readByte(raw, 14) === 0x30
  );
}

function isRtvStatusResponse(raw) {
  return isRev92StatusQueryResponse(raw) && readByte(raw, 4) === 0x40;
}

function parseRtvSample(raw) {
  const body = BODY;
  const b = (offset) => readByte(raw, body + offset);
  const u16 = (offset) => readUInt16LE(raw, body + offset);
  const u32 = (offset) => readUInt32LE(raw, body + offset);
  const project = Buffer.from(raw.slice(body, body + 6)).toString('ascii').trim();

  return {
    project,
    mode: b(37),
    status1: b(38),
    status2: b(39),
    feeding1Station: u16(45),
    feeding1Position: u16(47),
    travelPos: u32(99),
    travelDest: u32(105),
    section: b(73),
    startPos: u32(76),
    endPos: u32(80),
  };
}

const raw = RTV_RX_SAMPLE.split(' ').map((token) => parseInt(token, 16));

assert.equal(isRtvStatusResponse(raw), true);
assert.equal(readByte(raw, 4), 0x40);
assert.equal(readByte(raw, 5), 0x01);
assert.equal(readByte(raw, 14), 0x30);

const parsed = parseRtvSample(raw);
assert.equal(parsed.project, 'E13398');
assert.equal(parsed.mode, 0x01);
assert.equal(parsed.status1, 0x11);
assert.equal(hasBit(parsed.status1, 0), true, 'start ON');
assert.equal(hasBit(parsed.status1, 4), true, 'inverter connected');
assert.equal(parsed.feeding1Station, 8);
assert.equal(parsed.feeding1Position, 8);
assert.equal(parsed.travelPos, 0x7d80);
assert.equal(parsed.travelDest, 0x7d81);
assert.equal(parsed.section, 3);
assert.equal(parsed.startPos, 0x7724);
assert.equal(parsed.endPos, 0x9470);
assert.equal(hasBit(parsed.status1, 0), true, 'work request / start bit');

function resolveEquipmentModeFromByte(modeByte) {
  const hasBit = (value, bit) => (value & (1 << bit)) !== 0;
  const isAuto = hasBit(modeByte, 0);
  const isManual = hasBit(modeByte, 1);
  const isForce = hasBit(modeByte, 2);
  const isSetup = hasBit(modeByte, 3);
  if (isForce && isSetup) return '셋업모드2';
  if (isSetup) return '셋업모드1';
  if (isForce) return '강제모드';
  if (isManual) return '수동';
  if (isAuto) return '자동';
  return '-';
}

assert.equal(resolveEquipmentModeFromByte(0x01), '자동');
assert.equal(resolveEquipmentModeFromByte(0x02), '수동');
assert.equal(resolveEquipmentModeFromByte(0x08), '셋업모드1');
assert.equal(resolveEquipmentModeFromByte(0x0c), '셋업모드2');

function resolveRtvFeedingOperationState(statusByte) {
  const bit = (value, b) => (value & (1 << b)) !== 0;
  if (!bit(statusByte, 0)) return { display: '정지', active: false };
  return { display: bit(statusByte, 3) ? '우측 동작' : '좌측 동작', active: true };
}

const feeding1Status1 = readByte(raw, 137);
assert.equal(feeding1Status1, 0x08);
assert.deepEqual(resolveRtvFeedingOperationState(feeding1Status1), {
  display: '정지',
  active: false,
});
assert.deepEqual(resolveRtvFeedingOperationState(0x01), {
  display: '좌측 동작',
  active: true,
});
assert.deepEqual(resolveRtvFeedingOperationState(0x09), {
  display: '우측 동작',
  active: true,
});

function resolveRtvControlPanelSwitch(status2) {
  return (status2 & (1 << 6)) !== 0 ? '수동설정' : '자동설정';
}

assert.equal(readByte(raw, 65), parsed.status2);
assert.equal(resolveRtvControlPanelSwitch(parsed.status2), '자동설정');
assert.equal(resolveRtvControlPanelSwitch(parsed.status2 | (1 << 6)), '수동설정');

console.log('RTV status response tests passed.');
