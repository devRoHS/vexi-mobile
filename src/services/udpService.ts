import { Platform } from 'react-native';

import {
  DEFAULT_UDP_PORT,
  POLL_INTERVAL_MS,
  SOCKET_TIMEOUT_MS,
} from '../protocol/constants';
import {
  extractLiftSettingsBlock,
  isEmsDeviceSettingsReadLiftResponse,
  isEmsDeviceSettingsWriteLiftResponse,
  parseEmsDeviceSettingsReadLiftResponse,
  parseEmsDeviceSettingsWriteLiftResponse,
  type LiftSettingsWriteResult,
} from '../protocol/emsDeviceSettings';
import {
  extractEmsTravelDriveSettingsBlock,
  parseEmsDeviceSettingsReadTravelDriveResponse,
  parseEmsDeviceSettingsWriteTravelDriveResponse,
} from '../protocol/emsTravelDriveSettings';
import {
  extractRtvTravelDriveSettingsBlock,
  isRtvDeviceSettingsReadTravelDriveResponse,
  isRtvDeviceSettingsWriteTravelDriveResponse,
  parseRtvDeviceSettingsReadTravelDriveResponse,
  parseRtvDeviceSettingsWriteTravelDriveResponse,
} from '../protocol/rtvDeviceSettings';
import {
  extractEmsPositionSettingsBlock,
  isEmsPositionSettingsReadResponse,
  isEmsPositionSettingsWriteResponse,
  parseEmsPositionSettingsReadResponse,
  parseEmsPositionSettingsWriteResponse,
} from '../protocol/emsPositionSettings';
import {
  extractRtvPositionSettingsBlock,
  isRtvPositionSettingsReadResponse,
  isRtvPositionSettingsWriteResponse,
  parseRtvPositionSettingsReadResponse,
  parseRtvPositionSettingsWriteResponse,
} from '../protocol/rtvPositionSettings';
import { equipmentDeviceTypeFor } from '../protocol/equipmentDeviceType';
import {
  buildControlPacket,
  buildEmsJobPacket,
  buildStatusRequestPacket,
  type ControlCommand,
  mapFrameToStatus,
  parseVexiFrame,
  toHexString,
} from '../protocol/packet';
import type { EmsJobCommand } from '../protocol/emsJob';
import type { DeviceConfig, EquipmentStatus } from '../types/device';
import type { DeviceSettingsData } from '../types/deviceSettings';
import type { RtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { allocateCommLogId } from '../utils/commTrace';
import { FLEET_UNIT_POLL_MS } from '../utils/fleetUnitDisplay';

type UdpMessageInfo = {
  address: string;
  port: number;
};

type UdpSocketLike = {
  bind: (port: number, host?: string) => void;
  on: (
    event: 'error' | 'listening' | 'message',
    callback: ((error: Error) => void) | (() => void) | ((msg: Uint8Array, rinfo: UdpMessageInfo) => void),
  ) => void;
  send: (
    buffer: Uint8Array,
    offset: number,
    length: number,
    port: number,
    host: string,
    callback?: (error?: Error) => void,
  ) => void;
  close: () => void;
};

export interface UdpLogEntry {
  id: string;
  direction: 'TX' | 'RX';
  timestamp: string;
  hex: string;
  deviceId: string;
  /** 제어 명령명 등 */
  label?: string;
  /** UDP 실제 송신 여부 */
  delivered?: boolean;
}

export interface UdpServiceCallbacks {
  onStatus?: (deviceId: string, status: EquipmentStatus) => void;
  onDeviceSettings?: (
    deviceId: string,
    partial: Partial<DeviceSettingsData>,
    rawLiftBlock?: number[],
  ) => void;
  onDeviceSettingsWriteResult?: (deviceId: string, result: LiftSettingsWriteResult) => void;
  onRtvTravelDriveSettings?: (
    deviceId: string,
    partial: Partial<RtvTravelDriveSettings>,
    rawBlock?: number[],
  ) => void;
  onRtvTravelDriveWriteResult?: (deviceId: string, result: LiftSettingsWriteResult) => void;
  onEmsTravelDriveSettings?: (
    deviceId: string,
    partial: Partial<RtvTravelDriveSettings>,
    rawBlock?: number[],
  ) => void;
  onEmsTravelDriveWriteResult?: (deviceId: string, result: LiftSettingsWriteResult) => void;
  onRtvPositionSettings?: (deviceId: string, positions: string[], rawBlock?: number[]) => void;
  onRtvPositionWriteResult?: (deviceId: string, result: LiftSettingsWriteResult) => void;
  onEmsPositionSettings?: (deviceId: string, positions: string[], rawBlock?: number[]) => void;
  onEmsPositionWriteResult?: (deviceId: string, result: LiftSettingsWriteResult) => void;
  onFleetStatus?: (deviceId: string, status: EquipmentStatus) => void;
  onConnectionChange?: (deviceId: string, connected: boolean) => void;
  onLog?: (entry: UdpLogEntry) => void;
  onError?: (deviceId: string, message: string) => void;
}

function nowLabel(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${now.getMilliseconds().toString().padStart(3, '0')}`;
}

function isAcceptedRxSource(device: DeviceConfig, rinfo: UdpMessageInfo): boolean {
  if (device.ip === '127.0.0.1' || device.ip === 'localhost') {
    return true;
  }
  if (device.mode === 'relay') {
    return rinfo.address === device.ip;
  }
  return rinfo.address === device.ip;
}

function createUdpSocket(): UdpSocketLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const dgram = require('react-native-udp');
    return dgram.createSocket({ type: 'udp4', reuseAddr: true }) as UdpSocketLike;
  } catch {
    return null;
  }
}

class UdpService {
  private sockets = new Map<string, UdpSocketLike>();
  private pollTimers = new Map<string, ReturnType<typeof setInterval>>();
  private rxTimeoutTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private rxConfirmed = new Set<string>();
  private callbacks: UdpServiceCallbacks = {};
  private lastStatus = new Map<string, EquipmentStatus>();
  private fleetSocket: UdpSocketLike | null = null;
  private fleetPollTimer: ReturnType<typeof setInterval> | null = null;
  private fleetDevices: DeviceConfig[] = [];
  private fleetPollIndex = 0;
  private fleetStatusByDevice = new Map<string, EquipmentStatus>();
  private fleetIpToDeviceId = new Map<string, string>();
  private fleetPortToDeviceId = new Map<number, string>();
  private fleetRelayMode = false;
  /** 직전 fleet 상태조회 TX 대상 — relay(동일 NAT 포트)에서 RX 귀속 보조 */
  private fleetPendingDeviceId: string | null = null;
  private nativeAvailable = createUdpSocket() !== null;

  isNativeUdpAvailable(): boolean {
    return this.nativeAvailable;
  }

  setCallbacks(callbacks: UdpServiceCallbacks): void {
    this.callbacks = callbacks;
  }

  async connect(device: DeviceConfig): Promise<boolean> {
    if (!this.nativeAvailable) {
      this.callbacks.onError?.(
        device.id,
        Platform.OS === 'web'
          ? 'UDP is not supported on web.'
          : 'UDP native module unavailable. Use 시뮬레이터 모드 or run npx expo prebuild.',
      );
      return false;
    }

    this.disconnect(device.id);

    const socket = createUdpSocket();
    if (!socket) {
      return false;
    }

    return new Promise((resolve) => {
      let bindSettled = false;

      const finishBind = (ok: boolean) => {
        if (bindSettled) {
          return;
        }
        bindSettled = true;
        resolve(ok);
      };

      const confirmRx = () => {
        if (this.rxConfirmed.has(device.id)) {
          return;
        }
        this.rxConfirmed.add(device.id);
        const rxTimer = this.rxTimeoutTimers.get(device.id);
        if (rxTimer) {
          clearTimeout(rxTimer);
          this.rxTimeoutTimers.delete(device.id);
        }
        this.callbacks.onConnectionChange?.(device.id, true);
      };

      socket.on('error', (error: Error) => {
        this.callbacks.onError?.(device.id, error.message);
        finishBind(false);
      });

      socket.on('message', (msg: Uint8Array, rinfo: UdpMessageInfo) => {
        const bytes = Array.from(msg);
        const frame = parseVexiFrame(bytes);
        if (!frame.isValid) {
          return;
        }

        if (!frame.isValid) {
          return;
        }

        if (!isAcceptedRxSource(device, rinfo)) {
          return;
        }

        confirmRx();

        if (isEmsDeviceSettingsWriteLiftResponse(frame.raw)) {
          const result = parseEmsDeviceSettingsWriteLiftResponse(frame.raw);
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: result?.success
              ? 'deviceSettingsWriteLift(ACK)'
              : `deviceSettingsWriteLift(${result?.message ?? 'unparsed'})`,
          });
          if (result) {
            this.callbacks.onDeviceSettingsWriteResult?.(device.id, result);
          }
          return;
        }

        if (isRtvPositionSettingsWriteResponse(frame.raw) || isEmsPositionSettingsWriteResponse(frame.raw)) {
          const isEms = device.type === 'EMS';
          const result = isEms
            ? parseEmsPositionSettingsWriteResponse(frame.raw)
            : parseRtvPositionSettingsWriteResponse(frame.raw);
          const writeLabel = isEms ? 'emsPositionSettingsWrite' : 'rtvPositionSettingsWrite';
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: result?.success
              ? `${writeLabel}(ACK)`
              : `${writeLabel}(${result?.message ?? 'unparsed'})`,
          });
          if (result) {
            if (isEms) {
              this.callbacks.onEmsPositionWriteResult?.(device.id, result);
            } else {
              this.callbacks.onRtvPositionWriteResult?.(device.id, result);
            }
          }
          return;
        }

        if (isRtvDeviceSettingsWriteTravelDriveResponse(frame.raw)) {
          const isEms = device.type === 'EMS';
          const result = isEms
            ? parseEmsDeviceSettingsWriteTravelDriveResponse(frame.raw)
            : parseRtvDeviceSettingsWriteTravelDriveResponse(frame.raw);
          const writeLabel = isEms ? 'emsTravelDriveSettingsWrite' : 'deviceSettingsWriteTravelDrive';
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: result?.success
              ? `${writeLabel}(ACK)`
              : `${writeLabel}(${result?.message ?? 'unparsed'})`,
          });
          if (result) {
            if (isEms) {
              this.callbacks.onEmsTravelDriveWriteResult?.(device.id, result);
            } else {
              this.callbacks.onRtvTravelDriveWriteResult?.(device.id, result);
            }
          }
          return;
        }

        if (isRtvPositionSettingsReadResponse(frame.raw) || isEmsPositionSettingsReadResponse(frame.raw)) {
          const isEms = device.type === 'EMS';
          const positions = isEms
            ? parseEmsPositionSettingsReadResponse(frame.raw)
            : parseRtvPositionSettingsReadResponse(frame.raw);
          const rawBlock = isEms
            ? extractEmsPositionSettingsBlock(frame.raw) ?? undefined
            : extractRtvPositionSettingsBlock(frame.raw) ?? undefined;
          const readLabel = isEms ? 'emsPositionSettingsRead' : 'rtvPositionSettingsRead';
          if (positions) {
            if (isEms) {
              this.callbacks.onEmsPositionSettings?.(device.id, positions, rawBlock);
            } else {
              this.callbacks.onRtvPositionSettings?.(device.id, positions, rawBlock);
            }
          }
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: positions ? readLabel : `${readLabel}(unparsed)`,
          });
          return;
        }

        if (isRtvDeviceSettingsReadTravelDriveResponse(frame.raw)) {
          const isEms = device.type === 'EMS';
          const travelDrive = isEms
            ? parseEmsDeviceSettingsReadTravelDriveResponse(frame.raw)
            : parseRtvDeviceSettingsReadTravelDriveResponse(frame.raw);
          const rawBlock = isEms
            ? extractEmsTravelDriveSettingsBlock(frame.raw) ?? undefined
            : extractRtvTravelDriveSettingsBlock(frame.raw) ?? undefined;
          const readLabel = isEms ? 'emsTravelDriveSettingsRead' : 'deviceSettingsReadTravelDrive';
          if (travelDrive) {
            if (isEms) {
              this.callbacks.onEmsTravelDriveSettings?.(device.id, travelDrive, rawBlock);
            } else {
              this.callbacks.onRtvTravelDriveSettings?.(device.id, travelDrive, rawBlock);
            }
          }
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: travelDrive ? readLabel : `${readLabel}(unparsed)`,
          });
          return;
        }

        if (isEmsDeviceSettingsReadLiftResponse(frame.raw)) {
          const lift = parseEmsDeviceSettingsReadLiftResponse(frame.raw);
          const rawLiftBlock = extractLiftSettingsBlock(frame.raw) ?? undefined;
          if (lift) {
            this.callbacks.onDeviceSettings?.(device.id, { lift }, rawLiftBlock);
          }
          this.callbacks.onLog?.({
            id: allocateCommLogId('rx'),
            direction: 'RX',
            timestamp: nowLabel(),
            hex: toHexString(bytes),
            deviceId: device.id,
            label: lift ? 'deviceSettingsReadLift' : 'deviceSettingsReadLift(unparsed)',
          });
          return;
        }

        const previous = this.lastStatus.get(device.id);
        const status = mapFrameToStatus(frame, previous);
        this.lastStatus.set(device.id, status);
        this.callbacks.onStatus?.(device.id, status);
        this.callbacks.onLog?.({
          id: allocateCommLogId('rx'),
          direction: 'RX',
          timestamp: nowLabel(),
          hex: toHexString(bytes),
          deviceId: device.id,
        });
      });

      socket.on('listening', () => {
        this.sockets.set(device.id, socket);
        this.startPolling(device);
        finishBind(true);

        const rxTimer = setTimeout(() => {
          if (!this.rxConfirmed.has(device.id)) {
            this.callbacks.onError?.(device.id, '장비 응답 없음 (타임아웃)');
            this.disconnect(device.id);
          }
        }, SOCKET_TIMEOUT_MS);
        this.rxTimeoutTimers.set(device.id, rxTimer);
      });

      try {
        socket.bind(0);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'UDP bind failed';
        this.callbacks.onError?.(device.id, message);
        finishBind(false);
      }

      setTimeout(() => finishBind(false), SOCKET_TIMEOUT_MS);
    });
  }

  private startPolling(device: DeviceConfig): void {
    const poll = () => this.sendStatusRequest(device);
    poll();
    const timer = setInterval(poll, POLL_INTERVAL_MS);
    this.pollTimers.set(device.id, timer);
  }

  sendStatusRequest(device: DeviceConfig): void {
    const packet = buildStatusRequestPacket(device.deviceId, {
      dstType: equipmentDeviceTypeFor(device.type),
    });
    this.sendPacket(device, packet);
  }

  sendControl(device: DeviceConfig, command: ControlCommand, packet?: Uint8Array): void {
    this.sendPacket(
      device,
      packet ??
        buildControlPacket(command, device.deviceId, {
          dstType: equipmentDeviceTypeFor(device.type),
        }),
      { skipLog: true },
    );
  }

  sendJobCommand(device: DeviceConfig, command: EmsJobCommand, packet?: Uint8Array): void {
    this.sendPacket(
      device,
      packet ??
        buildEmsJobPacket(command, device.deviceId, {
          dstType: equipmentDeviceTypeFor(device.type),
        }),
      { skipLog: true },
    );
  }

  sendDeviceSettingsPacket(device: DeviceConfig, packet: Uint8Array): void {
    this.sendPacket(device, packet, { skipLog: true });
  }

  private canSendViaFleet(device: DeviceConfig): boolean {
    return (
      this.fleetSocket != null && this.fleetDevices.some((entry) => entry.id === device.id)
    );
  }

  private sendPacket(
    device: DeviceConfig,
    packet: Uint8Array,
    options?: { label?: string; skipLog?: boolean },
  ): void {
    const socket = this.sockets.get(device.id) ?? (this.canSendViaFleet(device) ? this.fleetSocket : null);
    const delivered = Boolean(socket);

    if (!options?.skipLog) {
      this.callbacks.onLog?.({
        id: allocateCommLogId('tx'),
        direction: 'TX',
        timestamp: nowLabel(),
        hex: toHexString(packet),
        deviceId: device.id,
        label: options?.label,
        delivered,
      });
    }

    if (!socket) {
      console.warn(
        `[VEXI TX] UDP socket not ready (${device.id} → ${device.ip}:${device.port ?? DEFAULT_UDP_PORT})`,
      );
      return;
    }

    const port = device.port || DEFAULT_UDP_PORT;
    socket.send(packet, 0, packet.length, port, device.ip, (error?: Error) => {
      if (error) {
        this.callbacks.onError?.(device.id, error.message);
      }
    });
  }

  disconnect(deviceId: string): void {
    const rxTimer = this.rxTimeoutTimers.get(deviceId);
    if (rxTimer) {
      clearTimeout(rxTimer);
      this.rxTimeoutTimers.delete(deviceId);
    }
    this.rxConfirmed.delete(deviceId);

    const timer = this.pollTimers.get(deviceId);
    if (timer) {
      clearInterval(timer);
      this.pollTimers.delete(deviceId);
    }

    const socket = this.sockets.get(deviceId);
    if (socket) {
      socket.close();
      this.sockets.delete(deviceId);
    }

    this.lastStatus.delete(deviceId);
    this.callbacks.onConnectionChange?.(deviceId, false);
  }

  startFleetMonitoring(devices: DeviceConfig[]): void {
    if (!this.nativeAvailable || devices.length === 0) {
      return;
    }

    this.stopFleetMonitoring();
    this.fleetDevices = devices;
    this.fleetPollIndex = 0;
    this.fleetRelayMode = devices.every((device) => device.mode === 'relay');
    this.fleetIpToDeviceId = new Map(
      this.fleetRelayMode ? [] : devices.map((device) => [device.ip, device.id]),
    );
    this.fleetPortToDeviceId = new Map(
      this.fleetRelayMode ? devices.map((device) => [device.port, device.id]) : [],
    );
    this.fleetStatusByDevice = new Map();

    const socket = createUdpSocket();
    if (!socket) {
      return;
    }

    socket.on('error', (error: Error) => {
      devices.forEach((device) => {
        this.callbacks.onError?.(device.id, error.message);
      });
    });

    socket.on('message', (msg: Uint8Array, rinfo: UdpMessageInfo) => {
      const bytes = Array.from(msg);
      const frame = parseVexiFrame(bytes);
      if (!frame.isValid) {
        return;
      }

      const deviceId = this.resolveFleetResponseDeviceId(frame, rinfo);
      if (!deviceId) {
        return;
      }

      const previous = this.fleetStatusByDevice.get(deviceId);
      const status = mapFrameToStatus(frame, previous);
      this.fleetStatusByDevice.set(deviceId, status);
      this.callbacks.onFleetStatus?.(deviceId, status);
      this.fleetPendingDeviceId = null;
    });

    socket.on('listening', () => {
      const pollNext = () => {
        if (this.fleetDevices.length === 0) {
          return;
        }
        const device = this.fleetDevices[this.fleetPollIndex % this.fleetDevices.length];
        this.fleetPollIndex += 1;
        this.fleetPendingDeviceId = device.id;
        const packet = buildStatusRequestPacket(device.deviceId, {
          dstType: equipmentDeviceTypeFor(device.type),
        });
        const port = device.port || DEFAULT_UDP_PORT;
        socket.send(packet, 0, packet.length, port, device.ip);
      };

      pollNext();
      this.fleetPollTimer = setInterval(pollNext, FLEET_UNIT_POLL_MS);
    });

    this.fleetSocket = socket;
    try {
      socket.bind(0);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Fleet UDP bind failed';
      devices.forEach((device) => {
        this.callbacks.onError?.(device.id, message);
      });
      this.stopFleetMonitoring();
    }
  }

  stopFleetMonitoring(): void {
    if (this.fleetPollTimer) {
      clearInterval(this.fleetPollTimer);
      this.fleetPollTimer = null;
    }
    if (this.fleetSocket) {
      this.fleetSocket.close();
      this.fleetSocket = null;
    }
    this.fleetDevices = [];
    this.fleetPollIndex = 0;
    this.fleetRelayMode = false;
    this.fleetPendingDeviceId = null;
    this.fleetIpToDeviceId.clear();
    this.fleetPortToDeviceId.clear();
    this.fleetStatusByDevice.clear();
  }

  /** fleet RX — 응답 srcIndex(설비 호기) 우선, relay 동일 포트는 pending TX 보조 */
  private resolveFleetResponseDeviceId(
    frame: ReturnType<typeof parseVexiFrame>,
    rinfo: UdpMessageInfo,
  ): string | undefined {
    const srcIndex = frame.header.srcIndex;
    if (srcIndex >= 1) {
      const matched = this.fleetDevices.find((device) => device.deviceId === srcIndex);
      if (matched) {
        return matched.id;
      }
    }

    if (this.fleetPendingDeviceId) {
      return this.fleetPendingDeviceId;
    }

    if (this.fleetRelayMode) {
      return this.fleetPortToDeviceId.get(rinfo.port);
    }

    return this.fleetIpToDeviceId.get(rinfo.address);
  }

  disconnectAll(): void {
    this.stopFleetMonitoring();
    [...this.sockets.keys()].forEach((id) => this.disconnect(id));
  }
}

export const udpService = new UdpService();
