/** Rev.92 프레임 + CRC-16 CCITT(init 0) 로 fixtures hex 생성 */
import { writeFileSync } from 'node:fs';

const OLD_RX = `
16 16 16 16 50 01 02 00 CF 00 00 80 A7 01 30 00 00 30 10 26 06 08 46 03 28 6A 45 31 33 33 39 38
05 01 00 00 00 00 00 00 00 00 00 00 00 00 01 00 00 03 00 00 01 00 26 01 00 00 01 00 00 02 00 02
10 00 00 90 1A 00 00 F4 01 03 02 01 01 3C 00 C4 09 01 01 00 00 00 00 00 00 00 00 00 10 01 81 09 00 00
00 80 09 00 00 F4 01 03 02 01 01 3C 00 C4 09 01 01 00 00 00 00 00 00 00 00 00 10 01 81 09 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 03 00 00 00 F0 10 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 05 00 60 80 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 11 00 00 55 00 00 00 20 0A 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 03 97 00 00 00 00 00 00 00 00 2C 1C F5
`.trim().split(/\s+/).map((x) => parseInt(x, 16));

const PREAMBLE_SIZE = 4;

function crcCcitt16(bytes, start, end) {
  let crc = 0x0000;
  for (let i = start; i < end; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

function writeUInt16LE(value) {
  return [value & 0xff, (value >> 8) & 0xff];
}

function writeUInt16BE(value) {
  return [(value >> 8) & 0xff, value & 0xff];
}

function toHex(bytes) {
  return bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
}

// 구형 프레임 map 영역 (offset 32 ~ CRC 전)
const mapData = OLD_RX.slice(32, OLD_RX.length - 3);

const eqId = 1;
const header = [
  0x50, eqId, // SRC: EMS
  0x02, 0x00, // DST: GUI
  ...writeUInt16LE(0x8030), // 응답 + 상태조회
  ...writeUInt16BE(1), // Sequence (BE)
  ...writeUInt16LE(0),
  ...writeUInt16LE(mapData.length),
];

const body = [...Array(4).fill(0x16), ...header, ...mapData];
const crc = crcCcitt16(body, PREAMBLE_SIZE, body.length);
const rx = [...body, (crc >> 8) & 0xff, crc & 0xff, 0xf5];

console.log('RX length', rx.length);
console.log('RX CRC valid', crcCcitt16(rx, PREAMBLE_SIZE, rx.length - 3) === ((rx[rx.length - 3] << 8) | rx[rx.length - 2]));

const tx = `
16 16 16 16 02 00 50 02 30 00 00 01 15 00 12 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 6D 3B F5
`.trim().split(/\s+/).map((x) => parseInt(x, 16));

console.log('TX length', tx.length);
console.log('TX CRC', crcCcitt16(tx, PREAMBLE_SIZE, tx.length - 3).toString(16));

console.log('\nSAMPLE_TX_HEX:\n', toHex(tx));
console.log('\nSAMPLE_RX_HEX (first 80 bytes):\n', toHex(rx.slice(0, 80)));
console.log('...');
console.log(toHex(rx.slice(-10)));

const rxLines = [];
const rxTokens = toHex(rx).split(' ');
for (let i = 0; i < rxTokens.length; i += 16) {
  rxLines.push(rxTokens.slice(i, i + 16).join(' '));
}
writeFileSync('scripts/rx-hex.txt', rxLines.join('\n'));
console.log('\nWrote scripts/rx-hex.txt');
