import { readFileSync } from 'node:fs';

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const hex = fixtures.match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const rx = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
const BODY = 26;
const rd = (o) => rx[BODY + o] ?? 0;
const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);

console.log('body len', rx.length - BODY - 3);
console.log('current station', ru16(49), 'position', ru16(51));
console.log('dest station', ru16(57));

// scan for plausible job blocks (status 0-4, job codes 0x01,0x02,0x03,0x15)
for (let o = 133; o < 280; o += 1) {
  const status = rd(o);
  const code = rd(o + 1);
  if ([0, 1, 2, 3, 4].includes(status) && [0, 0x01, 0x02, 0x03, 0x15, 0x17].includes(code)) {
    console.log(`candidate@${o}: status=${status} code=0x${code.toString(16)} job=${ru32(o + 6)} from=${ru32(o + 10)} to=${ru32(o + 14)} step=${rd(o + 18)}`);
  }
}

// D7601 word index 101 from map start = byte 202
console.log('byte202 u32', ru32(202), 'u16@202', ru16(202));
