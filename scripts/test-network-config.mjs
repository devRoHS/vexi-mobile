import assert from 'node:assert/strict';

import {
  getEquipmentIp,
  getUdpPort,
  getUnitCountLimit,
  MAX_UNITS,
  formatConnectionTarget,
  lookupApProfile,
} from '../src/config/network.ts';

assert.equal(getUdpPort('EMS'), 9000);
assert.equal(getUdpPort('RTV'), 9000);
assert.equal(getUdpPort('SRM'), 11000);

assert.equal(getEquipmentIp('EMS', 1), '192.168.100.101');
assert.equal(getEquipmentIp('EMS', 3), '192.168.100.103');
assert.equal(getEquipmentIp('RTV', 2), '192.168.100.102');
assert.equal(getEquipmentIp('SRM', 1), '192.168.10.11');
assert.equal(getEquipmentIp('SRM', 5), '192.168.10.11');

assert.equal(MAX_UNITS.SRM, 1);
assert.equal(MAX_UNITS.RTV, 2);

assert.equal(formatConnectionTarget('EMS', 2), '192.168.100.102:9000 (2호기)');
assert.equal(formatConnectionTarget('SRM', 1), '192.168.10.11:11000');

assert.equal(getUnitCountLimit('EMS', null), MAX_UNITS.EMS);
assert.equal(getUnitCountLimit('EMS', 'SR50H-G01-AP01'), 3);
assert.equal(getUnitCountLimit('EMS', 'SR150H-S10-AP01'), 11);
assert.equal(getUnitCountLimit('EMS', 'RTV-LI-BELT1-AP01'), MAX_UNITS.EMS);
assert.equal(getUnitCountLimit('RTV', null), 2);
assert.equal(getUnitCountLimit('RTV', 'RTV-SY-BF12-AP01'), 2);

const g01 = lookupApProfile('SR50H-G01-AP01');
assert.equal(g01?.unitCount, 3);
assert.equal(g01?.type, 'EMS');

console.log('Network config tests passed.');
