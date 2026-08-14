import assert from 'node:assert/strict';

import {
  getEquipmentIp,
  getUdpPort,
  getUnitCountLimit,
  MAX_UNITS,
  formatConnectionTarget,
  formatConnectionTargetForMode,
  lookupApProfile,
  getRelayConnectionTarget,
  getRelayPort,
  getRelayLineSlotUnitCount,
  RELAY_PORT_BASE,
} from '../src/config/network.ts';
import { getRelaySite } from '../src/config/relaySites.ts';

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

assert.equal(RELAY_PORT_BASE, 20080);
assert.equal(getRelayPort({ portBase: RELAY_PORT_BASE }, 1), 20081);
assert.equal(getRelayPort({ portBase: RELAY_PORT_BASE }, 12), 20092);

const pcrGt = getRelaySite('pcr-gt');
assert.equal(pcrGt?.serverExternalIp, '10.1.237.37');
assert.equal(pcrGt?.lineSlots.length, 12);
assert.equal(pcrGt?.natConfigured, true);
assert.equal(getRelayLineSlotUnitCount('pcr-gt', 1), 3);
assert.equal(getRelayLineSlotUnitCount('pcr-gt', 3), 3);

const tbrGt = getRelaySite('tbr-gt');
assert.equal(tbrGt?.serverExternalIp, '10.1.237.52');
assert.equal(tbrGt?.lineSlots.length, 7);

const relayTarget = getRelayConnectionTarget('pcr-gt', 3, 2);
assert.equal(relayTarget?.ip, '10.1.237.37');
assert.equal(relayTarget?.port, 20083);
assert.equal(relayTarget?.lineLabel, '300(C)');
assert.equal(relayTarget?.unitNumber, 2);

assert.equal(
  formatConnectionTargetForMode('relay', 'EMS', 1, 'tbr-gt', 1),
  'TBR GT · NG · 1호기 · 10.1.237.52:20081 (dst 1)',
);
assert.equal(
  formatConnectionTargetForMode('device', 'EMS', 2),
  '192.168.100.102:9000 (2호기)',
);

console.log('Network config tests passed.');
