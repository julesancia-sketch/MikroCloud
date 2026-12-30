export type VpnProtocol = 'wireguard' | 'openvpn' | 'l2tp';
export type PrintFormat = '58mm' | '80mm' | 'a4';
export type VoucherStatus = 'available' | 'active' | 'expired';
export type CurrencyCode = 'MGA' | 'EUR' | 'USD';

export interface MikroTikRouter {
  id: string;
  name: string;
  sessionName: string; // Mikhmon session label (e.g. AX3-SITE-1)
  siteLocation: string;
  model: 'hAP ax3 (C53UiG+5HPaxD2HPaxD)';
  architecture: 'arm64';
  serialNumber: string;
  rosVersion: string;
  rosMajor: 'v7';
  apiMode: 'rest';
  apiPort: 443;
  apiUser: string;
  vpnProtocol: VpnProtocol;
  vpnIp: string;
  vpnUsername: string;
  vpnPublicKey: string;
  winboxPublicPort: number;
  webfigSubdomain: string;
  webfigTargetPort: 80 | 443;
  domainBase: string;
  status: 'online' | 'offline' | 'degraded';
  cpuLoad: number;
  cpuCount: number;
  cpuFreqMhz: number;
  ramUsedMb: number;
  ramTotalMb: number;
  hddFreeMb: number;
  hddTotalMb: number;
  voltage: number;
  temperatureC: number;
  uptime: string;
  activeUsers: number;
  lastSeenAt: string;
  latencyMs: number;
  hotspotInterface: string;
  hotspotServerName: string;
  hotspotDns: string;
  wifi5GhzClients: number;
  wifi2GhzClients: number;
  txMbps: number;
  rxMbps: number;
}

export interface HotspotProfile {
  id: string;
  routerId: string; // 'all' or specific router id
  name: string;
  rateLimit: string;
  validity: string;
  sessionTimeout: string;
  price: number;
  sellingPrice: number;
  sharedUsers: number;
  addressPool: string;
  parentQueue: string;
  expireMode: 'rem' | 'ntf' | 'remc';
  lockUser: boolean;
  description: string;
}

export interface VoucherItem {
  id: string;
  batchId: string;
  routerId: string;
  profileId: string;
  serverName: string;
  code: string;
  password: string;
  mode: 'same' | 'separate';
  price: number;
  validity: string;
  rateLimit: string;
  limitUptime?: string;
  limitBytesTotal?: string;
  comment: string;
  status: VoucherStatus;
  createdAt: string;
  soldAt?: string;
}

export interface VoucherBatch {
  id: string;
  routerId: string;
  profileId: string;
  comment: string;
  prefix: string;
  quantity: number;
  mode: 'same' | 'separate';
  createdAt: string;
  unitPrice: number;
  totalValue: number;
}

export interface ActiveSession {
  id: string;
  routerId: string;
  serverName: string;
  username: string;
  ipAddress: string;
  macAddress: string;
  profileName: string;
  uptime: string;
  timeLeft: string;
  rxBytesMb: number;
  txBytesMb: number;
  currentRateKbps: number;
  loginMethod: 'mac-cookie' | 'http-pap' | 'http-chap';
  comment: string;
  connectedAt: string;
}

export interface HotspotHost {
  id: string;
  routerId: string;
  macAddress: string;
  address: string;
  toAddress: string;
  serverName: string;
  uptime: string;
  idleTime: string;
  authorized: boolean;
  bypassed: boolean;
  comment: string;
}

export interface HotspotCookie {
  id: string;
  routerId: string;
  user: string;
  macAddress: string;
  expiresIn: string;
}

export interface HotspotLogEntry {
  id: string;
  routerId: string;
  time: string;
  user: string;
  ipAddress: string;
  event: string;
  level: 'info' | 'warning' | 'error';
}

export interface SaleRecord {
  id: string;
  routerId: string;
  profileId: string;
  profileName: string;
  voucherCode: string;
  comment: string;
  amount: number;
  soldAt: string;
  channel: 'voucher' | 'cash' | 'mobile-money';
}

export interface VoucherPriceColor {
  price: number;
  label: string;
  accentColor: string;
  headerBgColor: string;
  headerTextColor: string;
}

export interface VoucherTemplateConfig {
  hotspotName: string;
  tagline: string;
  loginUrl: string;
  supportPhone: string;
  showQr: boolean;
  showPrice: boolean;
  showRateLimit: boolean;
  showValidity: boolean;
  showSerial: boolean;
  format: PrintFormat;
  a4Columns: 3 | 4;
  preset: 'classic' | 'compact' | 'wifi6' | 'minimal';
  accentColor: string;
  headerBgColor: string;
  headerTextColor: string;
  colorByPrice: boolean;
  priceColors: VoucherPriceColor[];
  codeFontSize: number;
  autoFitCode: boolean;
  borderStyle: 'dashed' | 'solid' | 'double';
  showLogoText: string;
  customMode: boolean;
  customHtml: string;
}

export interface RscOptions {
  protocol: VpnProtocol;
  enableRestHttps: boolean;
  restrictServicesToVpn: boolean;
  hardeningFirewall: boolean;
  includeWifi6Bridge: boolean;
  vpsHost: string;
  vpnGatewayIp: string;
  dnsServer: string;
}

export type ActiveNavSection =
  | 'dashboard'
  | 'users'
  | 'generate'
  | 'profiles'
  | 'active'
  | 'hosts'
  | 'vouchers'
  | 'reports'
  | 'system'
  | 'architecture';

export type ArchitectureTab = 'network' | 'database' | 'linux' | 'backend';
