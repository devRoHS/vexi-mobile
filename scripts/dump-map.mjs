import { readFileSync } from 'node:fs';

const hex = readFileSync('src/protocol/fixtures.ts', 'utf8').match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const rx = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
const map = rx.slice(32, rx.length - 3);

const word = (i) => map[i * 2] | (map[i * 2 + 1] << 8);
const dword = (i) => word(i) | (word(i + 1) << 16);

for (let i = 18; i <= 36; i += 1) {
  console.log(`word ${7500 + i} (idx ${i}): 0x${word(i).toString(16).padStart(4, '0')} / ${word(i)}`);
}

console.log('dword travel@20', dword(20));
console.log('dword lift@22', dword(22));
console.log('dword travel dest@30', dword(30));
