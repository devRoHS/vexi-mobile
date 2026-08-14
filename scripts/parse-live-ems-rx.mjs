import { readFileSync } from 'node:fs';

const log = readFileSync(
  'C:/Users/SAMSUNG/.cursor/projects/c-Users-SAMSUNG-vexi-mobile/agent-tools/567967f8-d53a-4306-b0f5-6583024ac78d.txt',
  'utf8',
);
const line = log.split('\n').find((l) => l.includes('[VEXI RX]') && l.includes('EMS-1') === false && l.includes('16 16 16 16 50'));
const next = log.split('\n')[log.split('\n').indexOf(line) + 1];
const raw = next.trim().split(/\s+/).map((x) => parseInt(x, 16));
const B = 26;
const rd = (i) => raw[B + i] ?? 0;
const ru16 = (i) => rd(i) | (rd(i + 1) << 8);
const ru32 = (i) => rd(i) | (rd(i + 1) << 8) | (rd(i + 2) << 16) | (rd(i + 3) << 24);

console.log('packet len', raw.length);

function dump(from, to) {
  for (let i = from; i <= to; i++) {
    console.log(`body ${i} abs ${B + i}: 0x${rd(i).toString(16).padStart(2, '0')} (${rd(i)})`);
  }
}

const L1 = 135;
console.log('\n=== loader1 @135 ===');
console.log({
  job: ru32(L1),
  fmt: ru32(L1) & 0xffff,
  fromS: ru16(L1 + 4),
  fromP: ru16(L1 + 6),
  toS: ru16(L1 + 8),
  toP: ru16(L1 + 10),
  code: rd(L1 + 12),
  status: rd(L1 + 13),
  step: rd(L1 + 14),
});

console.log('\n=== 150-189 ===');
dump(150, 189);

// scan for 0x15 job code nearby
for (let o = 120; o < 220; o++) {
  if (rd(o + 12) === 0x15 && (ru32(o) & 0xffff) > 0) {
    console.log(`cargo candidate@${o}`, {
      job: ru32(o) & 0xffff,
      fromS: ru16(o + 4),
      toS: ru16(o + 8),
      chuckAt150: rd(o + 15),
      chuckAtExt: rd(150),
    });
  }
}

// search chuck-like byte 3 or 0x3f near job blocks
for (let o = 145; o < 200; o++) {
  if (rd(o) === 0x03 && rd(o + 1) === 0x40) {
    console.log(`found 03 40 at body ${o}`);
  }
}
