import type {
  ActiveSession,
  HotspotCookie,
  HotspotHost,
  HotspotLogEntry,
  HotspotProfile,
  MikroTikRouter,
  SaleRecord,
  VoucherBatch,
  VoucherItem,
  VoucherPriceColor,
  VoucherTemplateConfig,
} from '../types/mikrotik';

export const DEFAULT_DOMAIN_BASE = 'vpn.mikrocloud.mg';
export const DEFAULT_VPS_PUBLIC_IP = '';

// Workspace démarre totalement vide : aucune donnée pré-remplie.
export const INITIAL_ROUTERS: MikroTikRouter[] = [];
export const INITIAL_PROFILES: HotspotProfile[] = [];
export const INITIAL_BATCHES: VoucherBatch[] = [];
export const INITIAL_VOUCHERS: VoucherItem[] = [];
export const INITIAL_SESSIONS: ActiveSession[] = [];
export const INITIAL_HOSTS: HotspotHost[] = [];
export const INITIAL_COOKIES: HotspotCookie[] = [];
export const INITIAL_LOGS: HotspotLogEntry[] = [];
export const INITIAL_SALES: SaleRecord[] = [];

export const DEFAULT_VOUCHER_HTML = `<div style="font-family:sans-serif;border:1px dashed {{accent}};border-radius:6px;overflow:hidden;background:#fff;color:#0f172a;">
  <div style="background:{{header_bg}};color:{{header_text}};padding:6px 10px;display:flex;justify-content:space-between;align-items:center;">
    <strong style="font-size:12px;">{{hotspot_name}}</strong>
    <span style="font-family:monospace;font-size:12px;font-weight:700;">{{price}}</span>
  </div>
  <div style="padding:10px;text-align:center;">
    <div style="font-size:10px;color:#64748b;">CODE D'ACCÈS WI-FI 6</div>
    <div style="font-family:monospace;font-size:17px;font-weight:700;letter-spacing:1.5px;margin:4px 0;color:{{accent}};">{{code}}</div>
    <div style="font-size:10px;color:#475569;">Validité : {{validity}} · Débit : {{rate_limit}}</div>
  </div>
  <div style="border-top:1px solid #e2e8f0;padding:4px 10px;font-size:9px;color:#64748b;display:flex;justify-content:space-between;">
    <span>{{login_url}}</span>
    <span>{{phone}}</span>
  </div>
</div>`;

export const DEFAULT_VOUCHER_PRICE_COLORS: VoucherPriceColor[] = [
  {
    price: 500,
    label: 'Bleu',
    accentColor: '#0B5CAD',
    headerBgColor: '#0B5CAD',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 1000,
    label: 'Orange',
    accentColor: '#EA580C',
    headerBgColor: '#EA580C',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 2000,
    label: 'Vert',
    accentColor: '#059669',
    headerBgColor: '#059669',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 3000,
    label: 'Cyan',
    accentColor: '#0891B2',
    headerBgColor: '#0891B2',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 5000,
    label: 'Violet',
    accentColor: '#7C3AED',
    headerBgColor: '#7C3AED',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 10000,
    label: 'Rouge',
    accentColor: '#DC2626',
    headerBgColor: '#DC2626',
    headerTextColor: '#FFFFFF',
  },
  {
    price: 35000,
    label: 'Or',
    accentColor: '#D97706',
    headerBgColor: '#D97706',
    headerTextColor: '#FFFFFF',
  },
];

export const DEFAULT_VOUCHER_TEMPLATE: VoucherTemplateConfig = {
  hotspotName: 'Mon Hotspot Wi-Fi 6',
  tagline: 'Connexion haut débit · Valable 1 appareil',
  loginUrl: 'http://wifi.local',
  supportPhone: '',
  showQr: true,
  showPrice: true,
  showRateLimit: true,
  showValidity: true,
  showSerial: true,
  format: '80mm',
  a4Columns: 3,
  preset: 'classic',
  accentColor: '#0B5CAD',
  headerBgColor: '#0F172A',
  headerTextColor: '#FFFFFF',
  colorByPrice: true,
  priceColors: DEFAULT_VOUCHER_PRICE_COLORS,
  codeFontSize: 16,
  autoFitCode: true,
  borderStyle: 'dashed',
  showLogoText: 'AX3',
  customMode: false,
  customHtml: DEFAULT_VOUCHER_HTML,
};

export function formatMoney(amountMga: number, currency: 'MGA' | 'EUR' | 'USD'): string {
  if (currency === 'EUR') {
    const val = amountMga / 4950;
    return `${val.toFixed(2).replace('.', ',')} €`;
  }
  if (currency === 'USD') {
    const val = amountMga / 4580;
    return `$${val.toFixed(2)}`;
  }
  return `${Math.round(amountMga).toLocaleString('fr-FR')} Ar`;
}
