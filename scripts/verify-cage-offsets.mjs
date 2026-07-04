const hex = `
16 16 16 16 50 06 02 00 29 00 00 80 A7 01 30 00 00 30 10 26 06 12 EE 0B 33
6A 45 31 33 33 39 38 12 06 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00
00 00 00 00 00 00 00 00 00 00 00 00 00 01 31 04 00 00 00 00 00 00 00 00 00
46 00 45 00 03 00 00 00 46 00 45 00 00 00 00 00 00 00 00 A0 FD 02 00 24 1A
03 00 60 09 0C 0E 11 07 BC 02 D0 07 01 01 00 00 00 00 00 00 00 00 10 01 78
0E 03 00 00 00 7B 0E 03 00 00 00 00 00 08 05 2E 00 00 00 00 00 00 00 00 00
00 00 00 00 80 81 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
`.trim().split(/\s+/).map((x) => parseInt(x, 16));

const BODY = 26;
const rd = (o) => hex[BODY + o] ?? 0;
const ru16 = (o) => rd(o) | (rd(o + 1) << 8);
const ru32 = (o) => rd(o) | (rd(o + 1) << 8) | (rd(o + 2) << 16) | (rd(o + 3) << 24);

// User spec cumulative offsets
const spec = {
  project: { off: 0, val: 'E13398' },
  group: { off: 6, val: 0x12 },
  unit: { off: 7, val: 6 },
  mode: { off: 46, val: 0x01 },
  status1: { off: 47, val: 0x31 },
  status2: { off: 48, val: 0x04 },
  station: { off: 58, val: 70 },
  position: { off: 60, val: 69 },
  align: { off: 62, val: 0x03 },
  destStation: { off: 66, val: 70 },
  travel1: { off: 111, val: 0x10 },
  travel2: { off: 112, val: 0x01 },
  travelPos: { off: 113, val: 0x30e78 },
  travelDest: { off: 119, val: 0x30e7b },
  lift1: { off: 125, val: 0x08 },
  lift2: { off: 126, val: 0x05 },
  liftPos: { off: 127, val: 0x2e },
  cage1: { off: 137, val: 0x80 },
  cage2: { off: 138, val: 0x81 },
  cageOp: { off: 139, val: 0x00 },
  cageLoc: { off: 140, val: 0x00 },
  cage3: { off: 141, val: 0x00 },
};

// Current code offsets (emsStatusResponse.ts B)
const code = {
  travel1: 105,
  travel2: 106,
  travelPos: 107,
  lift1: 121,
  lift2: 122,
  liftPos: 123,
  cage1: 137,
  cage2: 138,
  cageLoc: 140,
  cage3: 141,
};

console.log('=== USER SPEC vs PACKET ===');
for (const [k, s] of Object.entries(spec)) {
  let actual;
  if (k === 'project') actual = String.fromCharCode(...hex.slice(BODY + s.off, BODY + s.off + 6));
  else if (k.includes('Pos') && !k.includes('travel') && !k.includes('lift')) actual = ru16(s.off);
  else if (k === 'travelPos' || k === 'travelDest' || k === 'liftPos') actual = ru32(s.off);
  else if (k === 'unit') actual = ru16(s.off);
  else if (k === 'station' || k === 'position' || k === 'destStation') actual = ru16(s.off);
  else actual = rd(s.off);
  const ok = typeof s.val === 'string' ? actual === s.val : actual === s.val;
  console.log(`${k} @${s.off}: expected=${s.val} actual=${actual} ${ok ? 'OK' : 'MISMATCH'}`);
}

console.log('\n=== CODE OFFSETS vs USER SPEC ===');
for (const [k, codeOff] of Object.entries(code)) {
  const specOff = spec[k]?.off;
  console.log(`${k}: code=${codeOff} spec=${specOff ?? 'n/a'} ${codeOff === specOff ? 'OK' : 'WRONG'}`);
}
