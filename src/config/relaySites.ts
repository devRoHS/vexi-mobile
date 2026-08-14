/** NAT 외부 포트 = RELAY_PORT_BASE + 라인 슬롯(1-based). 예: 100(A) → 20081 */
export const RELAY_PORT_BASE = 20080;

export type RelayLine = 'PCR' | 'TBR';
export type RelayArea = 'GT' | 'SEMI' | 'CHC';

export interface RelayLineSlot {
  /** 공정 라인 표시 — PCR: 100(A), TBR: NG 등 */
  label: string;
  /** 해당 라인에 속한 호기 수 (패킷 dstIndex 1..N) */
  unitCount: number;
}

export interface RelaySite {
  id: string;
  label: string;
  line: RelayLine;
  area: RelayArea;
  /** 공장 Wi-Fi에서 폰이 접속하는 서버 PC IP */
  serverExternalIp: string;
  /** 서버 PC 로컬 IP (참고용) */
  serverLocalIp: string;
  portBase: number;
  /** NAT StaticMapping 설정 완료 여부 */
  natConfigured: boolean;
  /** 라인별 NAT 포트·호기 대수 (공장라인·구역 선택 후 사용) */
  lineSlots: readonly RelayLineSlot[];
}

/**
 * 현장 서버 NAT 프로필.
 * PCR/TBR GT는 Windows Add-NetNatStaticMapping(20081~ → 설비:9000) 적용됨.
 * 포트는 라인(100(A) 등)마다, dstIndex는 호기(1,2,3…)마다.
 */
export const RELAY_SITES: readonly RelaySite[] = [
  {
    id: 'pcr-gt',
    label: 'PCR GT',
    line: 'PCR',
    area: 'GT',
    serverExternalIp: '10.1.237.37',
    serverLocalIp: '10.164.101.102',
    portBase: RELAY_PORT_BASE,
    natConfigured: true,
    lineSlots: [
      { label: '100(A)', unitCount: 3 },
      { label: '200(B)', unitCount: 3 },
      { label: '300(C)', unitCount: 3 },
      { label: '400(D)', unitCount: 3 },
      { label: '500(E)', unitCount: 3 },
      { label: '600(F)', unitCount: 3 },
      { label: '700(G)', unitCount: 3 },
      { label: '800(H)', unitCount: 3 },
      { label: '900(I)', unitCount: 3 },
      { label: '1000(J)', unitCount: 3 },
      { label: '1100(K)', unitCount: 3 },
      { label: '1200(L)', unitCount: 3 },
    ],
  },
  {
    id: 'tbr-gt',
    label: 'TBR GT',
    line: 'TBR',
    area: 'GT',
    serverExternalIp: '10.1.237.52',
    serverLocalIp: '10.164.117.101',
    portBase: RELAY_PORT_BASE,
    natConfigured: true,
    lineSlots: [
      { label: 'NG', unitCount: 1 },
      { label: 'S10', unitCount: 11 },
      { label: 'S20', unitCount: 11 },
      { label: 'G12', unitCount: 2 },
      { label: 'G34', unitCount: 2 },
      { label: 'G56', unitCount: 2 },
      { label: 'G78', unitCount: 2 },
    ],
  },
  {
    id: 'pcr-semi',
    label: 'PCR SEMI',
    line: 'PCR',
    area: 'SEMI',
    serverExternalIp: '10.1.237.34',
    serverLocalIp: '10.164.100.101',
    portBase: RELAY_PORT_BASE,
    natConfigured: false,
    lineSlots: [],
  },
  {
    id: 'tbr-semi',
    label: 'TBR SEMI',
    line: 'TBR',
    area: 'SEMI',
    serverExternalIp: '10.1.237.49',
    serverLocalIp: '10.164.116.101',
    portBase: RELAY_PORT_BASE,
    natConfigured: false,
    lineSlots: [],
  },
  {
    id: 'pcr-chc',
    label: 'PCR CHC',
    line: 'PCR',
    area: 'CHC',
    serverExternalIp: '10.1.237.40',
    serverLocalIp: '10.164.102.121',
    portBase: RELAY_PORT_BASE,
    natConfigured: false,
    lineSlots: [],
  },
  {
    id: 'tbr-chc',
    label: 'TBR CHC',
    line: 'TBR',
    area: 'CHC',
    serverExternalIp: '10.1.237.55',
    serverLocalIp: '10.164.118.101',
    portBase: RELAY_PORT_BASE,
    natConfigured: false,
    lineSlots: [],
  },
] as const;

