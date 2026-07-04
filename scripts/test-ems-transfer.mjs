import assert from 'node:assert/strict';

const PREAMBLE = [0x16, 0x16, 0x16, 0x16];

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

function buildTransferPacket(dstIndex, sequence, data) {
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    (data.length + 1) & 0xff,
    ((data.length + 1) >> 8) & 0xff,
    0x41,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

function buildTransferData({
  jobCode,
  options = 0,
  jobNumber,
  fromStation,
  toStation,
  chuckingWidth = 0,
  loadingHeight = 0,
  unloadingHeight = 0,
}) {
  const data = new Array(23).fill(0);
  data[0] = jobCode;
  data[1] = options;
  data[6] = jobNumber & 0xff;
  data[7] = (jobNumber >> 8) & 0xff;
  data[8] = (jobNumber >> 16) & 0xff;
  data[9] = (jobNumber >> 24) & 0xff;
  data[10] = fromStation & 0xff;
  data[11] = (fromStation >> 8) & 0xff;
  data[12] = (fromStation >> 16) & 0xff;
  data[13] = (fromStation >> 24) & 0xff;
  data[14] = toStation & 0xff;
  data[15] = (toStation >> 8) & 0xff;
  data[16] = (toStation >> 16) & 0xff;
  data[17] = (toStation >> 24) & 0xff;
  data[18] = chuckingWidth;
  data[19] = loadingHeight & 0xff;
  data[20] = (loadingHeight >> 8) & 0xff;
  data[21] = unloadingHeight & 0xff;
  data[22] = (unloadingHeight >> 8) & 0xff;
  return data;
}

const EXAMPLES = [
  {
    name: 'station transfer ST2→ST7',
    hex: '16 16 16 16 02 00 50 02 73 00 00 00 18 00 41 15 00 00 00 00 00 1F 00 01 00 02 00 00 00 07 00 00 00 00 00 00 00 00 C9 E0 F5',
    build: () => {
      const data = buildTransferData({
        jobCode: 0x15,
        jobNumber: 0x0001001f,
        fromStation: 2,
        toStation: 7,
      });
      return buildTransferPacket(2, 0x73, data);
    },
  },
  {
    name: 'move to ST18',
    hex: '16 16 16 16 02 00 50 02 5E 00 00 00 18 00 41 01 00 00 00 00 00 23 00 01 00 00 00 00 00 12 00 00 00 00 00 00 00 00 6A B1 F5',
    build: () => {
      const data = buildTransferData({
        jobCode: 0x01,
        jobNumber: 0x00010023,
        fromStation: 0,
        toStation: 18,
      });
      return buildTransferPacket(2, 0x5e, data);
    },
  },
];

for (const sample of EXAMPLES) {
  const built = sample.build();
  const expected = sample.hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
  assert.equal(built.length, expected.length, `${sample.name} length`);
  for (let i = 0; i < built.length - 3; i += 1) {
    assert.equal(built[i], expected[i], `${sample.name} byte ${i}`);
  }
  const payload = built.slice(4, built.length - 3);
  const crc = calcCrc16Ccitt(payload);
  assert.equal(built[built.length - 3], (crc >> 8) & 0xff, `${sample.name} crc high`);
  assert.equal(built[built.length - 2], crc & 0xff, `${sample.name} crc low`);
  assert.equal(built[built.length - 1], 0xf5, `${sample.name} etx`);
}

console.log('EMS transfer job packet tests passed.');
