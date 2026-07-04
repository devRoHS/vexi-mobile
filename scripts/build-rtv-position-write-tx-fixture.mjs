import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_SIZE = 855;
const DATA_START = 15;

const body = [
  0x00, 0x01,
  0x00, 0x00, 0x00, 0x00,
  ...new Array(10).fill(0),
  0x6e, 0x05, 0x00, 0x00,
  0x70, 0x94, 0x00, 0x00,
  0x00,
  0x00, 0x00, 0x00, 0x00,
  0x00,
  0x00, 0x00, 0x00, 0x00,
  ...new Array(20).fill(0),
  0x0b,
];

const positions = [
  0x0000157a, 0x00001962, 0x00001f0f, 0x000023d8, 0x00003f19, 0x000049e6, 0x000075e2,
  0x00007d81, 0x00007f6f, 0x00008807, 0x0000942e,
];

for (const value of positions) {
  body.push(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff);
}

while (body.length < DATA_SIZE) {
  body.push(0);
}

const header = [
  0x16, 0x16, 0x16, 0x16,
  0x02, 0x00, 0x40, 0x01, 0x72, 0x00, 0x00, 0x00,
  0x58, 0x03,
  0x95,
  ...body,
];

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

const crc = calcCrc16Ccitt(header.slice(4));
header.push((crc >> 8) & 0xff, crc & 0xff, 0xf5);

const hex = header.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'rtv-position-write-tx.hex'), `${hex}\n`);
console.log('bytes', header.length, 'crc', crc.toString(16), 'data@15', header[DATA_START]);
