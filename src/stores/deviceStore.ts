import { create } from 'zustand';

import {
  getConfiguredRelayAreasForLine,
  getDefaultRelaySiteId,
  getDefaultSsid,
  getEffectiveUnitCount,
  getEquipmentIp,
  getUdpPort,
  getUnitCountLimit,
  lookupApProfile,
  parseRelaySiteId,
  resolveApSsidForUnitCount,
  resolveConnectionEndpoint,
  resolveRelaySiteId,
  resolveSsidForType,
  type RelayArea,
  type RelayLine,
} from '../config/network';
import type { ControlCommand } from '../protocol/packet';
import type { EmsJobCommand } from '../protocol/emsJob';
import { buildControlPacket, buildEmsJobPacket, toHexString } from '../protocol/packet';
import type { LiftSettingsWriteResult } from '../protocol/emsDeviceSettings';
import {
  buildEmsDeviceSettingsReadLiftPacket,
  buildEmsDeviceSettingsWriteLiftPacket,
  isValidLiftSettingsBlock,
} from '../protocol/emsDeviceSettings';
import { equipmentDeviceTypeFor } from '../protocol/equipmentDeviceType';
import { buildManualJogReleasePacket } from '../protocol/emsControl';
import { describeEmsJobCommand } from '../protocol/emsTransferCommand';
import { simulatorService } from '../services/simulatorService';
import { udpService, type UdpLogEntry } from '../services/udpService';
import { createCommLogEntry, shouldPinAsLastTx } from '../utils/commTrace';
import { resolveFleetStaleThresholdMs } from '../utils/fleetUnitDisplay';
import { logCommToConsole, logControlAttempt, warnControlSkipped } from '../utils/commLog';
import { hasEquipmentModeBit, isSetupModeHighlighted } from '../utils/equipmentStatusDisplay';
import {
  defaultEquipmentStatus,
  type ConnectionMode,
  type ConnectionStatus,
  type DeviceConfig,
  type DeviceType,
  type EquipmentStatus,
} from '../types/device';
import {
  buildRtvDeviceSettingsReadTravelDrivePacket,
  buildRtvDeviceSettingsWriteTravelDrivePacket,
  isValidRtvTravelDriveSettingsBlock,
} from '../protocol/rtvDeviceSettings';
import {
  buildEmsDeviceSettingsReadTravelDrivePacket,
  buildEmsDeviceSettingsWriteTravelDrivePacket,
  isValidEmsTravelDriveSettingsBlock,
} from '../protocol/emsTravelDriveSettings';
import {
  buildEmsPositionSettingsReadPacket,
  buildEmsPositionSettingsWritePacket,
  formatEmsPositionReadSuccessMessage,
  isValidEmsPositionSettingsBlock,
  readEmsPositionTotalFromBlock,
} from '../protocol/emsPositionSettings';
import {
  buildRtvPositionSettingsReadPacket,
  buildRtvPositionSettingsWritePacket,
  formatRtvPositionReadSuccessMessage,
  isValidRtvPositionSettingsBlock,
  readRtvPositionTotalFromBlock,
} from '../protocol/rtvPositionSettings';
import type { RtvTravelDriveFieldKey, RtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { defaultRtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { defaultEmsPositionSettings, EMS_POSITION_COUNT } from '../types/emsPositionSettings';
import { defaultRtvPositionSettings, RTV_POSITION_COUNT } from '../types/rtvPositionSettings';
import type { AxisDeviceSettings, DeviceSettingsData } from '../types/deviceSettings';
import { defaultDeviceSettings } from '../types/deviceSettings';

interface DeviceStore {
  devices: DeviceConfig[];
  activeDeviceId: string | null;
  connectionStatus: Record<string, ConnectionStatus>;
  equipmentStatus: Record<string, EquipmentStatus>;
  deviceSettings: Record<string, DeviceSettingsData>;
  /** 승강 설정 조회(0xA5) 320바이트 — 쓰기 시 베이스 */
  liftSettingsRawBlock: Record<string, number[]>;
  /** 승강 설정 쓰기(0xA6) 응답 메시지 */
  deviceSettingsWriteMessage: Record<string, string | null>;
  /** RTV 주행드라이브 설정(0xA3) */
  rtvTravelDriveSettings: Record<string, RtvTravelDriveSettings>;
  rtvTravelDriveRawBlock: Record<string, number[]>;
  rtvTravelDriveWriteMessage: Record<string, string | null>;
  /** EMS 주행드라이브 설정(0xA3) */
  emsTravelDriveSettings: Record<string, RtvTravelDriveSettings>;
  emsTravelDriveRawBlock: Record<string, number[]>;
  emsTravelDriveWriteMessage: Record<string, string | null>;
  /** RTV 위치설정(0x94) — Position 1~25 (mm) */
  rtvPositionSettings: Record<string, string[]>;
  rtvPositionRawBlock: Record<string, number[]>;
  rtvPositionReadMessage: Record<string, string | null>;
  rtvPositionWriteMessage: Record<string, string | null>;
  /** EMS 위치설정(0x94) — Position 1~100 (mm), 주행 레일 475B */
  emsPositionSettings: Record<string, string[]>;
  emsPositionRawBlock: Record<string, number[]>;
  emsPositionReadMessage: Record<string, string | null>;
  emsPositionWriteMessage: Record<string, string | null>;
  /** EMS 다호기 요약 모니터링 */
  fleetMonitoring: boolean;
  fleetLastRxAt: Record<string, number>;
  commLogs: UdpLogEntry[];
  lastTxLog: UdpLogEntry | null;
  lastRxLog: UdpLogEntry | null;
  draftType: DeviceType;
  draftDeviceId: number;
  draftIp: string;
  draftPort: number;
  draftSsid: string;
  draftConnectionMode: ConnectionMode;
  draftRelayLine: RelayLine;
  draftRelayArea: RelayArea;
  draftRelaySiteId: string;
  /** NAT 포트 결정 — 100(A)=1, 200(B)=2 … */
  draftRelayLineSlot: number;
  commFailure: boolean;
  connectedWifiSsid: string | null;

  setDraftType: (type: DeviceType) => void;
  setDraftDeviceId: (id: number) => void;
  setDraftIp: (ip: string) => void;
  setDraftPort: (port: number) => void;
  setDraftSsid: (ssid: string) => void;
  setDraftConnectionMode: (mode: ConnectionMode) => void;
  setDraftRelayLine: (line: RelayLine) => void;
  setDraftRelayArea: (area: RelayArea) => void;
  setDraftRelayLineSlot: (lineSlot: number) => void;
  setDraftRelaySite: (siteId: string) => void;
  setConnectedWifiSsid: (ssid: string | null) => void;
  applyApProfileFromSsid: (ssid: string) => void;
  setActiveDevice: (id: string | null) => void;
  connectDraft: () => Promise<void>;
  disconnectActive: () => void;
  disconnectAll: () => void;
  sendControl: (command: ControlCommand, options?: { skipCommLog?: boolean }) => void;
  sendManualJogRelease: (command: ControlCommand) => void;
  sendJobCommand: (command: EmsJobCommand) => void;
  readDeviceSettings: () => void;
  writeDeviceSettings: () => void;
  readEmsTravelDriveSettings: () => void;
  writeEmsTravelDriveSettings: () => void;
  patchEmsTravelDriveSetting: (field: RtvTravelDriveFieldKey, value: string) => void;
  readRtvPositionSettings: () => void;
  writeRtvPositionSettings: () => void;
  readEmsPositionSettings: () => void;
  writeEmsPositionSettings: () => void;
  patchEmsPositionSetting: (id: number, value: string) => void;
  patchAxisSetting: (
    axis: 'lift' | 'travel',
    field: keyof AxisDeviceSettings,
    value: string,
  ) => void;
  patchRtvTravelDriveSetting: (field: RtvTravelDriveFieldKey, value: string) => void;
  patchRtvPositionSetting: (id: number, value: string) => void;
  startFleetMonitoring: () => void;
  stopFleetMonitoring: () => void;
  connectFleetUnit: (unitNumber: number) => Promise<void>;
  clearLogs: () => void;
  bootstrapServices: () => void;
}

function makeDeviceId(type: DeviceType, deviceId: number): string {
  return `${type}-${deviceId}`;
}

function initialRelayDraft(): { line: RelayLine; area: RelayArea; siteId: string } {
  const siteId = getDefaultRelaySiteId();
  const parsed = parseRelaySiteId(siteId);
  return {
    siteId,
    line: parsed?.line ?? 'PCR',
    area: parsed?.area ?? 'GT',
  };
}

function applyRelaySiteDraft(
  get: () => DeviceStore,
  set: (
    partial: Partial<DeviceStore> | ((state: DeviceStore) => Partial<DeviceStore>),
  ) => void,
  siteId: string,
  line: RelayLine,
  area: RelayArea,
): void {
  const { draftType, draftDeviceId, draftConnectionMode } = get();
  const lineSlot = 1;
  const unitLimit = getEffectiveUnitCount(
    draftType,
    draftConnectionMode,
    siteId,
    null,
    lineSlot,
  );
  const deviceId =
    draftType === 'SRM' ? 1 : Math.min(Math.max(1, draftDeviceId), unitLimit);
  const endpoint = resolveConnectionEndpoint(
    draftConnectionMode,
    draftType,
    deviceId,
    siteId,
    lineSlot,
  );
  set({
    draftRelaySiteId: siteId,
    draftRelayLine: line,
    draftRelayArea: area,
    draftRelayLineSlot: lineSlot,
    draftDeviceId: deviceId,
    draftIp: endpoint.ip,
    draftPort: endpoint.port,
  });
}

function appendCommLog(
  set: (
    partial:
      | Partial<DeviceStore>
      | ((state: DeviceStore) => Partial<DeviceStore>),
  ) => void,
  entry: UdpLogEntry,
): void {
  logCommToConsole(entry);
  set((state) => ({
    commLogs: [entry, ...state.commLogs].slice(0, 200),
    lastTxLog: shouldPinAsLastTx(entry) ? entry : state.lastTxLog,
    lastRxLog: entry.direction === 'RX' ? entry : state.lastRxLog,
  }));
}

function wireCallbacks(
  set: (
    partial:
      | Partial<DeviceStore>
      | ((state: DeviceStore) => Partial<DeviceStore>),
  ) => void,
) {
  const callbacks = {
    onStatus: (deviceId: string, status: EquipmentStatus) => {
      set((state) => ({
        equipmentStatus: { ...state.equipmentStatus, [deviceId]: status },
        fleetLastRxAt: { ...state.fleetLastRxAt, [deviceId]: Date.now() },
        commFailure: false,
        connectionStatus: { ...state.connectionStatus, [deviceId]: 'connected' },
      }));
    },
    onConnectionChange: (deviceId: string, connected: boolean) => {
      set((state) => {
        const current = state.connectionStatus[deviceId];
        const nextStatus: ConnectionStatus = connected
          ? 'connected'
          : current === 'error'
            ? 'error'
            : 'disconnected';

        return {
          connectionStatus: { ...state.connectionStatus, [deviceId]: nextStatus },
          commFailure: !connected,
          activeDeviceId: connected
            ? deviceId
            : state.activeDeviceId === deviceId
              ? null
              : state.activeDeviceId,
          ...(connected
            ? {}
            : {
                liftSettingsRawBlock: Object.fromEntries(
                  Object.entries(state.liftSettingsRawBlock).filter(([id]) => id !== deviceId),
                ),
                rtvTravelDriveRawBlock: Object.fromEntries(
                  Object.entries(state.rtvTravelDriveRawBlock).filter(([id]) => id !== deviceId),
                ),
                emsTravelDriveRawBlock: Object.fromEntries(
                  Object.entries(state.emsTravelDriveRawBlock).filter(([id]) => id !== deviceId),
                ),
                rtvPositionRawBlock: Object.fromEntries(
                  Object.entries(state.rtvPositionRawBlock).filter(([id]) => id !== deviceId),
                ),
                emsPositionRawBlock: Object.fromEntries(
                  Object.entries(state.emsPositionRawBlock).filter(([id]) => id !== deviceId),
                ),
              }),
        };
      });
    },
    onDeviceSettings: (
      deviceId: string,
      partial: Partial<DeviceSettingsData>,
      rawLiftBlock?: number[],
    ) => {
      set((state) => {
        const current = state.deviceSettings[deviceId] ?? defaultDeviceSettings();
        return {
          deviceSettings: {
            ...state.deviceSettings,
            [deviceId]: {
              lift: partial.lift ? { ...current.lift, ...partial.lift } : current.lift,
              travel: partial.travel ? { ...current.travel, ...partial.travel } : current.travel,
            },
          },
          ...(rawLiftBlock
            ? {
                liftSettingsRawBlock: {
                  ...state.liftSettingsRawBlock,
                  [deviceId]: rawLiftBlock,
                },
              }
            : {}),
        };
      });
    },
    onDeviceSettingsWriteResult: (deviceId: string, result: LiftSettingsWriteResult) => {
      set((state) => ({
        deviceSettingsWriteMessage: {
          ...state.deviceSettingsWriteMessage,
          [deviceId]: result.message,
        },
      }));
    },
    onRtvTravelDriveSettings: (
      deviceId: string,
      partial: Partial<RtvTravelDriveSettings>,
      rawBlock?: number[],
    ) => {
      set((state) => {
        const current = state.rtvTravelDriveSettings[deviceId] ?? defaultRtvTravelDriveSettings();
        return {
          rtvTravelDriveSettings: {
            ...state.rtvTravelDriveSettings,
            [deviceId]: { ...current, ...partial },
          },
          ...(rawBlock
            ? {
                rtvTravelDriveRawBlock: {
                  ...state.rtvTravelDriveRawBlock,
                  [deviceId]: rawBlock,
                },
              }
            : {}),
        };
      });
    },
    onRtvTravelDriveWriteResult: (deviceId: string, result: LiftSettingsWriteResult) => {
      set((state) => ({
        rtvTravelDriveWriteMessage: {
          ...state.rtvTravelDriveWriteMessage,
          [deviceId]: result.message,
        },
      }));
    },
    onEmsTravelDriveSettings: (
      deviceId: string,
      partial: Partial<RtvTravelDriveSettings>,
      rawBlock?: number[],
    ) => {
      set((state) => {
        const current = state.emsTravelDriveSettings[deviceId] ?? defaultRtvTravelDriveSettings();
        return {
          emsTravelDriveSettings: {
            ...state.emsTravelDriveSettings,
            [deviceId]: { ...current, ...partial },
          },
          ...(rawBlock
            ? {
                emsTravelDriveRawBlock: {
                  ...state.emsTravelDriveRawBlock,
                  [deviceId]: rawBlock,
                },
              }
            : {}),
        };
      });
    },
    onEmsTravelDriveWriteResult: (deviceId: string, result: LiftSettingsWriteResult) => {
      set((state) => ({
        emsTravelDriveWriteMessage: {
          ...state.emsTravelDriveWriteMessage,
          [deviceId]: result.message,
        },
      }));
    },
    onRtvPositionSettings: (deviceId: string, positions: string[], rawBlock?: number[]) => {
      set((state) => ({
        rtvPositionSettings: {
          ...state.rtvPositionSettings,
          [deviceId]: positions,
        },
        ...(rawBlock
          ? {
              rtvPositionRawBlock: {
                ...state.rtvPositionRawBlock,
                [deviceId]: rawBlock,
              },
              rtvPositionReadMessage: {
                ...state.rtvPositionReadMessage,
                [deviceId]: formatRtvPositionReadSuccessMessage(
                  readRtvPositionTotalFromBlock(rawBlock),
                ),
              },
            }
          : {}),
      }));
    },
    onRtvPositionWriteResult: (deviceId: string, result: LiftSettingsWriteResult) => {
      set((state) => ({
        rtvPositionWriteMessage: {
          ...state.rtvPositionWriteMessage,
          [deviceId]: result.message,
        },
      }));
    },
    onEmsPositionSettings: (deviceId: string, positions: string[], rawBlock?: number[]) => {
      set((state) => ({
        emsPositionSettings: {
          ...state.emsPositionSettings,
          [deviceId]: positions,
        },
        ...(rawBlock
          ? {
              emsPositionRawBlock: {
                ...state.emsPositionRawBlock,
                [deviceId]: rawBlock,
              },
              emsPositionReadMessage: {
                ...state.emsPositionReadMessage,
                [deviceId]: formatEmsPositionReadSuccessMessage(
                  readEmsPositionTotalFromBlock(rawBlock),
                ),
              },
            }
          : {}),
      }));
    },
    onEmsPositionWriteResult: (deviceId: string, result: LiftSettingsWriteResult) => {
      set((state) => ({
        emsPositionWriteMessage: {
          ...state.emsPositionWriteMessage,
          [deviceId]: result.message,
        },
      }));
    },
    onFleetStatus: (deviceId: string, status: EquipmentStatus) => {
      set((state) => ({
        equipmentStatus: {
          ...state.equipmentStatus,
          [deviceId]: status,
        },
        fleetLastRxAt: {
          ...state.fleetLastRxAt,
          [deviceId]: Date.now(),
        },
      }));
    },
    onLog: (entry: UdpLogEntry) => {
      appendCommLog(set, entry);
    },
    onError: (deviceId: string, message: string) => {
      appendCommLog(
        set,
        createCommLogEntry({
          direction: 'TX',
          hex: `ERROR: ${message}`,
          deviceId,
          label: 'error',
          delivered: false,
        }),
      );
      set((state) => ({
        connectionStatus: { ...state.connectionStatus, [deviceId]: 'error' },
        commFailure: true,
      }));
    },
  };

  udpService.setCallbacks(callbacks);
  simulatorService.setCallbacks(callbacks);
}

export const useDeviceStore = create<DeviceStore>((set, get) => ({
  devices: [],
  activeDeviceId: null,
  connectionStatus: {},
  equipmentStatus: {},
  deviceSettings: {},
  liftSettingsRawBlock: {},
  deviceSettingsWriteMessage: {},
  rtvTravelDriveSettings: {},
  rtvTravelDriveRawBlock: {},
  rtvTravelDriveWriteMessage: {},
  emsTravelDriveSettings: {},
  emsTravelDriveRawBlock: {},
  emsTravelDriveWriteMessage: {},
  rtvPositionSettings: {},
  rtvPositionRawBlock: {},
  rtvPositionReadMessage: {},
  rtvPositionWriteMessage: {},
  emsPositionSettings: {},
  emsPositionRawBlock: {},
  emsPositionReadMessage: {},
  emsPositionWriteMessage: {},
  fleetMonitoring: false,
  fleetLastRxAt: {},
  commLogs: [],
  lastTxLog: null,
  lastRxLog: null,
  draftType: 'EMS',
  draftDeviceId: 1,
  draftSsid: getDefaultSsid('EMS'),
  draftConnectionMode: 'relay',
  ...(() => {
    const relay = initialRelayDraft();
    const endpoint = resolveConnectionEndpoint('relay', 'EMS', 1, relay.siteId, 1);
    return {
      draftRelayLine: relay.line,
      draftRelayArea: relay.area,
      draftRelaySiteId: relay.siteId,
      draftRelayLineSlot: 1,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    };
  })(),
  commFailure: true,
  connectedWifiSsid: null,

  setDraftType: (type) => {
    const { connectedWifiSsid, draftConnectionMode, draftRelaySiteId, draftRelayLineSlot } =
      get();
    const unitLimit = getEffectiveUnitCount(
      type,
      draftConnectionMode,
      draftRelaySiteId,
      connectedWifiSsid,
      draftRelayLineSlot,
    );
    const deviceId =
      type === 'SRM' ? 1 : Math.min(Math.max(1, get().draftDeviceId), unitLimit);
    const { draftSsid } = get();
    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      type,
      deviceId,
      draftRelaySiteId,
      draftRelayLineSlot,
    );
    set({
      draftType: type,
      draftDeviceId: deviceId,
      draftSsid: resolveSsidForType(type, draftSsid),
      draftPort: endpoint.port,
      draftIp: endpoint.ip,
    });
  },
  setDraftDeviceId: (id) => {
    const {
      draftType,
      connectedWifiSsid,
      draftConnectionMode,
      draftRelaySiteId,
      draftRelayLineSlot,
    } = get();
    const unitLimit = getEffectiveUnitCount(
      draftType,
      draftConnectionMode,
      draftRelaySiteId,
      connectedWifiSsid,
      draftRelayLineSlot,
    );
    const deviceId =
      draftType === 'SRM' ? 1 : Math.min(Math.max(1, id), unitLimit);
    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      draftType,
      deviceId,
      draftRelaySiteId,
      draftRelayLineSlot,
    );
    set({
      draftDeviceId: deviceId,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    });
  },
  setDraftIp: (ip) => set({ draftIp: ip }),
  setDraftPort: (port) => set({ draftPort: port }),
  setDraftSsid: (ssid) => set({ draftSsid: ssid }),
  setConnectedWifiSsid: (ssid) => {
    const { draftType, draftDeviceId, draftConnectionMode, draftRelaySiteId, draftRelayLineSlot } =
      get();
    const unitLimit = getEffectiveUnitCount(
      draftType,
      draftConnectionMode,
      draftRelaySiteId,
      ssid,
      draftRelayLineSlot,
    );
    const deviceId =
      draftType === 'SRM' ? 1 : Math.min(Math.max(1, draftDeviceId), unitLimit);
    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      draftType,
      deviceId,
      draftRelaySiteId,
      draftRelayLineSlot,
    );
    set({
      connectedWifiSsid: ssid,
      draftDeviceId: deviceId,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    });
  },
  applyApProfileFromSsid: (ssid) => {
    const profile = lookupApProfile(ssid);
    if (!profile) {
      return;
    }
    const { draftConnectionMode, draftRelaySiteId, draftRelayLineSlot } = get();
    const deviceId = Math.min(Math.max(1, get().draftDeviceId), profile.unitCount);
    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      profile.type,
      profile.type === 'SRM' ? 1 : deviceId,
      draftRelaySiteId,
      draftRelayLineSlot,
    );
    set({
      draftType: profile.type,
      draftDeviceId: profile.type === 'SRM' ? 1 : deviceId,
      draftSsid: ssid,
      draftPort: endpoint.port,
      draftIp: endpoint.ip,
    });
  },
  setDraftConnectionMode: (mode) => {
    const { draftType, draftDeviceId, draftRelaySiteId, draftRelayLineSlot } = get();
    const endpoint = resolveConnectionEndpoint(
      mode,
      draftType,
      draftDeviceId,
      draftRelaySiteId,
      draftRelayLineSlot,
    );
    set({
      draftConnectionMode: mode,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    });
  },
  setDraftRelaySite: (siteId) => {
    const parsed = parseRelaySiteId(siteId);
    if (!parsed) {
      return;
    }
    applyRelaySiteDraft(get, set, siteId, parsed.line, parsed.area);
  },
  setDraftRelayLine: (line) => {
    const areas = getConfiguredRelayAreasForLine(line);
    const currentArea = get().draftRelayArea;
    const area = areas.includes(currentArea) ? currentArea : (areas[0] ?? currentArea);
    const siteId = resolveRelaySiteId(line, area);
    applyRelaySiteDraft(get, set, siteId, line, area);
  },
  setDraftRelayArea: (area) => {
    const line = get().draftRelayLine;
    const siteId = resolveRelaySiteId(line, area);
    applyRelaySiteDraft(get, set, siteId, line, area);
  },
  setDraftRelayLineSlot: (lineSlot) => {
    const {
      draftType,
      draftDeviceId,
      draftConnectionMode,
      draftRelaySiteId,
    } = get();
    const unitLimit = getEffectiveUnitCount(
      draftType,
      draftConnectionMode,
      draftRelaySiteId,
      null,
      lineSlot,
    );
    const deviceId =
      draftType === 'SRM' ? 1 : Math.min(Math.max(1, draftDeviceId), unitLimit);
    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      draftType,
      deviceId,
      draftRelaySiteId,
      lineSlot,
    );
    set({
      draftRelayLineSlot: lineSlot,
      draftDeviceId: deviceId,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    });
  },

  setActiveDevice: (id) => set({ activeDeviceId: id }),

  bootstrapServices: () => {
    wireCallbacks(set);
  },

  connectDraft: async () => {
    const {
      draftType,
      draftDeviceId,
      draftIp,
      draftPort,
      draftSsid,
      draftConnectionMode,
      draftRelaySiteId,
      draftRelayLineSlot,
    } = get();
    const id = makeDeviceId(draftType, draftDeviceId);
    const mode = draftConnectionMode;
    const device: DeviceConfig = {
      id,
      type: draftType,
      deviceId: draftDeviceId,
      ip: draftIp,
      port: draftPort,
      ssid: draftSsid,
      mode,
      relaySiteId: mode === 'relay' ? draftRelaySiteId : undefined,
      relayLineSlot: mode === 'relay' ? draftRelayLineSlot : undefined,
    };

    set((state) => ({
      connectionStatus: { ...state.connectionStatus, [id]: 'connecting' },
      equipmentStatus: {
        ...state.equipmentStatus,
        [id]: state.equipmentStatus[id] ?? defaultEquipmentStatus(),
      },
      deviceSettings: {
        ...state.deviceSettings,
        [id]: state.deviceSettings[id] ?? defaultDeviceSettings(),
      },
      devices: state.devices.some((d) => d.id === id)
        ? state.devices.map((d) => (d.id === id ? device : d))
        : [...state.devices, device],
      activeDeviceId: id,
    }));

    if (mode === 'simulator') {
      await simulatorService.connect(device);
      return;
    }

    const connected = await udpService.connect(device);
    if (!connected) {
      set((state) => ({
        connectionStatus: { ...state.connectionStatus, [id]: 'error' },
        commFailure: true,
      }));
    }
  },

  disconnectActive: () => {
    const { activeDeviceId, devices } = get();
    if (!activeDeviceId) {
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    const service = device?.mode === 'simulator' ? simulatorService : udpService;
    service.disconnect(activeDeviceId);
    set((state) => ({
      connectionStatus: { ...state.connectionStatus, [activeDeviceId]: 'disconnected' },
      activeDeviceId: null,
      commFailure: true,
      liftSettingsRawBlock: Object.fromEntries(
        Object.entries(state.liftSettingsRawBlock).filter(([id]) => id !== activeDeviceId),
      ),
      rtvTravelDriveRawBlock: Object.fromEntries(
        Object.entries(state.rtvTravelDriveRawBlock).filter(([id]) => id !== activeDeviceId),
      ),
      emsTravelDriveRawBlock: Object.fromEntries(
        Object.entries(state.emsTravelDriveRawBlock).filter(([id]) => id !== activeDeviceId),
      ),
      rtvPositionRawBlock: Object.fromEntries(
        Object.entries(state.rtvPositionRawBlock).filter(([id]) => id !== activeDeviceId),
      ),
      emsPositionRawBlock: Object.fromEntries(
        Object.entries(state.emsPositionRawBlock).filter(([id]) => id !== activeDeviceId),
      ),
    }));
  },

  startFleetMonitoring: () => {
    const {
      connectedWifiSsid,
      draftSsid,
      draftConnectionMode,
      draftRelaySiteId,
      draftRelayLineSlot,
      fleetMonitoring,
    } = get();

    const apSsid = resolveApSsidForUnitCount(connectedWifiSsid, draftSsid);
    const unitCount = getEffectiveUnitCount(
      'EMS',
      draftConnectionMode,
      draftRelaySiteId,
      apSsid,
      draftRelayLineSlot,
    );
    if (unitCount <= 1) {
      if (fleetMonitoring) {
        get().stopFleetMonitoring();
      }
      return;
    }

    const ssid = apSsid ?? draftSsid;
    const fleetDevices: DeviceConfig[] = Array.from({ length: unitCount }, (_, index) => {
      const deviceId = index + 1;
      const id = makeDeviceId('EMS', deviceId);
      const endpoint = resolveConnectionEndpoint(
        draftConnectionMode,
        'EMS',
        deviceId,
        draftRelaySiteId,
        draftRelayLineSlot,
      );
      return {
        id,
        type: 'EMS',
        deviceId,
        ip: endpoint.ip,
        port: endpoint.port,
        ssid,
        mode: draftConnectionMode,
        relaySiteId: draftConnectionMode === 'relay' ? draftRelaySiteId : undefined,
        relayLineSlot: draftConnectionMode === 'relay' ? draftRelayLineSlot : undefined,
      };
    });

    set((state) => {
      const equipmentStatus = { ...state.equipmentStatus };
      const deviceSettings = { ...state.deviceSettings };
      const fleetLastRxAt: Record<string, number> = {};
      for (const device of fleetDevices) {
        if (device.id !== state.activeDeviceId) {
          delete equipmentStatus[device.id];
        }
        deviceSettings[device.id] = deviceSettings[device.id] ?? defaultDeviceSettings();
        equipmentStatus[device.id] = equipmentStatus[device.id] ?? defaultEquipmentStatus();
      }

      const mergedDevices = [...state.devices];
      for (const device of fleetDevices) {
        const existingIndex = mergedDevices.findIndex((entry) => entry.id === device.id);
        if (existingIndex >= 0) {
          mergedDevices[existingIndex] = { ...mergedDevices[existingIndex], ...device };
        } else {
          mergedDevices.push(device);
        }
      }

      return {
        fleetMonitoring: true,
        draftType: 'EMS',
        draftSsid: ssid,
        devices: mergedDevices,
        equipmentStatus,
        deviceSettings,
        fleetLastRxAt,
      };
    });

    if (draftConnectionMode === 'simulator') {
      return;
    }

    udpService.startFleetMonitoring(fleetDevices);
  },

  stopFleetMonitoring: () => {
    if (!get().fleetMonitoring) {
      return;
    }
    set({ fleetMonitoring: false });
    udpService.stopFleetMonitoring();
  },

  connectFleetUnit: async (unitNumber: number) => {
    const {
      activeDeviceId,
      connectionStatus,
      draftConnectionMode,
      draftRelaySiteId,
      draftRelayLineSlot,
      connectedWifiSsid,
      draftSsid,
      fleetMonitoring,
      fleetLastRxAt,
    } = get();
    const id = makeDeviceId('EMS', unitNumber);

    if (activeDeviceId === id && connectionStatus[id] === 'connected') {
      return;
    }

    const endpoint = resolveConnectionEndpoint(
      draftConnectionMode,
      'EMS',
      unitNumber,
      draftRelaySiteId,
      draftRelayLineSlot,
    );

    if (fleetMonitoring && draftConnectionMode !== 'simulator') {
      if (activeDeviceId && activeDeviceId !== id && connectionStatus[activeDeviceId] === 'connected') {
        get().disconnectActive();
      }

      const apSsid = resolveApSsidForUnitCount(connectedWifiSsid, draftSsid);
      const unitCount = getEffectiveUnitCount(
        'EMS',
        draftConnectionMode,
        draftRelaySiteId,
        apSsid,
        draftRelayLineSlot,
      );
      const lastRx = fleetLastRxAt[id];
      const hasRecentRx =
        lastRx != null && Date.now() - lastRx <= resolveFleetStaleThresholdMs(unitCount);

      set({
        activeDeviceId: id,
        draftType: 'EMS',
        draftDeviceId: unitNumber,
        draftIp: endpoint.ip,
        draftPort: endpoint.port,
        connectionStatus: {
          ...get().connectionStatus,
          [id]: hasRecentRx ? 'connected' : 'connecting',
        },
        commFailure: !hasRecentRx,
      });
      return;
    }

    if (activeDeviceId && connectionStatus[activeDeviceId] === 'connected') {
      get().disconnectActive();
    }

    set({
      draftType: 'EMS',
      draftDeviceId: unitNumber,
      draftIp: endpoint.ip,
      draftPort: endpoint.port,
    });

    if (draftConnectionMode === 'simulator') {
      const device: DeviceConfig = {
        id,
        type: 'EMS',
        deviceId: unitNumber,
        ip: getEquipmentIp('EMS', unitNumber),
        port: getUdpPort('EMS'),
        ssid: get().draftSsid,
        mode: 'simulator',
      };
      set((state) => ({
        connectionStatus: { ...state.connectionStatus, [id]: 'connecting' },
        activeDeviceId: id,
        devices: state.devices.some((d) => d.id === id)
          ? state.devices.map((d) => (d.id === id ? device : d))
          : [...state.devices, device],
      }));
      await simulatorService.connect(device);
      return;
    }

    await get().connectDraft();
  },

  disconnectAll: () => {
    udpService.disconnectAll();
    simulatorService.disconnectAll();
    set({ activeDeviceId: null, commFailure: true });
  },

  sendControl: (command, options) => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId) {
      warnControlSkipped(command, 'not connected (연결설정에서 접속 필요)');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device) {
      warnControlSkipped(command, 'active device not found');
      return;
    }
    if (connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped(command, `connection status=${connectionStatus[activeDeviceId] ?? 'unknown'}`);
    }

    if (!options?.skipCommLog) {
      logControlAttempt(command, device.id, device.mode);
    }

    const status = get().equipmentStatus[activeDeviceId];
    const controlOptions = {
      ...(command === 'setupMode' && hasEquipmentModeBit(status, 2)
        ? { preserveForceMode: true }
        : {}),
      dstType: equipmentDeviceTypeFor(device.type),
    };
    const packet = buildControlPacket(command, device.deviceId, controlOptions);
    const delivered =
      device.mode === 'simulator'
        ? false
        : connectionStatus[activeDeviceId] === 'connected';

    if (device.mode === 'simulator') {
      simulatorService.sendControl(device, command, packet);
    } else {
      udpService.sendControl(device, command, packet);
    }

    if (options?.skipCommLog) {
      return;
    }

    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label:
        command === 'setupMode' && controlOptions.preserveForceMode
          ? 'setupMode2'
          : command,
      delivered,
    });
    appendCommLog(set, entry);
  },

  sendManualJogRelease: (command) => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId) {
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device) {
      return;
    }

    const dstType = equipmentDeviceTypeFor(device.type);
    const deliver = (label: string, packet: Uint8Array, controlCommand: ControlCommand) => {
      const delivered =
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected';

      if (device.mode === 'simulator') {
        simulatorService.sendControl(device, controlCommand, packet);
      } else {
        udpService.sendControl(device, controlCommand, packet);
      }

      logControlAttempt(label, device.id, device.mode);
      appendCommLog(
        set,
        createCommLogEntry({
          direction: 'TX',
          hex: toHexString(packet),
          deviceId: device.id,
          label,
          delivered,
        }),
      );
    };

    const releasePacket = buildManualJogReleasePacket(command, device.deviceId, dstType);
    if (releasePacket) {
      deliver(`${command}Stop`, releasePacket, command);
    }

    const globalStopPacket = buildControlPacket('manualJogStop', device.deviceId, { dstType });
    deliver('manualJogStop', globalStopPacket, 'manualJogStop');
  },

  sendJobCommand: (command) => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId) {
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device) {
      return;
    }

    const packet = buildEmsJobPacket(command, device.deviceId, {
      dstType: equipmentDeviceTypeFor(device.type),
    });
    const label = describeEmsJobCommand(command);
    logControlAttempt(label, device.id, device.mode);

    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label,
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendJobCommand(device, command, packet);
      return;
    }

    udpService.sendJobCommand(device, command, packet);
  },

  readDeviceSettings: () => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('deviceSettingsRead', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device) {
      warnControlSkipped('deviceSettingsRead', 'active device not found');
      return;
    }

    const dstType = equipmentDeviceTypeFor(device.type);
    const isRtv = device.type === 'RTV';
    set((state) => ({
      ...(isRtv
        ? {
            rtvTravelDriveWriteMessage: {
              ...state.rtvTravelDriveWriteMessage,
              [activeDeviceId]: null,
            },
          }
        : {
            deviceSettingsWriteMessage: {
              ...state.deviceSettingsWriteMessage,
              [activeDeviceId]: null,
            },
          }),
    }));
    const packet = isRtv
      ? buildRtvDeviceSettingsReadTravelDrivePacket(device.deviceId, { dstType })
      : buildEmsDeviceSettingsReadLiftPacket(device.deviceId, { dstType });
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: isRtv ? 'deviceSettingsReadTravelDrive' : 'deviceSettingsReadLift',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  writeDeviceSettings: () => {
    const {
      activeDeviceId,
      devices,
      connectionStatus,
      deviceSettings,
      liftSettingsRawBlock,
      rtvTravelDriveSettings,
      rtvTravelDriveRawBlock,
    } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('deviceSettingsWrite', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device) {
      warnControlSkipped('deviceSettingsWrite', 'active device not found');
      return;
    }

    const dstType = equipmentDeviceTypeFor(device.type);

    if (device.type === 'RTV') {
      const settings = rtvTravelDriveSettings[activeDeviceId] ?? defaultRtvTravelDriveSettings();
      const rawBlock = rtvTravelDriveRawBlock[activeDeviceId];
      if (!isValidRtvTravelDriveSettingsBlock(rawBlock)) {
        warnControlSkipped('deviceSettingsWrite', 'read travel drive settings first (데이터 읽기 필요)');
        return;
      }

      const status = get().equipmentStatus[activeDeviceId];
      if (!isSetupModeHighlighted(status)) {
        warnControlSkipped('deviceSettingsWrite', 'setup mode required');
        return;
      }

      const packet = buildRtvDeviceSettingsWriteTravelDrivePacket(
        device.deviceId,
        rawBlock,
        settings,
        { dstType },
      );
      set((state) => ({
        rtvTravelDriveWriteMessage: {
          ...state.rtvTravelDriveWriteMessage,
          [activeDeviceId]: null,
        },
      }));
      const entry = createCommLogEntry({
        direction: 'TX',
        hex: toHexString(packet),
        deviceId: device.id,
        label: 'deviceSettingsWriteTravelDrive',
        delivered:
          device.mode === 'simulator'
            ? false
            : connectionStatus[activeDeviceId] === 'connected',
      });
      appendCommLog(set, entry);

      if (device.mode === 'simulator') {
        simulatorService.sendDeviceSettingsPacket(device, packet);
        return;
      }

      udpService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    const settings = deviceSettings[activeDeviceId] ?? defaultDeviceSettings();
    const rawBlock = liftSettingsRawBlock[activeDeviceId];
    if (!isValidLiftSettingsBlock(rawBlock)) {
      warnControlSkipped('deviceSettingsWrite', 'read lift settings first (데이터 읽기 필요)');
      return;
    }

    const status = get().equipmentStatus[activeDeviceId];
    if (!isSetupModeHighlighted(status)) {
      warnControlSkipped('deviceSettingsWrite', 'setup mode required');
      return;
    }

    const packet = buildEmsDeviceSettingsWriteLiftPacket(device.deviceId, rawBlock, settings.lift, {
      dstType,
    });
    set((state) => ({
      deviceSettingsWriteMessage: {
        ...state.deviceSettingsWriteMessage,
        [activeDeviceId]: null,
      },
    }));
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'deviceSettingsWriteLift',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  patchAxisSetting: (axis, field, value) => {
    const { activeDeviceId } = get();
    if (!activeDeviceId) {
      return;
    }
    set((state) => {
      const current = state.deviceSettings[activeDeviceId] ?? defaultDeviceSettings();
      const axisSettings: AxisDeviceSettings = { ...current[axis], [field]: value };
      return {
        deviceSettings: {
          ...state.deviceSettings,
          [activeDeviceId]: {
            ...current,
            [axis]: axisSettings,
          },
        },
      };
    });
  },

  patchRtvTravelDriveSetting: (field, value) => {
    const { activeDeviceId } = get();
    if (!activeDeviceId) {
      return;
    }
    set((state) => {
      const current = state.rtvTravelDriveSettings[activeDeviceId] ?? defaultRtvTravelDriveSettings();
      return {
        rtvTravelDriveSettings: {
          ...state.rtvTravelDriveSettings,
          [activeDeviceId]: { ...current, [field]: value },
        },
      };
    });
  },

  readEmsTravelDriveSettings: () => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('emsTravelDriveSettingsRead', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'EMS') {
      warnControlSkipped('emsTravelDriveSettingsRead', 'active device not EMS');
      return;
    }

    const dstType = equipmentDeviceTypeFor(device.type);
    set((state) => ({
      emsTravelDriveWriteMessage: {
        ...state.emsTravelDriveWriteMessage,
        [activeDeviceId]: null,
      },
    }));
    const packet = buildEmsDeviceSettingsReadTravelDrivePacket(device.deviceId, { dstType });
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'emsTravelDriveSettingsRead',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  writeEmsTravelDriveSettings: () => {
    const {
      activeDeviceId,
      devices,
      connectionStatus,
      emsTravelDriveSettings,
      emsTravelDriveRawBlock,
    } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('emsTravelDriveSettingsWrite', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'EMS') {
      warnControlSkipped('emsTravelDriveSettingsWrite', 'active device not EMS');
      return;
    }

    const rawBlock = emsTravelDriveRawBlock[activeDeviceId];
    if (!isValidEmsTravelDriveSettingsBlock(rawBlock)) {
      warnControlSkipped('emsTravelDriveSettingsWrite', 'read travel drive settings first (데이터 읽기 필요)');
      return;
    }

    const status = get().equipmentStatus[activeDeviceId];
    if (!isSetupModeHighlighted(status)) {
      warnControlSkipped('emsTravelDriveSettingsWrite', 'setup mode required');
      return;
    }

    const settings = emsTravelDriveSettings[activeDeviceId] ?? defaultRtvTravelDriveSettings();
    const dstType = equipmentDeviceTypeFor(device.type);
    const packet = buildEmsDeviceSettingsWriteTravelDrivePacket(
      device.deviceId,
      rawBlock,
      settings,
      { dstType },
    );
    set((state) => ({
      emsTravelDriveWriteMessage: {
        ...state.emsTravelDriveWriteMessage,
        [activeDeviceId]: null,
      },
    }));
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'emsTravelDriveSettingsWrite',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  patchEmsTravelDriveSetting: (field, value) => {
    const { activeDeviceId } = get();
    if (!activeDeviceId) {
      return;
    }
    set((state) => {
      const current = state.emsTravelDriveSettings[activeDeviceId] ?? defaultRtvTravelDriveSettings();
      return {
        emsTravelDriveSettings: {
          ...state.emsTravelDriveSettings,
          [activeDeviceId]: { ...current, [field]: value },
        },
      };
    });
  },

  readRtvPositionSettings: () => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('rtvPositionSettingsRead', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'RTV') {
      warnControlSkipped('rtvPositionSettingsRead', 'active device not RTV');
      return;
    }

    set((state) => ({
      rtvPositionReadMessage: {
        ...state.rtvPositionReadMessage,
        [activeDeviceId]: null,
      },
      rtvPositionWriteMessage: {
        ...state.rtvPositionWriteMessage,
        [activeDeviceId]: null,
      },
    }));

    const dstType = equipmentDeviceTypeFor(device.type);
    const packet = buildRtvPositionSettingsReadPacket(device.deviceId, { dstType });
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'rtvPositionSettingsRead',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  writeRtvPositionSettings: () => {
    const { activeDeviceId, devices, connectionStatus, rtvPositionSettings, rtvPositionRawBlock } =
      get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('rtvPositionSettingsWrite', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'RTV') {
      warnControlSkipped('rtvPositionSettingsWrite', 'active device not RTV');
      return;
    }

    const rawBlock = rtvPositionRawBlock[activeDeviceId];
    if (!isValidRtvPositionSettingsBlock(rawBlock)) {
      warnControlSkipped('rtvPositionSettingsWrite', 'read position settings first (데이터 읽기 필요)');
      return;
    }

    const status = get().equipmentStatus[activeDeviceId];
    if (!isSetupModeHighlighted(status)) {
      warnControlSkipped('rtvPositionSettingsWrite', 'setup mode required');
      return;
    }

    const positions = rtvPositionSettings[activeDeviceId] ?? defaultRtvPositionSettings();
    const dstType = equipmentDeviceTypeFor(device.type);
    const packet = buildRtvPositionSettingsWritePacket(device.deviceId, rawBlock, positions, {
      dstType,
    });
    set((state) => ({
      rtvPositionReadMessage: {
        ...state.rtvPositionReadMessage,
        [activeDeviceId]: null,
      },
      rtvPositionWriteMessage: {
        ...state.rtvPositionWriteMessage,
        [activeDeviceId]: null,
      },
    }));
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'rtvPositionSettingsWrite',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  patchRtvPositionSetting: (id, value) => {
    const { activeDeviceId } = get();
    if (!activeDeviceId || id < 1 || id > RTV_POSITION_COUNT) {
      return;
    }
    set((state) => {
      const current = state.rtvPositionSettings[activeDeviceId] ?? defaultRtvPositionSettings();
      const next = [...current];
      next[id - 1] = value;
      return {
        rtvPositionSettings: {
          ...state.rtvPositionSettings,
          [activeDeviceId]: next,
        },
      };
    });
  },

  readEmsPositionSettings: () => {
    const { activeDeviceId, devices, connectionStatus } = get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('emsPositionSettingsRead', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'EMS') {
      warnControlSkipped('emsPositionSettingsRead', 'active device not EMS');
      return;
    }

    set((state) => ({
      emsPositionReadMessage: {
        ...state.emsPositionReadMessage,
        [activeDeviceId]: null,
      },
      emsPositionWriteMessage: {
        ...state.emsPositionWriteMessage,
        [activeDeviceId]: null,
      },
    }));

    const dstType = equipmentDeviceTypeFor(device.type);
    const packet = buildEmsPositionSettingsReadPacket(device.deviceId, { dstType });
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'emsPositionSettingsRead',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  writeEmsPositionSettings: () => {
    const { activeDeviceId, devices, connectionStatus, emsPositionSettings, emsPositionRawBlock } =
      get();
    if (!activeDeviceId || connectionStatus[activeDeviceId] !== 'connected') {
      warnControlSkipped('emsPositionSettingsWrite', 'not connected');
      return;
    }
    const device = devices.find((d) => d.id === activeDeviceId);
    if (!device || device.type !== 'EMS') {
      warnControlSkipped('emsPositionSettingsWrite', 'active device not EMS');
      return;
    }

    const rawBlock = emsPositionRawBlock[activeDeviceId];
    if (!isValidEmsPositionSettingsBlock(rawBlock)) {
      warnControlSkipped('emsPositionSettingsWrite', 'read position settings first (데이터 읽기 필요)');
      return;
    }

    const status = get().equipmentStatus[activeDeviceId];
    if (!isSetupModeHighlighted(status)) {
      warnControlSkipped('emsPositionSettingsWrite', 'setup mode required');
      return;
    }

    const positions = emsPositionSettings[activeDeviceId] ?? defaultEmsPositionSettings();
    const dstType = equipmentDeviceTypeFor(device.type);
    const packet = buildEmsPositionSettingsWritePacket(device.deviceId, rawBlock, positions, {
      dstType,
    });
    set((state) => ({
      emsPositionReadMessage: {
        ...state.emsPositionReadMessage,
        [activeDeviceId]: null,
      },
      emsPositionWriteMessage: {
        ...state.emsPositionWriteMessage,
        [activeDeviceId]: null,
      },
    }));
    const entry = createCommLogEntry({
      direction: 'TX',
      hex: toHexString(packet),
      deviceId: device.id,
      label: 'emsPositionSettingsWrite',
      delivered:
        device.mode === 'simulator'
          ? false
          : connectionStatus[activeDeviceId] === 'connected',
    });
    appendCommLog(set, entry);

    if (device.mode === 'simulator') {
      simulatorService.sendDeviceSettingsPacket(device, packet);
      return;
    }

    udpService.sendDeviceSettingsPacket(device, packet);
  },

  patchEmsPositionSetting: (id, value) => {
    const { activeDeviceId } = get();
    if (!activeDeviceId || id < 1 || id > EMS_POSITION_COUNT) {
      return;
    }
    set((state) => {
      const current = state.emsPositionSettings[activeDeviceId] ?? defaultEmsPositionSettings();
      const next = [...current];
      next[id - 1] = value;
      return {
        emsPositionSettings: {
          ...state.emsPositionSettings,
          [activeDeviceId]: next,
        },
      };
    });
  },

  clearLogs: () => set({ commLogs: [], lastTxLog: null, lastRxLog: null }),
}));
