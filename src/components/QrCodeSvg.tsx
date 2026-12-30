import { QRCodeSVG } from 'qrcode.react';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

/**
 * Véritable code QR ISO/IEC 18004 scannable par téléphone (impression 58mm/80mm/A4 et écran).
 */
export function QrCodeSvg({ value, size = 56, className = '' }: QrCodeSvgProps) {
  const safeValue = value.trim() || 'http://wifi.local';

  return (
    <QRCodeSVG
      value={safeValue}
      size={size}
      level="M"
      marginSize={1}
      bgColor="#FFFFFF"
      fgColor="#0F172A"
      className={className}
      role="img"
      aria-label={`Code QR pour ${safeValue}`}
    />
  );
}
