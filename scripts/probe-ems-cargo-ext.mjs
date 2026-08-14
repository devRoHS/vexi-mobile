import { readFileSync } from 'node:fs';

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const hex = fixtures.match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const raw = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));

const BODY = 26;
const rd = (i) => raw[BODY + i] ?? 0;
const ru16 = (i) => rd(i) | (rd(i + 1) << 8);

const LOADER1 = 161 - BODY;
const CARGO_EXT = LOADER1 + 15;

console.log('loader1 core ends at body', LOADER1 + 14);
console.log('cargo ext @150-159:', Array.from({ length: 10 }, (_, i) => rd(CARGO_EXT + i).toString(16).padStart(2, '0')).join(' '));
console.log('chuck@150', rd(CARGO_EXT));
console.log('load@151', ru16(CARGO_EXT + 1));
console.log('unload@153', ru16(CARGO_EXT + 3));

// live-like snippet from field log (cargo area before move block)
const snippet = `
00 00 00 00 00 00 00 00 00 00 03 40 07 00 00 10 00 3F 00 00
0F 27 00 00 63 00 00 00 01 02 11 02
`.trim().split(/\s+/).map((x) => parseInt(x, 16));

console.log('\nIf ext starts with 03 40 07...');
console.log('chuck', snippet[10]);
console.log('load', snippet[11] | (snippet[12] << 8));
console.log('unload', snippet[13] | (snippet[14] << 8));
