import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_SIZE = 855;
const DATA_START = 15;

const header = [
  0x16, 0x16, 0x16, 0x16,
  0x40, 0x01, 0x02, 0x00, 0x64, 0x00, 0x00, 0x80, 0x58, 0x03, 0x94,
  0x00, 0x01,
  0x00, 0x00, 0x00, 0x00,
  ...new Array(10).fill(0),
  0xa2, 0x03, 0x00, 0x00,
  0xe0, 0xc9, 0x00, 0x00,
  0x00,
  0x00, 0x00, 0x00, 0x00,
  0x00,
  0x00, 0x00, 0x00, 0x00,
  ...new Array(20).fill(0),
  0x16,
];

const positions = [
  0x00000413, 0x00000af4, 0x0000100e, 0x000017f5, 0x00001fdf, 0x00002ba2, 0x000047eb, 0x0000558c,
  0x00005d86, 0x0000657e, 0x00006d66, 0x00007e06, 0x0000839c, 0x00009f54, 0x0000a74a, 0x0000a92d,
  0x0000af43, 0x0000b1c6, 0x0000b731, 0x0000bf34, 0x0000c43d, 0x0000c956,
];

for (const value of positions) {
  header.push(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff);
}

const bodyEnd = DATA_START + DATA_SIZE;
while (header.length < bodyEnd) {
  header.push(0);
}

function calcCrc16Ccitt(bytes) {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

const crcPayload = header.slice(4);
const crc = calcCrc16Ccitt(crcPayload);
header.push((crc >> 8) & 0xff, crc & 0xff, 0xf5);

const hex = header.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'rtv-position-read-rx.hex'), `${hex}\n`);
console.log('bytes', header.length, 'crc', crc.toString(16));
