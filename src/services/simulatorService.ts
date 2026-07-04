import { POLL_INTERVAL_MS, SIMULATOR_HOST } from '../protocol/constants';
import { buildControlPacket, buildEmsJobPacket, mapFrameToStatus, parseVexiFrame, samplePackets, toHexString } from '../protocol/packet';
import { equipmentDeviceTypeFor } from '../protocol/equipmentDeviceType';
import type { ControlCommand } from '../protocol/packet';
import type { EmsJobCommand } from '../protocol/emsJob';
import { describeEmsJobCommand } from '../protocol/emsTransferCommand';
import type { DeviceConfig, EquipmentStatus } from '../types/device';
import type { UdpLogEntry, UdpServiceCallbacks } from './udpService';
import { allocateCommLogId } from '../utils/commTrace';

function nowLabel(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${now.getMilliseconds().toString().padStart(3, '0')}`;
}

class SimulatorService {
  private timers = new Map<string, ReturnType<typeof setInterval>>();
  private callbacks: UdpServiceCallbacks = {};
  private lastStatus = new Map<string, EquipmentStatus>();

  setCallbacks(callbacks: UdpServiceCallbacks): void {
    this.callbacks = callbacks;
  }

  async connect(device: DeviceConfig): Promise<boolean> {
    this.disconnect(device.id);

    const frame = parseVexiFrame(samplePackets.rx);
    const status = mapFrameToStatus(frame);
    this.lastStatus.set(device.id, status);
    this.callbacks.onConnectionChange?.(device.id, true);
    this.emitStatus(device, status, samplePackets.rx);

    const timer = setInterval(() => {
      const dynamic = this.buildDynamicStatus(device.id);
      this.emitStatus(device, dynamic, samplePackets.rx);
    }, POLL_INTERVAL_MS);

    this.timers.set(device.id, timer);
    return true;
  }

  private buildDynamicStatus(deviceId: string): EquipmentStatus {
    const previous = this.lastStatus.get(deviceId);
    const frame = parseVexiFrame(samplePackets.rx);
    const status = mapFrameToStatus(frame, previous);
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    status.equipmentTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    this.lastStatus.set(deviceId, status);
    return status;
  }

  private emitStatus(device: DeviceConfig, status: EquipmentStatus, raw: number[]): void {
    this.callbacks.onStatus?.(device.id, status);
    this.callbacks.onLog?.({
      id: allocateCommLogId('rx-sim'),
      direction: 'RX',
      timestamp: nowLabel(),
      hex: raw.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' '),
      deviceId: device.id,
    });
  }

  sendControl(device: DeviceConfig, command: ControlCommand, packet?: Uint8Array): void {
    if (packet) {
      return;
    }
    const built = buildControlPacket(command, device.deviceId, {
      dstType: equipmentDeviceTypeFor(device.type),
    });
    this.callbacks.onLog?.({
      id: allocateCommLogId('tx-sim'),
      direction: 'TX',
      timestamp: nowLabel(),
      hex: toHexString(built),
      deviceId: device.id,
      label: command,
      delivered: false,
    });
  }

  sendJobCommand(device: DeviceConfig, command: EmsJobCommand, packet?: Uint8Array): void {
    const built =
      packet ??
      buildEmsJobPacket(command, device.deviceId, {
        dstType: equipmentDeviceTypeFor(device.type),
      });
    this.callbacks.onLog?.({
      id: allocateCommLogId('tx-sim-job'),
      direction: 'TX',
      timestamp: nowLabel(),
      hex: toHexString(built),
      deviceId: device.id,
      label: describeEmsJobCommand(command),
      delivered: false,
    });
  }

  sendDeviceSettingsPacket(device: DeviceConfig, packet: Uint8Array): void {
    this.callbacks.onLog?.({
      id: allocateCommLogId('tx-sim-settings'),
      direction: 'TX',
      timestamp: nowLabel(),
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'deviceSettingsReadLift',
      delivered: false,
    });
  }

  disconnect(deviceId: string): void {
    const timer = this.timers.get(deviceId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(deviceId);
    }
    this.lastStatus.delete(deviceId);
    this.callbacks.onConnectionChange?.(deviceId, false);
  }

  disconnectAll(): void {
    [...this.timers.keys()].forEach((id) => this.disconnect(id));
  }
}

export const simulatorService = new SimulatorService();
export const simulatorHostHint = SIMULATOR_HOST;
