function calcCrc16Ccitt(bytes) {
  let crc = 0x0000;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc & 0xffff;
}

function verifyCrc(bytes) {
  const payload = bytes.slice(4, bytes.length - 3);
  const expected = calcCrc16Ccitt(payload);
  const actual = (bytes[bytes.length - 3] << 8) | bytes[bytes.length - 2];
  return expected === actual;
}

import { readFileSync } from 'node:fs';
const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');

for (const name of ['SAMPLE_RX_HEX', 'SAMPLE_TX_HEX']) {
  const hex = fixtures.match(new RegExp(`${name}[\\s\\S]*?` + '`([^`]+)`'))[1];
  const bytes = hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
  const payload = bytes.slice(4, bytes.length - 3);
  const crc = calcCrc16Ccitt(payload);
  console.log(
    name,
    'len',
    bytes.length,
    'payload',
    payload.length,
    'calc',
    ((crc >> 8) & 0xff).toString(16),
    (crc & 0xff).toString(16),
    'verify',
    verifyCrc(bytes),
  );
}
