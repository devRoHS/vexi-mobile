const example = `
16 16 16 16 02 00 50 02 30 00 00 01 15 00 12 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 6D 3B F5
`.trim().split(/\s+/).map((x) => parseInt(x, 16));

function calcCRC16CCITT(bytes, init = 0x0000) {
  let crc = init;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc;
}

for (const start of [0, 4]) {
  for (const end of [16, 18, 32, 35, example.length - 3]) {
    const slice = example.slice(start, end);
    const crc = calcCRC16CCITT(slice, 0);
    if (crc === 0x6d3b) {
      console.log('MATCH init0', start, end, slice.length);
    }
    const crcF = calcCRC16CCITT(slice, 0xffff);
    if (crcF === 0x6d3b) {
      console.log('MATCH initFFFF', start, end, slice.length);
    }
  }
}

// Brute init 0..ffff for slice 4..35
const body = example.slice(4, 35);
for (let init = 0; init <= 0xffff; init++) {
  if (calcCRC16CCITT(body, init) === 0x6d3b) {
    console.log('init hit', init.toString(16));
    break;
  }
}

console.log('body len', body.length, 'crc0', calcCRC16CCITT(body, 0).toString(16));
