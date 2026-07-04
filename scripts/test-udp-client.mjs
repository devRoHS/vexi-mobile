import dgram from 'node:dgram';
import { readFileSync } from 'node:fs';

const fixtures = readFileSync('src/protocol/fixtures.ts', 'utf8');
const SAMPLE_TX_HEX = fixtures.match(/SAMPLE_TX_HEX[\s\S]*?`([^`]+)`/)[1];
const tx = Buffer.from(
  SAMPLE_TX_HEX.trim()
    .split(/\s+/)
    .map((x) => parseInt(x, 16)),
);

const socket = dgram.createSocket('udp4');
const host = process.env.EMS_HOST ?? '127.0.0.1';
const port = Number(process.env.EMS_PORT ?? 5000);

const timeout = setTimeout(() => {
  console.error('Timeout: no response from simulator');
  socket.close();
  process.exit(1);
}, 3000);

socket.on('message', (msg) => {
  clearTimeout(timeout);
  console.log(`Received ${msg.length} bytes`);
  console.log('Equip ID:', String.fromCharCode(...msg.slice(26, 32)));
  console.log('Recv type:', '0x' + msg[11].toString(16));
  socket.close();
  process.exit(0);
});

socket.send(tx, port, host, (error) => {
  if (error) {
    console.error('Send failed:', error.message);
    socket.close();
    process.exit(1);
  }
  console.log(`Sent status request (${tx.length} bytes) to ${host}:${port}`);
});
