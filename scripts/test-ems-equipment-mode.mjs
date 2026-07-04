import assert from 'node:assert/strict';

function readModeFlags(status) {
  const byte = status.equipmentModeByte ?? 0;
  if (byte !== 0) {
    return {
      auto: (byte & (1 << 0)) !== 0,
      manual: (byte & (1 << 1)) !== 0,
      force: (byte & (1 << 2)) !== 0,
      setup: (byte & (1 << 3)) !== 0,
    };
  }
  const state = status.equipmentState ?? '';
  return {
    auto: state === '자동' || status.operationMode === 'Auto',
    manual: state === '수동' || status.operationMode === 'Manual',
    setup:
      state === '셋업모드1' ||
      state === '셋업모드2' ||
      status.setupModeActive === true ||
      status.operationMode === 'Setup',
    force:
      state === '강제모드' ||
      state === '셋업모드2' ||
      status.forceModeActive === true ||
      status.operationMode === 'Force',
  };
}

function resolveEquipmentState(status) {
  if (!status) return '-';
  const flags = readModeFlags(status);
  if (flags.setup && flags.force) return '셋업모드2';
  if (flags.setup) return '셋업모드1';
  if (flags.force) return '강제모드';
  if (flags.manual) return '수동';
  if (flags.auto) return '자동';
  return status.equipmentState ?? '-';
}

const fromByte = { equipmentModeByte: 0b0000_1100 };
assert.equal(resolveEquipmentState(fromByte), '셋업모드2');
assert.equal(readModeFlags(fromByte).setup, true);
assert.equal(readModeFlags(fromByte).force, true);

const fromStateOnly = {
  equipmentModeByte: 0,
  equipmentState: '셋업모드2',
  operationMode: 'Setup',
};
assert.equal(resolveEquipmentState(fromStateOnly), '셋업모드2');
assert.equal(readModeFlags(fromStateOnly).setup, true);
assert.equal(readModeFlags(fromStateOnly).force, true);

const setup1 = { equipmentModeByte: 0b0000_1000 };
assert.equal(resolveEquipmentState(setup1), '셋업모드1');
assert.equal(readModeFlags(setup1).force, false);

console.log('EMS equipment mode tests passed.');
