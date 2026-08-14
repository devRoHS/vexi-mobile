/** NAT 외부 포트 = RELAY_PORT_BASE + 호기번호 (1-based). 예: 1호기 → 20081 */
export const RELAY_PORT_BASE = 20080;

export interface RelaySite {
  id: string;
  label: string;
  line: 'PCR' | 'TBR';
  area: 'GT' | 'SEMI' | 'CHC';
  /** 공장 Wi-Fi에서 폰이 접속하는 서버 PC IP */
  serverExternalIp: string;
  /** 서버 PC 로컬 IP (참고용) */
  serverLocalIp: string;
  portBase: number;
  unitCount: number;
  /** NAT StaticMapping 설정 완료 여부 */
  natConfigured: boolean;
  /** 호기별 설비 라벨 (표시용) */
  unitLabels?: readonly string[];
}

/**
 * 현장 서버 NAT 프로필.
 * PCR/TBR GT는 Windows Add-NetNatStaticMapping(20081~20092 → 설비:9000) 적용됨.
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
    unitCount: 12,
    natConfigured: true,
    unitLabels: [
      '100(A)',
      '200(B)',
      '300(C)',
      '400(D)',
      '500(E)',
      '600(F)',
      '700(G)',
      '800(H)',
      '900(I)',
      '1000(J)',
      '1100(K)',
      '1200(L)',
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
    unitCount: 7,
    natConfigured: true,
    unitLabels: ['NG', 'S10', 'S20', 'G12', 'G34', 'G56', 'G78'],
  },
  {
    id: 'pcr-semi',
    label: 'PCR SEMI',
    line: 'PCR',
    area: 'SEMI',
    serverExternalIp: '10.1.237.34',
    serverLocalIp: '10.164.100.101',
    portBase: RELAY_PORT_BASE,
    unitCount: 0,
    natConfigured: false,
  },
  {
    id: 'tbr-semi',
    label: 'TBR SEMI',
    line: 'TBR',
    area: 'SEMI',
    serverExternalIp: '10.1.237.49',
    serverLocalIp: '10.164.116.101',
    portBase: RELAY_PORT_BASE,
    unitCount: 0,
    natConfigured: false,
  },
  {
    id: 'pcr-chc',
    label: 'PCR CHC',
    line: 'PCR',
    area: 'CHC',
    serverExternalIp: '10.1.237.40',
    serverLocalIp: '10.164.102.121',
    portBase: RELAY_PORT_BASE,
    unitCount: 0,
    natConfigured: false,
  },
  {
    id: 'tbr-chc',
    label: 'TBR CHC',
    line: 'TBR',
    area: 'CHC',
    serverExternalIp: '10.1.237.55',
    serverLocalIp: '10.164.118.101',
    portBase: RELAY_PORT_BASE,
    unitCount: 0,
    natConfigured: false,
  },
] as const;

export function getRelaySite(siteId: string): RelaySite | undefined {
  return RELAY_SITES.find((site) => site.id === siteId);
}

export function getConfiguredRelaySites(): RelaySite[] {
  return RELAY_SITES.filter((site) => site.natConfigured && site.unitCount > 0);
}

export function getDefaultRelaySiteId(): string {
  return getConfiguredRelaySites()[0]?.id ?? 'pcr-gt';
}

/** NAT 외부 UDP 포트 (호기 1 → 20081) */
export function getRelayPort(site: Pick<RelaySite, 'portBase'>, unitNumber: number): number {
  return site.portBase + Math.max(1, unitNumber);
}

export interface RelayConnectionTarget {
  ip: string;
  port: number;
  siteId: string;
  unitNumber: number;
  unitLabel?: string;
}

export function getRelayConnectionTarget(
  siteId: string,
  unitNumber: number,
): RelayConnectionTarget | null {
  const site = getRelaySite(siteId);
  if (!site?.natConfigured || site.unitCount <= 0) {
    return null;
  }
  const unit = Math.min(Math.max(1, unitNumber), site.unitCount);
  return {
    ip: site.serverExternalIp,
    port: getRelayPort(site, unit),
    siteId,
    unitNumber: unit,
    unitLabel: site.unitLabels?.[unit - 1],
  };
}

export function formatRelayConnectionTarget(siteId: string, unitNumber: number): string {
  const target = getRelayConnectionTarget(siteId, unitNumber);
  if (!target) {
    return '서버 경유 (미설정)';
  }
  const label = target.unitLabel ? ` ${target.unitLabel}` : '';
  return `${target.ip}:${target.port} (${target.unitNumber}호기${label})`;
}

export function getRelayUnitLabel(siteId: string, unitNumber: number): string | undefined {
  const site = getRelaySite(siteId);
  if (!site?.unitLabels) {
    return undefined;
  }
  return site.unitLabels[unitNumber - 1];
}
