import { readFileSync } from 'node:fs';

const hex = readFileSync('src/protocol/fixtures.ts', 'utf8').match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const rx = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));

for (const value of [2433, 35, 6720, 0x1a90]) {
  for (let i = 0; i < rx.length - 1; i += 1) {
    const word = rx[i] | (rx[i + 1] << 8);
    if (word === value) {
      console.log(`value ${value} at byte ${i}, mapWord ${((i - 32) / 2).toFixed(1)}`);
    }
  }
}
