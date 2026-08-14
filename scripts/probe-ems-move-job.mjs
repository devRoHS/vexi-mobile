import { readFileSync } from 'node:fs';

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const hex = fixtures.match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const raw = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));

const BODY = 26;
const rd = (rawBytes, i) => rawBytes[BODY + i] ?? 0;
const ru16 = (rawBytes, i) => rd(rawBytes, i) | (rd(rawBytes, i + 1) << 8);
const ru32 = (rawBytes, i) =>
  rd(rawBytes, i) | (rd(rawBytes, i + 1) << 8) | (rd(rawBytes, i + 2) << 16) | (rd(rawBytes, i + 3) << 24);

function parseBlock(rawBytes, base) {
  return {
    job: ru32(rawBytes, base),
    fromS: ru16(rawBytes, base + 4),
    fromP: ru16(rawBytes, base + 6),
    toS: ru16(rawBytes, base + 8),
    toP: ru16(rawBytes, base + 10),
    code: rd(rawBytes, base + 12),
    status: rd(rawBytes, base + 13),
    step: rd(rawBytes, base + 14),
  };
}

function formatJob(n) {
  const low = n & 0xffff;
  return low > 0 ? low : n;
}

function formatStation(station, position) {
  if (station <= 0 && position <= 0) return 'S0-P0';
  if (position > 0) return `S${station}-P${position}`;
  return `S${station}-P${station}`;
}

const LOADER1 = 161 - BODY;
const LOADER2 = 176 - BODY;
const LOADER2_ALT = 160;

function writeJobBlock(rawBytes, base, { job, toS, toP, code = 0x01, status = 2, step = 0x11 }) {
  const out = [...rawBytes];
  const w32 = (o, v) => {
    out[BODY + base + o] = v & 0xff;
    out[BODY + base + o + 1] = (v >> 8) & 0xff;
    out[BODY + base + o + 2] = (v >> 16) & 0xff;
    out[BODY + base + o + 3] = (v >> 24) & 0xff;
  };
  const w16 = (o, v) => {
    out[BODY + base + o] = v & 0xff;
    out[BODY + base + o + 1] = (v >> 8) & 0xff;
  };
  w32(0, job);
  w16(8, toS);
  w16(10, toP);
  out[BODY + base + 12] = code;
  out[BODY + base + 13] = status;
  out[BODY + base + 14] = step;
  return out;
}

function report(label, rawBytes, parseBase) {
  const task = parseBlock(rawBytes, parseBase);
  console.log(label, `job=${formatJob(task.job)}`, `TO=${formatStation(task.toS, task.toP)}`);
}

console.log('loader1@135', parseBlock(raw, LOADER1));
console.log('loader2@150', parseBlock(raw, LOADER2));
console.log('loader2@160', parseBlock(raw, LOADER2_ALT));

for (const blockBase of [150, 160]) {
  const patched = writeJobBlock(raw, blockBase, { job: 9999, toS: 99, toP: 0 });
  report(`written@${blockBase} parse@150`, patched, LOADER2);
  report(`written@${blockBase} parse@160`, patched, LOADER2_ALT);
}
