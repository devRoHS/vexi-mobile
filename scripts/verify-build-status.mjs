const PREAMBLE = [0x16, 0x16, 0x16, 0x16];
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

function writeUInt16LE(v) {
  return [v & 0xff, (v >> 8) & 0xff];
}

function buildStatus(dstIndex) {
  const data = new Array(19).fill(0);
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    ...writeUInt16LE(0x0030),
    ...writeUInt16LE(1),
    ...writeUInt16LE(0x0015),
    ...writeUInt16LE(0x0012),
  ];
  const body = [...PREAMBLE, ...header, ...data];
  const crc = crcCcitt16(body, PREAMBLE_SIZE, body.length);
  return [...body, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

for (const id of [1, 2]) {
  const pkt = buildStatus(id);
  const hex = pkt.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  const crc = crcCcitt16(pkt, 4, pkt.length - 3);
  console.log('dst', id, 'crc', crc.toString(16), hex.slice(-20));
}
