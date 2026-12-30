import type { PrintFormat, VoucherTemplateConfig } from '../types/mikrotik';

export type VoucherBodyLayout = 'qr-split' | 'centered-single' | 'centered-split';

export function resolveVoucherColors(
  template: Pick<
    VoucherTemplateConfig,
    'colorByPrice' | 'priceColors' | 'accentColor' | 'headerBgColor' | 'headerTextColor'
  >,
  price: number
): { accentColor: string; headerBgColor: string; headerTextColor: string } {
  if (template.colorByPrice && template.priceColors?.length) {
    const match = template.priceColors.find((rule) => rule.price === Math.round(price));
    if (match) {
      return {
        accentColor: match.accentColor,
        headerBgColor: match.headerBgColor,
        headerTextColor: match.headerTextColor,
      };
    }
  }
  return {
    accentColor: template.accentColor,
    headerBgColor: template.headerBgColor,
    headerTextColor: template.headerTextColor,
  };
}

export function getBadgeStyle(
  accentColor: string,
  headerBgColor: string,
  headerTextColor: string
): { backgroundColor: string; color: string } {
  if (accentColor.toLowerCase() === headerBgColor.toLowerCase()) {
    return headerTextColor.toLowerCase() === '#0f172a'
      ? { backgroundColor: 'rgba(15, 23, 42, 0.12)', color: '#0F172A' }
      : { backgroundColor: 'rgba(255, 255, 255, 0.22)', color: '#FFFFFF' };
  }
  return { backgroundColor: accentColor, color: '#FFFFFF' };
}

export function getVoucherBodyLayout(
  showQr: boolean,
  mode: 'same' | 'separate'
): VoucherBodyLayout {
  if (showQr) return 'qr-split';
  return mode === 'separate' ? 'centered-split' : 'centered-single';
}

export function hexToRgba(hex: string, alpha: number): string {
  const safeAlpha = Math.min(1, Math.max(0, alpha));
  const raw = hex.trim().replace(/^#/, '');
  const expanded =
    raw.length === 3
      ? raw
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : raw;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return `rgba(11, 92, 173, ${safeAlpha})`;
  }

  const r = parseInt(expanded.slice(0, 2), 16);
  const g = parseInt(expanded.slice(2, 4), 16);
  const b = parseInt(expanded.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

export function computeCodeStyle(
  code: string,
  format: PrintFormat,
  a4Columns: 3 | 4,
  baseSize: number,
  autoFit: boolean,
  showQr = true
): { fontSize: string; letterSpacing: string } {
  const safeBase = Math.min(24, Math.max(11, baseSize || 16));
  const len = code.length;

  if (!autoFit) {
    const noQrBoost = showQr ? 0 : 2;
    const size = Math.min(26, safeBase + noQrBoost);
    return {
      fontSize: `${size}px`,
      letterSpacing:
        len >= 10 ? '0.03em' : showQr ? '0.06em' : '0.08em',
    };
  }

  let size = safeBase;
  if (!showQr) {
    // Full width is available without the QR code box
    size += format === '58mm' ? 1.5 : 2.5;
  }

  if (format === '58mm') size -= 2;
  else if (format === 'a4' && a4Columns === 4) size -= 2;

  if (len >= 12) size -= 4;
  else if (len >= 10) size -= 3;
  else if (len >= 8) size -= 1.5;

  const clamped = Math.min(26, Math.max(10.5, Math.round(size * 2) / 2));
  const letterSpacing =
    len >= 10
      ? '0.02em'
      : len >= 8
        ? showQr
          ? '0.04em'
          : '0.06em'
        : showQr
          ? '0.07em'
          : '0.1em';

  return {
    fontSize: `${clamped}px`,
    letterSpacing,
  };
}
