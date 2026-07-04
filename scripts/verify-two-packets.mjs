const packets = [
  {
    name: 'packet1 (expected CRC 6B 57)',
  hex: '16 16 16 16 02 00 50 02 2F 00 00 00 20 00 30 00 DD 17 30 6A 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 6B 57 F5',
    expectedCrc: 0x6b57,
  },
  {
    name: 'packet2 (expected CRC 6D 3B)',
    hex: '16 16 16 16 02 00 50 02 30 00 00 01 15 00 12 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 6D 3B F5',
    expectedCrc: 0x6d3b,
  },
];

function calcCRC16CCITT(bytes, start, end, init = 0x0000) {
  let crc = init;
  for (let i = start; i < end; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

for (const pkt of packets) {
  const bytes = pkt.hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
  const crcEnd = bytes.length - 3;
  const actualCrc = (bytes[crcEnd] << 8) | bytes[crcEnd + 1];
  const calcFrom4 = calcCRC16CCITT(bytes, 4, crcEnd, 0x0000);
  const calcFrom0 = calcCRC16CCITT(bytes, 0, crcEnd, 0x0000);
  const calcFrom4FFFF = calcCRC16CCITT(bytes, 4, crcEnd, 0xffff);

  console.log(`\n=== ${pkt.name} ===`);
  console.log('total bytes:', bytes.length);
  console.log('CRC range [4..', crcEnd, ') length:', crcEnd - 4);
  console.log('bytes at CRC:', bytes[crcEnd].toString(16), bytes[crcEnd + 1].toString(16));
  console.log('expected CRC:', pkt.expectedCrc.toString(16).toUpperCase());
  console.log('calc init=0 from byte 4:', calcFrom4.toString(16).toUpperCase(), calcFrom4 === pkt.expectedCrc ? 'MATCH' : 'NO');
  console.log('calc init=0 from byte 0:', calcFrom0.toString(16).toUpperCase(), calcFrom0 === pkt.expectedCrc ? 'MATCH' : 'NO');
  console.log('calc init=FFFF from byte 4:', calcFrom4FFFF.toString(16).toUpperCase(), calcFrom4FFFF === pkt.expectedCrc ? 'MATCH' : 'NO');
  console.log('actual CRC in packet:', actualCrc.toString(16).toUpperCase(), actualCrc === pkt.expectedCrc ? 'MATCH' : 'NO');
}
