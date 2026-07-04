import { readFileSync } from 'node:fs';

const hex = readFileSync('src/protocol/fixtures.ts', 'utf8').match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const rx = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));

for (let i = 32; i < rx.length - 3; i += 1) {
  if (rx[i] === 35 || rx[i] === 0x23) {
    console.log('byte 35 at', i, 'mapWord', (i - 32) / 2);
  }
}
