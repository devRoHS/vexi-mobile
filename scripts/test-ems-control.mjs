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
    name: 'mode manual',
    hex: '16 16 16 16 02 00 50 02 FE 00 00 00 03 00 58 00 00 3B 07 F5',
    build: () => buildPacket(2, 0xfe, 0x58, [0x00, 0x00]),
  },
  {
    name: 'mode force off',
    hex: null,
    build: () => buildPacket(2, 0xfe, 0x58, [0x00, 0x00]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x58);
      assert.equal(built[cmd2Idx + 1], 0x00, 'mode manual');
      assert.equal(built[cmd2Idx + 2], 0x00, 'force off');
    },
  },
  {
    name: 'mode force on',
    hex: null,
    build: () => buildPacket(2, 0xfe, 0x58, [0x00, 0x01]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x58);
      assert.equal(built[cmd2Idx + 1], 0x00, 'mode manual');
      assert.equal(built[cmd2Idx + 2], 0x01, 'force on');
    },
  },
  {
    name: 'mode setup',
    hex: null,
    build: () => buildPacket(2, 0xfe, 0x58, [0x01, 0x00]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x58);
      assert.equal(built[cmd2Idx + 1], 0x01, 'mode setup');
      assert.equal(built[cmd2Idx + 2], 0x00, 'force off');
    },
  },
  {
    name: 'mode setup2 from force',
    hex: null,
    build: () => buildPacket(2, 0xfe, 0x58, [0x01, 0x01]),
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x58);
      assert.equal(built[cmd2Idx + 1], 0x01, 'mode setup');
      assert.equal(built[cmd2Idx + 2], 0x01, 'force on');
    },
  },
  {
    name: 'mode auto',
    hex: '16 16 16 16 02 00 50 02 A0 00 00 00 03 00 58 02 00 22 35 F5',
    build: () => buildPacket(2, 0xa0, 0x58, [0x02, 0x00]),
  },
  {
    name: 'start on',
    hex: '16 16 16 16 02 00 50 02 90 00 00 00 02 00 50 01 15 C2 F5',
    build: () => buildPacket(2, 0x90, 0x50, [0x01]),
  },
  {
    name: 'alarm reset',
    hex: '16 16 16 16 02 00 50 02 8F 00 00 00 01 00 52 4F A5 F5',
    build: () => buildPacket(2, 0x8f, 0x52, []),
  },
  {
    name: 'emergency stop',
    hex: '16 16 16 16 02 00 50 02 E1 00 00 00 01 00 55 BE D0 F5',
    build: () => buildPacket(2, 0xe1, 0x55, []),
  },
  {
    name: 'lift origin',
    hex: '16 16 16 16 02 00 50 02 7B 00 00 00 02 00 44 02 4C 80 F5',
    build: () => buildPacket(2, 0x7b, 0x44, [0x02]),
  },
  {
    name: 'chuck catch low',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x04;
      data[4] = 0x01;
      return buildPacket(3, 0x2a, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x04, 'flag1 chuck');
      assert.equal(built[cmd2Idx + 2], 0x00, 'flag2');
      assert.equal(built[cmd2Idx + 3], 0x00, 'travel');
      assert.equal(built[cmd2Idx + 4], 0x00, 'lift');
      assert.equal(built[cmd2Idx + 5], 0x01, 'chuck catch low');
    },
  },
  {
    name: 'chuck catch med',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x04;
      data[4] = 0x02;
      return buildPacket(2, 0x82, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x04, 'flag1 fork1');
      assert.equal(built[cmd2Idx + 2], 0x00, 'flag2');
      assert.equal(built[cmd2Idx + 3], 0x00, 'travel');
      assert.equal(built[cmd2Idx + 4], 0x00, 'lift');
      assert.equal(built[cmd2Idx + 5], 0x02, 'chuck catch med');
    },
  },
  {
    name: 'chuck catch low stop',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x04;
      data[4] = 0x00;
      return buildPacket(3, 0x2a, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 5], 0x00, 'chuck stop');
    },
  },
  {
    name: 'position move 2',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x10;
      data[6] = 0x03;
      return buildPacket(2, 0xb6, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x10, 'flag1 position move');
      assert.equal(built[cmd2Idx + 2], 0x00, 'flag2');
      assert.equal(built[cmd2Idx + 3], 0x00, 'travel');
      assert.equal(built[cmd2Idx + 4], 0x00, 'lift');
      assert.equal(built[cmd2Idx + 5], 0x00, 'chuck');
      assert.equal(built[cmd2Idx + 6], 0x00, 'reserved');
      assert.equal(built[cmd2Idx + 7], 0x03, 'position move 2');
    },
  },
  {
    name: 'travel low fwd',
    hex: '16 16 16 16 02 00 50 02 56 00 00 00 13 00 80 01 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 25 0D F5',
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x01;
      data[2] = 0x01;
      return buildPacket(2, 0x56, 0x80, data);
    },
  },
  {
    name: 'travel med fwd',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x01;
      data[2] = 0x0b;
      return buildPacket(2, 0x56, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x01, 'flag1 travel');
      assert.equal(built[cmd2Idx + 3], 0x0b, 'action med fwd');
    },
  },
  {
    name: 'lift med down',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x02;
      data[3] = 0x0c;
      return buildPacket(2, 0x29, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x02, 'flag1 lift');
      assert.equal(built[cmd2Idx + 2], 0x00, 'flag2');
      assert.equal(built[cmd2Idx + 3], 0x00, 'travel');
      assert.equal(built[cmd2Idx + 4], 0x0c, 'lift med down');
    },
  },
  {
    name: 'travel low fwd stop',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x01;
      data[2] = 0x00;
      return buildPacket(2, 0x56, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x01, 'flag1 travel');
      assert.equal(built[cmd2Idx + 2], 0x00, 'flag2');
      assert.equal(built[cmd2Idx + 3], 0x00, 'action stop');
    },
  },
  {
    name: 'lift med down stop',
    hex: null,
    build: () => {
      const data = new Array(18).fill(0);
      data[0] = 0x02;
      data[2] = 0x00;
      return buildPacket(2, 0x29, 0x80, data);
    },
    assert: (built) => {
      const cmd2Idx = built.indexOf(0x80);
      assert.equal(built[cmd2Idx + 1], 0x02, 'flag1 lift');
      assert.equal(built[cmd2Idx + 3], 0x00, 'action stop');
    },
  },
];

for (const sample of EXAMPLES) {
  const built = sample.build();
  if (sample.hex) {
    const expected = sample.hex.trim().split(/\s+/).map((x) => parseInt(x, 16));
    assert.equal(built.length, expected.length, `${sample.name} length`);
    for (let i = 0; i < built.length; i += 1) {
      assert.equal(built[i], expected[i], `${sample.name} byte ${i}`);
    }
  }
  if (sample.assert) {
    sample.assert(built);
  }
}

console.log('EMS control packet tests passed.');