export function getRelaySite(siteId: string): RelaySite | undefined {
  return RELAY_SITES.find((site) => site.id === siteId);
}

export function getConfiguredRelaySites(): RelaySite[] {
  return RELAY_SITES.filter((site) => site.natConfigured && site.lineSlots.length > 0);
}

export function getDefaultRelaySiteId(): string {
  return getConfiguredRelaySites()[0]?.id ?? 'pcr-gt';
}

export function resolveRelaySiteId(line: RelayLine, area: RelayArea): string {
  return `${line.toLowerCase()}-${area.toLowerCase()}`;
}

export function parseRelaySiteId(siteId: string): { line: RelayLine; area: RelayArea } | null {
  const site = getRelaySite(siteId);
  if (!site) {
    return null;
  }
  return { line: site.line, area: site.area };
}

export function getConfiguredRelayLines(): RelayLine[] {
  const lines = new Set<RelayLine>();
  for (const site of getConfiguredRelaySites()) {
    lines.add(site.line);
  }
  return [...lines];
}

export function getRelayAreasForLine(line: RelayLine): RelayArea[] {
  return RELAY_SITES.filter((site) => site.line === line).map((site) => site.area);
}

export function getConfiguredRelayAreasForLine(line: RelayLine): RelayArea[] {
  return RELAY_SITES.filter(
    (site) => site.line === line && site.natConfigured && site.lineSlots.length > 0,
  ).map((site) => site.area);
}

export interface RelayLineSlotOption {
  /** 1-based 라인 슬롯 — NAT 포트 결정 */
  lineSlot: number;
  label: string;
  port: number;
  unitCount: number;
}

export function getRelayLineSlotOptions(siteId: string): RelayLineSlotOption[] {
  const site = getRelaySite(siteId);
  if (!site?.natConfigured || site.lineSlots.length === 0) {
    return [];
  }
  return site.lineSlots.map((slot, index) => ({
    lineSlot: index + 1,
    label: slot.label,
    port: getRelayPort(site, index + 1),
    unitCount: slot.unitCount,
  }));
}

export function getRelayLineSlotUnitCount(siteId: string, lineSlot: number): number {
  const site = getRelaySite(siteId);
  if (!site) {
    return 0;
  }
  return site.lineSlots[lineSlot - 1]?.unitCount ?? 0;
}

export function getRelayLineSlotLabel(siteId: string, lineSlot: number): string | undefined {
  return getRelaySite(siteId)?.lineSlots[lineSlot - 1]?.label;
}

/** NAT 외부 UDP 포트 — 라인 슬롯(100(A)=1) 기준 */
export function getRelayPort(site: Pick<RelaySite, 'portBase'>, lineSlot: number): number {
  return site.portBase + Math.max(1, lineSlot);
}

export interface RelayConnectionTarget {
  ip: string;
  port: number;
  siteId: string;
  lineSlot: number;
  lineLabel: string;
  unitNumber: number;
}

export function getRelayConnectionTarget(
  siteId: string,
  lineSlot: number,
  unitNumber: number,
): RelayConnectionTarget | null {
  const site = getRelaySite(siteId);
  const slot = site?.lineSlots[lineSlot - 1];
  if (!site?.natConfigured || !slot || slot.unitCount <= 0) {
    return null;
  }
  const unit = Math.min(Math.max(1, unitNumber), slot.unitCount);
  return {
    ip: site.serverExternalIp,
    port: getRelayPort(site, lineSlot),
    siteId,
    lineSlot,
    lineLabel: slot.label,
    unitNumber: unit,
  };
}

export function getRelayServerIp(siteId: string): string | undefined {
  return getRelaySite(siteId)?.serverExternalIp;
}

export function formatRelayConnectionTarget(
  siteId: string,
  lineSlot: number,
  unitNumber: number,
): string {
  const target = getRelayConnectionTarget(siteId, lineSlot, unitNumber);
  if (!target) {
    return '서버 경유 (미설정)';
  }
  const site = getRelaySite(siteId);
  const siteLabel = site?.label ?? siteId;
  return `${siteLabel} · ${target.lineLabel} · ${target.unitNumber}호기 · ${target.ip}:${target.port} (dst ${target.unitNumber})`;
}

/** @deprecated 호기-only 조회 — lineSlot 없이는 라인 1 가정 */
export function getRelayUnitLabel(siteId: string, lineSlot: number): string | undefined {
  return getRelayLineSlotLabel(siteId, lineSlot);
}
