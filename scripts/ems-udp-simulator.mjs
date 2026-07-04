import dgram from 'node:dgram';
import { readFileSync } from 'node:fs';

const PORT = Number(process.env.EMS_PORT ?? 9000);
const HOST = process.env.EMS_HOST ?? '0.0.0.0';

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const SAMPLE_RX_HEX = fixtures.match(/SAMPLE_RX_HEX[\s\S]*?`([^`]+)`/)[1];
const rx = Buffer.from(
  SAMPLE_RX_HEX.trim()
    .split(/\s+/)
    .map((x) => parseInt(x, 16)),
);

function readUInt16LE(msg, offset) {
  return msg[offset] | (msg[offset + 1] << 8);
}

function isVexiStatusRequest(msg) {
  if (
    msg.length < 21 ||
    msg[0] !== 0x16 ||
    msg[1] !== 0x16 ||
    msg[2] !== 0x16 ||
    msg[3] !== 0x16 ||
    msg[msg.length - 1] !== 0xf5
  ) {
    return false;
  }
  return msg[11] === 0x00 && msg[14] === 0x30 && readUInt16LE(msg, 12) === 0x0020;
}

const socket = dgram.createSocket('udp4');

function describeControlPacket(msg) {
  if (msg.length < 15 || msg[0] !== 0x16 || msg[msg.length - 1] !== 0xf5) {
    return 'unknown frame';
  }
  const cmd2 = msg[14];
  const names = {
    0x30: 'status query',
    0x44: 'origin set',
    0x50: 'start',
    0x52: 'alarm reset',
    0x55: 'emergency stop',
    0x58: 'mode change',
    0x80: 'manual jog',
  };
  return names[cmd2] ? `control: ${names[cmd2]} (0x${cmd2.toString(16).toUpperCase()})` : `command2=0x${cmd2.toString(16).toUpperCase()}`;
}

socket.on('message', (msg, rinfo) => {
  const txHex = [...msg].map((b) => b.toString(16).padStart(2, '0')).join(' ').toUpperCase();
  const label = isVexiStatusRequest(msg) ? 'status query' : describeControlPacket(msg);
  console.log(`[${new Date().toLocaleTimeString()}] RX from ${rinfo.address}:${rinfo.port} — ${label}`);
  console.log(txHex);

  if (!isVexiStatusRequest(msg)) {
    console.log('(control packet logged only — no EMS response)');
    return;
  }

  const response = Buffer.from(rx);
  socket.send(response, rinfo.port, rinfo.address, (error) => {
    if (error) {
      console.error('Send failed:', error.message);
      return;
    }
    console.log(`TX ${response.length} bytes (EMS status response)`);
  });
});

socket.on('listening', () => {
  const address = socket.address();
  console.log(`EMS UDP simulator listening on ${address.address}:${address.port}`);
  console.log('Connect VEXI app to this host/port or use simulator mode with 127.0.0.1');
});

socket.bind(PORT, HOST);
