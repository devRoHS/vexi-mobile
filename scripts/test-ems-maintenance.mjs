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

function buildPacket(dstIndex, sequence, command2, data) {
  const header = [
    0x02, 0x00, 0x50, dstIndex,
    sequence,
    0x00, 0x00,
    0x00,
    (data.length + 1) & 0xff,
    ((data.length + 1) >> 8) & 0xff,
    command2,
    ...data,
  ];
  const crc = calcCrc16Ccitt(header);
  return [...PREAMBLE, ...header, (crc >> 8) & 0xff, crc & 0xff, 0xf5];
}

const EXAMPLES = [
  {
    name: 'job delete',
    hex: '16 16 16 16 02 00 50 01 B4 00 00 00 02 00 53 01 19 D0 F5',
    build: () => buildPacket(1, 0xb4, 0x53, [0x01]),
  },
  {
    name: 'force complete loader1',
    hex: null,
    build: () => buildPacket(1, 0x01, 0x63, [0x00]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x63);
      assert.equal(built[cmd2Idx + 1], 0x00, 'loader1 index');
    },
  },
  {
    name: 'force complete loader2',
    hex: null,
    build: () => buildPacket(1, 0x01, 0x63, [0x01]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x63);
      assert.equal(built[cmd2Idx + 1], 0x01, 'loader2 index');
    },
  },
];

for (const sample of EXAMPLES) {
  const built = sample.build();
  if (sample.hex) {
    const expected = sample.hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
    assert.equal(built.length, expected.length, `${sample.name} length`);
    for (let i = 0; i < built.length - 3; i += 1) {
      assert.equal(built[i], expected[i], `${sample.name} byte ${i}`);
    }
  }
  const payload = built.slice(4, built.length - 3);
  const crc = calcCrc16Ccitt(payload);
  assert.equal(built[built.length - 3], (crc >> 8) & 0xff, `${sample.name} crc high`);
  assert.equal(built[built.length - 2], crc & 0xff, `${sample.name} crc low`);
  if (sample.assert) sample.assert(built);
}

console.log('EMS maintenance packet tests passed.');
