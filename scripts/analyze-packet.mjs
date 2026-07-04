const SAMPLE_RX_HEX = `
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
`;

const rx = SAMPLE_RX_HEX.trim().split(/\s+/).map((x) => parseInt(x, 16));
const word = (i) => rx[32 + i * 2] | (rx[32 + i * 2 + 1] << 8);
const dword = (i) => word(i) | (word(i + 1) << 16);

console.log('RX length:', rx.length);
console.log('Header byte11 (recv type):', '0x' + rx[11].toString(16));
console.log('Equip ID ASCII:', String.fromCharCode(...rx.slice(26, 32)));
console.log('D7500:', '0x' + word(0).toString(16));
console.log('D7501 main alarm:', word(1));
console.log('D7503 station:', word(3));
console.log('D7520 travel mm:', dword(20));
console.log('D7522 lift mm:', dword(22));
console.log('D7515 axis status:', '0x' + word(15).toString(16));
console.log('D7625 op word:', '0x' + word(125).toString(16));
console.log('D7631-36 time:', [131, 132, 133, 134, 135, 136].map(word));
console.log('Tail CRC+ETX:', rx.slice(-3).map((b) => b.toString(16)));
