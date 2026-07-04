import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const catalogs = JSON.parse(
  readFileSync(join(__dirname, '../src/data/errorCodeCatalog.generated.json'), 'utf8'),
);

function parseErrorCodeDisplay(display) {
  const parts = display.split('-').map((part) => Number(part.trim()));
  if (parts.length < 2 || parts.some((value) => !Number.isFinite(value))) return null;
  const [major, minor, detail = 0] = parts;
  return { major, minor, detail, lookupKey: `${major}-${minor}`, display };
}

function resolveErrorCatalogKey(deviceType, abnormality = 'error') {
  if (deviceType === 'SRM' && abnormality === 'warning') return 'SRM_WARNING';
  return deviceType;
}

function resolveErrorCodeEntry(deviceType, errorCodeDisplay, abnormality = 'error') {
  const parsed = parseErrorCodeDisplay(errorCodeDisplay);
  if (!parsed) return null;
  return catalogs[resolveErrorCatalogKey(deviceType, abnormality)][parsed.lookupKey] ?? null;
}

assert.deepEqual(parseErrorCodeDisplay('11-18-1'), {
  major: 11,
  minor: 18,
  detail: 1,
  lookupKey: '11-18',
  display: '11-18-1',
});

const emsEntry = resolveErrorCodeEntry('EMS', '1-1-0');
assert.ok(emsEntry);
assert.match(emsEntry.title, /주행 인버터/);

const srmEntry = resolveErrorCodeEntry('SRM', '3-2-0');
assert.ok(srmEntry);
assert.match(srmEntry.title, /WCS 비상정지/);

const srmWarn = resolveErrorCodeEntry('SRM', '1-2-0', 'warning');
assert.ok(srmWarn);
assert.match(srmWarn.title, /포크 중심/);

assert.ok(Object.keys(catalogs.EMS).length > 100);
assert.ok(Object.keys(catalogs.SRM).length > 100);

console.log('Error code catalog tests passed.');
